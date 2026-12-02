# Especificação Técnica: Check-in e painel operacional

## 1. Visão Geral Técnica

### O que

F07 adiciona à URL própria de gestão de cada evento duas capacidades operacionais sobre o mesmo estado: check-in por código e painel agregado. O check-in valida, nesta ordem, inexistência ou pertencimento, cancelamento, confirmação do ingresso e uso anterior; somente o último caso elegível executa uma atualização condicional de uso único. O painel apresenta confirmados, pendentes, check-ins, vagas disponíveis, receita por status confirmado e ingressos estornados.

A operação de check-in é autenticada, restrita a organizadores e ao proprietário do evento indicado na URL. O POST devolve o ingresso sanitizado e o snapshot do painel resultante, calculado no mesmo transaction de banco depois da mudança; a página também possui GET de painel para recarga e observação do estado persistido mais recente.

### Por quê

Check-in e contadores não podem existir como projeções separadas do ingresso. Uma única atualização atômica de `tickets.checked_in` evita duas entradas sob concorrência; uma consulta agregada dos mesmos tickets evita inflar receita com ingressos estornados ou apagar confirmados que já passaram pela catraca.

F07 converte em consumo operacional os contratos entregues por F02, F03 e F04: principal/política, evento próprio/estado e ingresso/código/status/preço/check-in/vagas. A feature não tenta recriar esses modelos nem depender de consumidores siblings.

### Escopo

**Incluído:**

- Check-in somente na gestão do evento próprio, com sessão e papel persistidos de F02.
- Prioridade exata: código inexistente/ou de outro evento; evento cancelado; ingresso não confirmado; ingresso já utilizado; entrada liberada.
- Atualização de uso único atômica sob tentativas simultâneas do mesmo código.
- `checked_in` e `checked_in_at` persistidos uma única vez, sem sobrescrever timestamp.
- Painel com `confirmed`, `pending`, `checkIns`, `availableSeats`, `revenueCents` e `refunded`.
- Confirmados contados inclusive após check-in; pendentes, check-ins, vagas, receita e estornados em categorias não combinadas.
- Receita por soma de `price_cents` histórico de ingressos `confirmed`; ingressos `refunded` excluídos.
- Vagas pelo `occupied_seats` de F04; evento cancelado apresenta zero.
- Respostas Fastify estáveis, BFF same-origin e interface na URL `/organizer/events/:eventId`.
- Leitura de painel após recarga, sem WebSocket, SSE ou polling obrigatório.
- Preparação F07-scoped para materializar evento cancelado e ingressos `refunded` sem executar feature de cancelamento futura.
- TDD unitário, integração PostgreSQL/Fastify/BFF, concorrência e E2E Playwright.

**Fora do escopo:**

- Cancelar eventos, executar estorno, publicar jobs ou alterar ingressos `pending`/`confirmed` para estados terminais.
- Compra, gateway, criação de código, preço corrente, reserva e liberação de vagas.
- Alterar URL própria, autenticação, papel, sessão ou política geral de propriedade.
- Listagem de ingressos do participante, API de parceiros e criação/edição/publicação de eventos.
- Atualização em tempo real, fila de eventos, relatórios exportáveis, fiscal, múltiplos acessos simultâneos por entrada nominal ou assento.
- Visualização pública do painel e administração de evento alheio.

### Complexidade e rastreabilidade

F07 é **complexa**: cruza autorização, URL protegida, concorrência de banco, agregação financeira, HTTP/BFF, React e E2E. Pertence à Wave 5, prioridade 1, com dependências autorizadas F02, F03 e F04 ainda em planejamento, mas explicitamente aprovadas para consumo.

`Consumes` define principal, evento/estado/propriedade e ingresso/uso único/preço/vagas. `Provides` define a mutação `checkedIn` e o snapshot operacional. `Capabilities`, `Experience` e `Error Handling` determinam a prioridade, categorias do painel e mensagens exatas. Os ACs próprios e as integrações F02 → F07, F03 → F07 e F04 → F07 aparecem somente no `Coverage Manifest` do contrato; integrações pertencentes a F05/F06/F08 não são absorvidas aqui.

## 2. Impacto de Arquitetura

### Diagrama de contexto

```mermaid
flowchart LR
    O["Organizador autenticado"] --> W["apps/web - página própria"]
    W --> BFF["BFF same-origin"]
    BFF --> CR["Handlers Fastify"]
    CR --> AU["Principal e propriedade F02"]
    CR --> CI["Check-in use case"]
    CR --> OP["OperationalPanelQuery"]
    CI --> EV["Evento F03"]
    CI --> TK["Ingresso F04"]
    CI --> TX["Transação PostgreSQL"]
    TX --> TK
    TX --> OPS["Snapshot calculado após update"]
    OP --> PG[("PostgreSQL 16")]
    EV --> PG
    W --> PANEL["Painel e mensagens exatas"]
    FUT["Cancelamento futuro"] -.-> PREP["Estado cancelado/refunded materializado em teste"]
```

### Fronteiras e fluxo

O browser permanece na origem Next.js. As Route Handlers recebem `POST`/`GET`, validam a origem da mutação, encaminham cookie `HttpOnly` e corpo permitidos para Fastify e devolvem status, corpo e cookies sem expor o backend.

O Fastify resolve o principal pela infraestrutura F02 e deriva o papel da sessão, nunca do payload. O caso de uso autoriza o evento por `actorId + event.ownerId`; evento alheio ou inexistente produz uma única recusa neutra antes dos detalhes de ingressos. Shape do código e parâmetros ficam no handler; prioridade e concorrência ficam no caso de uso/adapters.

O check-in abre uma transação curta:

1. consulta o código sem escapar do event scope lógico;
2. se não existir ou pertencer a outro evento, devolve a primeira mensagem;
3. bloqueia a linha do evento proprietário para observar `cancelled` sem correr com alteração futura;
4. bloqueia/revalida o ticket elegível;
5. rejeita status diferente de `confirmed`;
6. rejeita `checkedIn=true`;
7. executa update condicional `checked_in=false AND status='confirmed'`;
8. grava `checked_in_at=now()` uma única vez;
9. consulta o painel agregado na mesma transação;
10. commite ingresso e snapshot coerentes.

Atualização condicional, não contador em memória, resolve a corrida: entre duas tentativas simultâneas, somente uma afeta uma linha; a perdedora reclassifica o estado já usado. O lock da linha do evento também serializa com uma futura alteração terminal de evento sem impor lock global.

### Componentes afetados

| Área | Componente | Impacto |
|---|---|---|
| Domínio | Check-in e snapshot operacional | Estados e erros sem dependência de HTTP/Prisma |
| Aplicação | Check-in e consulta de painel | Autorização, prioridade, transação e DTO sanitizado |
| Persistência | Ticket/event adapters e agregação | Update condicional, locks e contagem por estado |
| HTTP | Handlers Fastify e schemas | Mensagens, status, cookies e payload mínimo |
| Web | Página própria e BFF | Formulário, painel, feedback e recarga same-origin |
| Verificação | Vitest/PostgreSQL/Playwright | Prioridade, concorrência, ownership, histórico e render |

## 3. Decisões Técnicas e Assumptions

| Decisão | Abordagem escolhida | Alternativa considerada | Trade-off |
|---|---|---|---|
| Fonte de verdade | Ler/escrever o mesmo `Ticket` e `Event` de F03/F04 no PostgreSQL | Projeção assíncrona ou cache | Consistência imediata; query agregada calculada a cada leitura |
| Uso único | `UPDATE` condicional por `id`, `status='confirmed'` e `checked_in=false` | Read-then-save sem predicado | PostgreSQL decide a corrida; sem lost update |
| Ordem de avaliação | Algoritmo explícito do PRD, após autenticação/propriedade | Avaliar status do evento primeiro | Código inválido prevalece corretamente até em evento cancelado |
| Cancelamento concorrente | Lock curto da linha do evento, depois da validação básica do código | Só confiar no snapshot inicial | Serializa com futura transição e impede check-in durante cancelamento |
| Painel pós-check-in | Agregar dentro da mesma transação e devolver o snapshot | Recalcular depois no cliente | A resposta reflete o commit que autoriza a entrada |
| Leitura de painel | Uma query agregada do evento/tickets com `FILTER` | Várias contagens | Um snapshot PostgreSQL evita números de instantes diferentes |
| Confirmados | `status='confirmed'`, independentemente de `checked_in` | Excluir já usados | Mantém confirmados após check-in |
| Check-ins | `status='confirmed' AND checked_in=true` | Contar qualquer checked-in | Preserve a coerência com constraint de F04 |
| Vagas | `capacity - occupied_seats`, zero no evento cancelado | Contagem independente de F04 | Mesma definição de compra e `occupied_seats` |
| Receita | `SUM(price_cents) WHERE status='confirmed'` | Preço corrente do evento ou todos os ingressos | Preserva histórico e exclui refunded/pending |
| Estornados | `COUNT WHERE status='refunded'` | Subtrair de confirmados ou receita acumulada | Categoria explícita sem combinar estados |
| Ownership | Política F02 chamada pelo caso de uso antes de carregar detalhes do ingresso | UI ou filtro apenas | Nenhum dado de evento alheio vaza |
| Endpoint/UI | POST check-in + GET dashboard no detalhe existente | Página separada | Mantém a URL própria de F03 e reduz duplicação |
| UI | Server Component para painel inicial; Client Component estreito para formulário/mensagens | Página inteira cliente | Menor bundle; cookie e fetch inicial ficam no servidor |
| Pré-F08 | Seed/factory F07 materializa `cancelled`/`refunded` para contrato | Exigir fluxo real de cancelamento | O contrato permanece exercitável no closure F02/F03/F04 |
| Gates | O contrato omite `## Quality gates` | Duplicar gates planejados | Não há manifesto/script de produto ainda; plano usa os oficiais quando F01 existir |

### Assumptions

1. Wave 5 está em modo de planejamento. F02, F03 e F04 não estão implementadas, mas seus triples aprovados são dependências planejadas obrigatórias; os paths aqui não afirmam que o código já exista.
2. O dependency closure é F07 + F02 + F03 + F04, incluindo as dependências transitivas já definidas nesses triples. F05, F06 e F08 não podem aparecer como prerequisite real.
3. F02 entrega `catraca_session`, `ResolveSessionUseCase`, papel persistido e a política de propriedade. F03 entrega `Event` e URL `/organizer/events/:eventId`; F04 entrega `Ticket`, código único, `price_cents`, status, `checked_in`, `checked_in_at`, `occupied_seats` e constraints.
4. Estado persistente segue `apps/backend/prisma/seed.ts` e `apps/backend/tests/factories/`; configuração de teste usa `.env.test`; não há fixture estática necessária nesta feature.
5. Quando F08 vier a alterar eventos/ingressos para cancelado/refunded, o tratamento de visualização já entrega o comportamento necessário; neste triple, a seed/factory F07 materializa esses estados sem chamar o fluxo futuro.
6. Uma condição de acesso inválida (visitante, participante ou organizador alheio) é uma responsabilidade de autorização anterior, não participante da prioridade de mensagens do código. Assim, URL alheia nunca revela se um código pertence ao evento.
7. O corpo do check-in não aceita `eventId`, `ticketId`, `status`, `checkedIn`, `ownerId` ou papel; todos vêm da rota e do principal. Somente `code` chega do cliente.
8. O código é tratado como string opaca: `trim` pode remover espaços externos do input, sem normalização case-insensitive ou revelação da forma armazenada.
9. `confirmed`, `pending`, `checkIns`, `availableSeats`, `revenueCents` e `refunded` são inteiros não negativos; valores monetários permanecem em centavos.
10. Se `occupied_seats` divergir da contagem `pending + confirmed`, a reserva de F04 já define divergência como erro interno. O painel não mascara a inconsistência com uma segunda definição; ele falha explicitamente ou usa o contador oficial de vagas sem fabricar um total.
11. Check-in de ticket `cancelled`, `declined` ou `refunded` em evento ainda ativo responde **Ingresso não confirmado**; somente evento cancelado ativa **Evento cancelado**.
12. Depois do commit, qualquer recarga usa GET do painel; a página não exige atualização em tempo real.
13. Contrato possui `HTTP API`, `UI` e `E2E`. Não há seção Service: o boundary programático é consumido somente por esta feature e não há consumidor externo real F07 conforme a regra de admissão.
14. Rastreabilidade: `Consumes/Provides` alimentam arquitetura e DTOs; `Capabilities/Experience/Error Handling` alimentam regras e UX; critérios próprios e integrações atribuídas alimentam somente o `Coverage Manifest`.

## 4. Visão de Componentes

### Banco, seed, configuração e composição

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/backend/prisma/schema.prisma` | Modificado | Compatibilidade F07 | Confirmar `Ticket.checkedIn`, `checkedInAt` e índice operacional herdados de F04; não duplicar preço/estado |
| `apps/backend/prisma/migrations/<timestamp>_check_in_index/migration.sql` | Novo, somente se o `EXPLAIN` justificar | Índice operacional | Otimizar filtros do painel/check-in sem alterar regras de F04 |
| `apps/backend/prisma/seed.ts` | Modificado | Estado reproduzível | Preservar seeds; disponibilizar cenário F07 isolado de cancel/refund/check-in |
| `apps/backend/tests/factories/event-operations.factory.ts` | Novo | Cenários de operação | Materializar evento próprio/cancelado, tickets em todos os estados e preços históricos |
| `apps/backend/src/config/env.ts` | Modificado | Configuração | URLs/origem e flags limitadas a teste, sem configuração nova de produto |
| `.env.test` | Modificado | Testes | Bases web/backend, banco, cookie e timezone |
| `apps/backend/src/main.ts` | Modificado | Composição | Instanciar queries/adapters/use cases de F07 e registrar rotas |

### Domínio

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/backend/src/domain/check-in/check-in-decision.vo.ts` | Novo | Prioridade | Representar mensagem/código terminal sem I/O |
| `apps/backend/src/domain/check-in/check-in.errors.ts` | Novo | Erros públicos | Código inválido, não confirmado, já utilizado e evento cancelado |
| `apps/backend/src/domain/check-in/operational-snapshot.ts` | Novo | Valor de leitura | Inteiros coerentes e categorias explicitamente separadas |
| `apps/backend/src/domain/check-in/check-in.gateway.ts` | Novo | Porta transacional | Atomicidade, ownership, status e snapshot pós-update |
| `apps/backend/src/domain/check-in/event-operations.queries.ts` | Novo | Porta de leitura | Obter painel somente de evento autorizado |
| `apps/backend/src/domain/ticket/ticket.entity.ts` | Modificado, se necessário | Aggregate existente | Expor mutação sem duplicar regra persistida por condicional PostgreSQL |

### Casos de uso e DTOs

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/backend/src/usecase/check-in/check-in-ticket.usecase.ts` | Novo | Check-in | Enforçar ownership/principal e delegar transação atômica |
| `apps/backend/src/usecase/check-in/check-in-ticket.dto.ts` | Novo | Contrato de check-in | Entrada sanitizada, saída com mensagem/ticket/painel |
| `apps/backend/src/usecase/check-in/get-operational-panel.usecase.ts` | Novo | Painel | Autorizar o evento e chamar a query de leitura |
| `apps/backend/src/usecase/check-in/get-operational-panel.dto.ts` | Novo | Snapshot público | Contadores, receita e metadata do evento |

### Infraestrutura backend

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/backend/src/infra/repository/check-in/check-in.prisma-gateway.ts` | Novo | Update atômico | Evento/ticket locks, update condicional, timestamp e snapshot |
| `apps/backend/src/infra/repository/check-in/check-in.mapper.ts` | Novo | Mapeamento | Converter estado persistido em erro/DTO sem entidade vazada |
| `apps/backend/src/infra/queries/check-in/event-operations.prisma-queries.ts` | Novo | Agregação | Uma query com status, `FILTER`, preço histórico e vagas |
| `apps/backend/src/infra/http/check-in/check-in-ticket.handler.ts` | Novo | POST Fastify | Zod, principal, DTO e resposta |
| `apps/backend/src/infra/http/check-in/get-operational-panel.handler.ts` | Novo | GET Fastify | Ownership e payload estável |
| `apps/backend/src/infra/http/check-in/check-in.routes.ts` | Novo | Rotas | Registrar endpoints autenticados de operação |
| `apps/backend/src/infra/http/error-handler.ts` | Modificado | Erros | Mapear erros F07 sem stack/dados internos |
| `apps/backend/src/infra/http/index.ts` | Modificado | Builder | Incluir as rotas F07 |

### Web, BFF e componentes

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/web/app/organizer/events/[eventId]/page.tsx` | Modificado | URL própria | Carregar painel inicial server-side e incluir operação |
| `apps/web/app/organizer/events/[eventId]/check-in-panel.tsx` | Novo | Client boundary | Formulário, submit único, mensagem e contadores retornados |
| `apps/web/app/organizer/events/[eventId]/operational-counters.tsx` | Novo | Apresentação | Exibir seis categorias sem combinar status |
| `apps/web/app/api/organizer/events/[eventId]/check-ins/route.ts` | Novo | BFF POST | Repassar cookie/corpo/Origin e status sanitizado |
| `apps/web/app/api/organizer/events/[eventId]/dashboard/route.ts` | Novo | BFF GET | Carregar painel same-origin após recarga |
| `apps/web/lib/backend.ts` | Modificado | Cliente servidor | Helpers de cabeçalho e encaminhamento estrito |

## 5. Contratos de API

### Endpoint: consultar painel

- **Método:** GET
- **Caminho backend:** `/api/organizer/events/:eventId/dashboard`
- **Caminho BFF:** `/api/organizer/events/:eventId/dashboard`
- **Autenticação:** sessão de organizador; propriedade obrigatória.
- **Origem:** leitura same-origin; sem mutação.

**Resposta 200:**

| Campo | Tipo | Descrição |
|---|---|---|
| `eventId` | UUID | Evento solicitado |
| `eventStatus` | `"published" \| "cancelled"` | Estado atual |
| `confirmed` | integer | Tickets `confirmed`, inclusive checked-in |
| `pending` | integer | Tickets `pending` |
| `checkIns` | integer | Tickets `confirmed` com `checkedIn=true` |
| `availableSeats` | integer | `0` se cancelado; caso contrário capacidade menos ocupação oficial |
| `revenueCents` | integer | Soma de `price_cents` dos `confirmed` |
| `refunded` | integer | Tickets `refunded` |
| `checkedAt` | ISO 8601 | Instante do snapshot |

```json
{
  "eventId": "e1f8c14a-5f2a-4b7b-9d5c-0f9df0f45b20",
  "eventStatus": "published",
  "confirmed": 4,
  "pending": 2,
  "checkIns": 3,
  "availableSeats": 4,
  "revenueCents": 43000,
  "refunded": 1,
  "checkedAt": "2026-12-02T21:00:00.000Z"
}
```

**Erros:**

| Código | HTTP | Corpo | Descrição |
|---|---:|---|---|
| `unauthenticated` | 401 | `{"error":"unauthenticated"}` | Sem sessão |
| `forbidden` | 403 | `{"error":"forbidden"}` | Papel não organizador |
| `not_found` | 404 | `{"error":"not_found"}` | Evento inexistente ou alheio, indistinguível |

### Endpoint: realizar check-in

- **Método:** POST
- **Caminho backend:** `/api/organizer/events/:eventId/check-ins`
- **Caminho BFF:** `/api/organizer/events/:eventId/check-ins`
- **Autenticação:** sessão de organizador; propriedade obrigatória.
- **Origem:** `Origin` deve corresponder a `WEB_BASE_URL`.

**Request:**

| Campo | Tipo | Obrigatório | Validação | Descrição |
|---|---|---:|---|---|
| `code` | string | Sim | trim; 1–32 caracteres; sem coerção | Código opaco do ingresso |

```json
{
  "code": "C-8K2Q-71MX"
}
```

**Resposta 200 — sucesso:**

```json
{
  "message": "Entrada liberada",
  "ticket": {
    "ticketId": "e1f9b6a3-02fd-4a52-a3dc-e77cbccbc201",
    "eventId": "e1f8c14a-5f2a-4b7b-9d5c-0f9df0f45b20",
    "code": "C-8K2Q-71MX",
    "status": "confirmed",
    "checkedIn": true,
    "checkedInAt": "2026-12-02T21:01:00.000Z"
  },
  "dashboard": {
    "eventId": "e1f8c14a-5f2a-4b7b-9d5c-0f9df0f45b20",
    "eventStatus": "published",
    "confirmed": 4,
    "pending": 2,
    "checkIns": 4,
    "availableSeats": 4,
    "revenueCents": 43000,
    "refunded": 1,
    "checkedAt": "2026-12-02T21:01:00.000Z"
  }
}
```

**Erros de shape/autorização:**

| Código | HTTP | Descrição |
|---|---:|---|
| `unauthenticated` | 401 | Sessão ausente/inválida |
| `forbidden` | 403 | Papel não organizador |
| `not_found` | 404 | Evento inexistente/alheio |
| `invalid_request` | 422 | `code` ausente, tipo inválido, vazio ou além do limite |
| `invalid_origin` | 403 | Mutação sem origem permitida |

**Erros de decisão, em prioridade:**

| Prioridade | Código de erro | HTTP | Mensagem exata |
|---:|---|---:|---|
| 1 | `ticket_invalid_for_event` | 422 | `Ingresso inválido para este evento` |
| 2 | `event_cancelled` | 409 | `Evento cancelado` |
| 3 | `ticket_not_confirmed` | 409 | `Ingresso não confirmado` |
| 4 | `ticket_already_used` | 409 | `Ingresso já utilizado` |
| 5 | sucesso | 200 | `Entrada liberada` |

Exemplo de corpo de decisão:

```json
{
  "error": "ticket_not_confirmed",
  "message": "Ingresso não confirmado"
}
```

Nenhuma resposta inclui `participantId`, `buyerEmail`, cartão, sufixo, proprietário ou dados internos de outro evento.

## 6. Modelo de Dados e Consultas

### Modelo reutilizado

**Tabela `events`:**

| Coluna | Tipo | Uso em F07 |
|---|---|---|
| `id` | UUID | URL própria e scope |
| `owner_id` | UUID | Autorização por propriedade |
| `status` | `varchar(16)` | `published`/`cancelled` na prioridade e painel |
| `capacity` | integer | Base de vagas |
| `occupied_seats` | integer | Vagas oficiais de F04 |

**Tabela `tickets`:**

| Coluna | Tipo | Nulo | Uso em F07 |
|---|---|---:|---|
| `id` | UUID | Não | Retorno sanitizado |
| `event_id` | UUID | Não | Pertencimento/isolamento |
| `code` | `varchar(32)` | Não | Entrada, `UNIQUE` herdado |
| `status` | `varchar(16)` | Não | Filtro por confirmado/pendente/refunded |
| `price_cents` | integer | Não | Receita histórica |
| `checked_in` | boolean | Não | Uso único |
| `checked_in_at` | `timestamptz` | Sim | Evidência temporal |
| `updated_at` | `timestamptz` | Não | Auditoria da alteração |

### Índices e constraints herdados

| Nome | Tipo/definição | Garantia |
|---|---|---|
| `uq_tickets_code` | UNIQUE em `code` | Um código resolve uma única linha |
| `ix_tickets_event_status` | btree `(event_id,status)` | Agregação por evento e estado |
| `ck_tickets_checked_in` | `checked_in=false OR status='confirmed'` | Nunca há uso em estado não confirmado |
| `ck_tickets_status` | enum textual fechado | `confirmed/pending/refunded/...` estável |
| `fk_tickets_event` | `event_id REFERENCES events(id)` | Pertencimento persistido |

Não há nova coluna obrigatória em F07. Só criar `ix_tickets_event_status_checked_in(event_id,status,checked_in)` se `EXPLAIN ANALYZE` da query planejada demonstrar benefício sobre o índice existente; a migração nunca duplica estado.

### Estratégia de atualização atômica

A mutação decisiva usa predicado em que `id`, `event_id`, `status='confirmed'` e `checked_in=false` precisam continuar verdadeiros. Uma única linha afetada significa sucesso; zero linhas exige nova leitura para classificar prioridade, em especial corrida entre dois check-ins. `checked_in_at` é definido pelo banco no mesmo update e jamais sobrescrito.

```sql
UPDATE tickets
SET checked_in = true,
    checked_in_at = now(),
    updated_at = now()
WHERE id = $1
  AND event_id = $2
  AND status = 'confirmed'
  AND checked_in = false
RETURNING id, event_id, code, status, checked_in, checked_in_at;
```

A transação adquire a linha `events` em `FOR UPDATE` antes da decisão final para observar cancelamento. Se a linha de ticket deixar de satisfazer o update, o transaction reclassifica a tentativa sem segundo efeito.

### Query do painel

```sql
SELECT
  e.id AS event_id,
  e.status AS event_status,
  COUNT(*) FILTER (WHERE t.status = 'confirmed') AS confirmed,
  COUNT(*) FILTER (WHERE t.status = 'pending') AS pending,
  COUNT(*) FILTER (
    WHERE t.status = 'confirmed' AND t.checked_in = true
  ) AS check_ins,
  CASE WHEN e.status = 'cancelled'
    THEN 0 ELSE GREATEST(e.capacity - e.occupied_seats, 0)
  END AS available_seats,
  COALESCE(SUM(t.price_cents) FILTER (
    WHERE t.status = 'confirmed'
  ), 0) AS revenue_cents,
  COUNT(*) FILTER (WHERE t.status = 'refunded') AS refunded
FROM events e
LEFT JOIN tickets t ON t.event_id = e.id
WHERE e.id = $1 AND e.owner_id = $2
GROUP BY e.id, e.status, e.capacity, e.occupied_seats;
```

A query pode ser executada dentro do transaction de check-in para retornar o painel pós-update ou isoladamente no GET. Os aliases públicos são camelCase. O event `status='cancelled'` força zero vagas, prepara a UI futura e não executa transição.

### Migração de F07

Nenhuma migration é criada automaticamente enquanto o schema F04 satisfizer as colunas, constraints e índice básicos acima. Se `EXPLAIN ANALYZE` justificar o índice adicional, a migration contém somente `CREATE INDEX CONCURRENTLY` planejado no fluxo apropriado, sem DDL de estado ou preço duplicado.

## 7. Estratégia de Testes

### Seams públicos

1. **HTTP/BFF:** Fastify `inject()`, Route Handler real, sessão/cookie e status/corpo; não testa handler interno isoladamente.
2. **PostgreSQL:** concorrência real e agregação no banco; observa a mesma fonte de verdade usada pelo produto.
3. **UI:** Playwright contra página própria, formulário, mensagens exatas e categorias visíveis.
4. **E2E:** browser + BFF + Fastify + Prisma/PostgreSQL; compara DOM e estado persistido após commit.

### Testes unitários e domínio

| Arquivo | Funções/cenários |
|---|---|
| `check-in-decision.vo.spec.ts` | `prioritizes invalid code`, `prioritizes cancelled event`, `rejects non-confirmed`, `rejects reused`, `allows eligible confirmed ticket` |
| `check-in-ticket.usecase.spec.ts` | `requires trusted organizer ownership`, `delegates one atomic operation`, `returns only public DTO`, `does not trust actor from input`, `does not mutate rejected ticket` |
| `get-operational-panel.usecase.spec.ts` | `rejects unauthorized event`, `returns independent counters`, `preserves historical revenue sum`, `maps cancelled event to zero seats` |
| `operational-snapshot.spec.ts` | `keeps non-negative integer fields`, `does not derive checkIns from confirmed`, `does not include declined as refunded` |

### Integração PostgreSQL/Fastify

| Arquivo | Cenários |
|---|---|
| `tests/integration/check-in-priority.spec.ts` | código ausente/outro evento primeiro; cancelado depois; pending/declined/refunded não confirmados; used; sucesso exato |
| `tests/integration/check-in-concurrency.spec.ts` | duas ou mais requisições simultâneas do mesmo código; exatamente um `200`; demais `409`; um timestamp e um `checked_in` |
| `tests/integration/check-in-ownership.spec.ts` | visitante, participante, organizador alheio e evento inexistente; sem detalhe vazado |
| `tests/integration/operational-panel.spec.ts` | confirmed, pending, checked-in, available, price histórico, refunded e estado cancelado; uma leitura coerente |
| `tests/integration/check-in-bff.spec.ts` | cookie/Origin, shape, status e body repassados sem URL backend ou dados sensíveis |
| `tests/integration/check-in-query-plan.spec.ts` | `EXPLAIN ANALYZE` do agregado e do lookup por código; migration de índice apenas se benefício comprovado |

### UI/E2E

| Arquivo | Jornadas |
|---|---|
| `tests/e2e/check-in.e2e.spec.ts` | cinco prioridades pela UI, uma mensagem por tentativa, sucesso atualiza painel sem second submit |
| `tests/e2e/check-in-concurrency.e2e.spec.ts` | duas tentativas concorrentes pelo boundary real; uma entrada liberada e uma já utilizada |
| `tests/e2e/operational-panel.e2e.spec.ts` | recarga própria; confirmados incluem checked-in; pending/check-ins/vagas/receita/refunded coincidem com DB |
| `tests/e2e/check-in-ownership.e2e.spec.ts` | organizador A não vê números de B e URL alheia é neutra |

### Casos mínimos de fixture

O factory F07 cria um evento próprio publicado com capacidade 10, ingressos históricos `confirmed` de 10000 e 12000, um `confirmed` já utilizado, um `pending`, um `declined`, um `refunded`, código válido de outro evento e um evento próprio `cancelled`. Os IDs e preços são determinísticos; nenhum caso exige F05/F06/F08 implementada.

### Concorrência e atomicidade

O teste inicia ao menos duas chamadas POST no mesmo código e em um barrier comum. Ele valida exatamente uma mudança de `checked_in=false` para `true`, um único `checked_in_at`, respostas 200/409 coerentes e snapshot final com `checkIns` incrementado uma vez. Uma simulação de falha antes do commit prova que não há `checked_in` nem painel parcial visível.

### TDD, qualidade e runtime

Cada slice começa com comportamento público red, implementa o mínimo e termina verde. Toda nova fronteira HTTP passa por `inject()`/integração real; página, formulário e atualização são exercitados em browser; locks e corridas usam PostgreSQL real. Depois do green: `code-simplifier`, lint, typecheck, arquitetura, build, testes focados, `git diff --check`, registro de progresso e revisão. Não há expectativa alterada para acomodar fallback.

