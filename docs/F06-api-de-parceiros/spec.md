# Especificação Técnica: API de parceiros

## 1. Visão Geral Técnica

### O que

F06 entrega as três rotas Fastify da integração de parceiros: catálogo de eventos publicáveis, criação de uma compra externa pendente e consulta de ingresso por ID. O boundary usa `X-Api-Key`, schemas estritos de entrada/saída e respostas JSON pequenas, sem BFF, sessão, conta de participante ou dependência do frontend.

A listagem reutiliza a leitura pública de eventos de F03. A compra adapta `buyerEmail` e `cardNumber` ao mesmo caso de uso de reserva transacional de F04; a consulta reutiliza o mesmo resumo sanitizado de ingresso usado por outras superfícies. O endpoint de parceiro não replica regras de evento, vaga, preço, cartão, job ou transição.

### Por quê

Uma integração externa precisa de um contrato estável, previsível e independente da UI. Centralizar autenticação no ciclo inicial do Fastify evita que corpo malformado, IDs ou disponibilidade possam influenciar a resposta de uma chave ausente/inválida. Chamar diretamente os boundaries de F03/F04 mantém catálogo, concorrência, preço histórico e estado assíncrono consistentes entre web e parceiro.

O desenho também reduz exposição: respostas são serializadas pelos DTOs próprios, dados internos como proprietário, ocupação bruta, `participantId`, `buyerEmail`, job e cartão nunca atravessam a API. Erros internos são convertidos em uma resposta genérica e registrada sem segredos.

### Escopo

**Incluído:**

- Exposição direta pelo Fastify de exatamente três rotas:
  - `GET /api/partner/events`;
  - `POST /api/partner/events/{eventId}/purchases`;
  - `GET /api/partner/tickets/{ticketId}`.
- Autenticação `X-Api-Key` antes de parsing de corpo, validação de recurso ou consulta de vaga.
- Comparação segura de uma chave configurada no servidor, sem retorno, log ou metrificação do valor.
- Catálogo de eventos `published` e não cancelados, na ordem fornecida pela query pública de F03.
- Campos públicos exatos: `id`, `name`, `startsAt`, `priceCents`, `availableSeats`.
- Compra com objeto JSON estrito contendo somente `buyerEmail` e `cardNumber`.
- Precedência exata: autenticação → corpo → evento → vaga.
- Reuso da operação comum de reserva de F04 e resposta imediata `202` com ingresso `pending`.
- Ausência de criação, autenticação ou vínculo de conta de participante para comprador parceiro.
- Consulta de ingresso de qualquer canal por ID opaco, com o mesmo estado persistido de F04.
- Erros estáveis `401`, `422`, `404` e `409`; erro interno sanitizado `500`.
- Schemas Fastify, DTOs tipados, handlers, middleware, queries/adapters, composição e observabilidade sanitizada.
- Seed/factories/configuração necessários para catálogo, reserva e consulta de parceiro.
- Testes de unidade, Fastify `inject()`, integração Prisma/PostgreSQL, concorrência herdada de F04 e E2E HTTP real.

**Fora do escopo:**

- BFF, browser, páginas ou componentes Next.js; parceiros chamam o Fastify diretamente.
- Cadastro, login, sessão, autorização de participante ou organizador.
- Criação de API keys por painel, múltiplas keys, rotação, escopos, rate limiting, cotas ou assinatura de requests.
- Duplicação de disponibilidade, reserva, worker, gateway, preço histórico, eventos ou ingressos.
- Listagem de ingressos, cancelamento, check-in, painel ou integração com F05–F08.
- Paginação, filtros, cache, webhooks, SDK, versionamento de rotas ou formato diferente de JSON.
- Gateway real, credenciais externas e armazenamento do número completo do cartão.

### Complexidade e rastreabilidade

F06 é **complexa**: atravessa autenticação de integração, três boundaries HTTP, schemas estritos, serialização exata, precedência, reuso de reserva concorrente e consulta de estado assíncrono. Pertence à **Wave 5**, prioridade 1, com dependências diretas F01, F03 e F04.

Esta é uma **exceção de planejamento da Wave 5**: F01, F03 e F04 ainda não estão implementadas. Os três triples existentes são assumidos como contratos aprovados consumidos por esta especificação; F02 aparece somente como dependência transitiva de F03/F04, não como boundary novo de F06. `Consumes` define infraestrutura, catálogo e reserva; `Provides` define os três contratos externos; `Capabilities`, `Experience` e `Error Handling` definem a autenticação, os shapes, a ordem e a sanitização. R02, R05, R06 e R07 do `DESAFIO.md` fornecem as regras comportamentais referenciadas pelos critérios da seção 9.

## 2. Impacto de Arquitetura

### Diagrama de contexto

```mermaid
flowchart LR
    P["Cliente parceiro"] -->|"X-Api-Key"| A["Fastify direto"]
    A --> K["Hook de API key"]
    K --> H["Handlers de parceiro"]
    H --> C["Catálogo público F03"]
    H --> R["Reserva comum F04"]
    H --> Q["Consulta de ingresso F04"]
    C --> PG[("PostgreSQL 16")]
    R --> PG
    Q --> PG
    R --> J["Job persistido F04"]
    H --> S["Serializer e erro sanitizado"]
```

### Fronteiras e fluxo

Os clientes parceiros não passam pelo Next.js. O registro das rotas ocorre no composition root de Fastify, em encapsulamento próprio de `/api/partner`, e o hook `onRequest` verifica a chave antes do parser de corpo. Assim, uma requisição sem chave recebe `401` mesmo quando possui JSON inválido, `Content-Type` incorreto, evento inexistente ou evento esgotado.

Depois da autenticação:

1. o Fastify valida `Content-Type` e parseia JSON;
2. o handler aplica o schema estrito de entrada;
3. o DTO público é adaptado ao boundary de aplicação adequado;
4. a rota de compra consulta o evento antes de verificar/capturar a vaga, por meio da operação compartilhada de F04;
5. o resultado serializável é validado pelo schema de resposta;
6. o error handler central converte falhas conhecidas e sanitiza as demais.

A disponibilidade e a reserva não são recalculadas em F06. O catálogo consome `EventQueries`; a compra fornece o contexto discriminado `partner` ao `ReserveTicketUseCase`; a consulta chama a query/use case de resumo F04. O mapa constante entre erro de domínio e JSON HTTP pertence à borda, não às camadas internas.

### Componentes afetados

| Área | Componente | Impacto |
|---|---|---|
| Configuração | chave de parceiro | Leitura server-side, validação de startup e segredo ausente da resposta |
| Domínio F04/F03 | portas existentes | Reuso, sem duplicar regras ou agregados |
| Aplicação | adaptadores de parceiro | Traduzem inputs externos para contratos F03/F04 |
| HTTP | hook, handlers e rotas | Autenticação, schemas, precedência e 3 endpoints |
| Serialização | DTOs públicos | Campos exatos e IDs tratados como opacos |
| Observabilidade | erro e logs | Diagnóstico sem chave, cartão, buyerEmail ou stack trace |
| PostgreSQL | queries existentes | Catálogo, ticket e reserva sem migration própria |
| Verificação | Vitest/Fastify/Playwright | `inject()`, PostgreSQL, concorrência e HTTP real |

## 3. Decisões Técnicas e Assumptions

| Decisão | Abordagem escolhida | Alternativa considerada | Trade-off aceito |
|---|---|---|---|
| Transporte | Fastify direto, fora do BFF | Route Handler Next.js | Parceiros ganham contrato estável; browser jamais recebe a chave |
| Autenticação | Um hook `onRequest` no plugin `/api/partner` e comparação timing-safe | Validar dentro de cada handler | Precedência única; exige ativação por encapsulamento |
| Configuração | `PARTNER_API_KEY` obrigatória e não pública | Chave compilada ou banco de keys | Chave única do brief; rotação exige restart/config |
| Validação | Zod strict nos handlers e schemas de resposta | Validação manual ou objeto permissivo | `422` uniforme e ausência de campos extras |
| Precedência | `onRequest` antes do parser, depois body, evento, vaga | Verificações distribuídas | O ciclo HTTP do Fastify precisa ser respeitado literalmente |
| Catálogo | Query pública existente de F03 | Reconsultar tabelas na rota | Mantém filtro e disponibilidade em um ponto |
| Compra | `ReserveTicketUseCase` de F04 no contexto `partner` | Fluxo de compra novo | Uma única reserva/vaga/job; F06 depende do contrato de F04 |
| Identidade | `buyerEmail` permanece contato normalizado no ticket F04 | Resolver/criar `User` | Nenhum login, sessão ou conta implícita |
| Consulta | Query pública de resumo F04 por ID | Query Prisma na rota | Estado de qualquer canal vem da mesma fonte |
| Identificadores | UUID v4 strings expostos como valores opacos, imutáveis e não interpretados | IDs sequenciais ou formato customizado | Sem nova coluna/mapeamento; cliente não extrai semântica |
| Serialização | Arrays/objetos diretos, sem envelope | `{data: ...}` | Replica exatamente o contrato fixo do desafio |
| Erros | Objetos JSON com somente `error` nos casos conhecidos | Bodies com detalhes/códigos múltiplos | Observabilidade fica em logs sanitizados, não no cliente |
| Persistência | Nenhuma tabela nova em F06 | Tabela/allowlist de parceiros | Reuso integral de F01/F03/F04; key única suficiente ao escopo |
| Tipos públicos | DTOs de boundary com discriminador `channel=partner` | Tipos Fastify/Prisma vazando ao domínio | Contratos TypeScript claros sem tipos avançados desnecessários |

### Assumptions

1. Wave 5 está em **modo de planejamento**, por exceção autorizada. F01, F03 e F04 não estão implementadas; seus triples são dependências planejadas obrigatórias e não são descritos como código existente.
2. A closure satisfazível de F06 consome F01, F03 e F04; as dependências transitivas de F02 para F03/F04 já estão encapsuladas nos contratos dessas features. O contrato F06 não depende de F05, F07 ou F08.
3. F01 fornecerá Fastify, `apps/backend/src/config/env.ts`, o error handler, health, logs, Prisma/PostgreSQL, `.env.test`, `tests/fixtures/` e `tests/mocks/`. F03 fornecerá a query pública de eventos; F04 fornecerá reserva `partner`, ticket, worker, job e consulta sanitizada.
4. O ID de evento e o `ticketId` são strings UUID v4 geradas pelas features donas. Sua forma pode ser documentada para validação, mas clientes devem tratá-los como opacos e nunca derivar estado, ordem ou canal deles.
5. A consulta de ticket usa correspondência exata de ID. Valores sintaticamente inválidos e IDs ausentes no banco recebem a mesma resposta `{"error":"ticket_not_found"}`; a rota não revela formato interno além do exemplo.
6. `buyerEmail` é string após trim, com limite de 320 caracteres, formato de e-mail e normalização lowercase no boundary/dados F04. Esse valor não cria usuário e não vira identificador externo.
7. `cardNumber` é string, aceita exatamente 16 dígitos ASCII sem espaços/hífens e só chega ao boundary de F04 em memória. A API nunca persiste, retorna ou registra o número completo.
8. `Content-Type` aceito pela compra é `application/json`, inclusive parâmetro `charset`; JSON inválido e qualquer body que não seja o objeto estrito de dois campos geram `422 {"error":"invalid_request"}`.
9. `GET` não possui body obrigatório e não interpreta body; a chave continua sendo o primeiro gate. `X-Api-Key` é case-insensitive no transporte e seu valor é comparado sem trim, sem múltiplos valores aceitos.
10. O valor de desenvolvimento da chave fica documentado por F01 no README. F06 não fixa uma credencial no triple, e testes obtêm o valor exclusivamente de `.env.test`.
11. Erros não previstos recebem `500 {"error":"internal_error"}`, conteúdo e headers sem stack, query, URL de banco, chave, cartão ou `buyerEmail`. A ocorrência técnica recebe um `requestId` sanitizado em log.
12. F06 não cria nova migration/schema Prisma. A seção de modelo descreve somente os campos persistidos por F03/F04 que esta API consome e prova que nenhuma nova persistência duplica esses conceitos.
13. Sem scripts/manifests de produto existentes, `## Quality gates` é omitido. O plano exige descobrir e executar os gates oficiais entregues por F01; não cria gate paralelo.
14. O contrato usa superfícies `Service`, `HTTP API` e `E2E`: existem boundaries públicos consumidos pelos handlers, exatamente três rotas HTTP e jornadas completas que atravessam API, casos de uso e PostgreSQL/worker.
15. O contrato inclui os três critérios de integração cuja observação pertence a F06: fundação HTTP/config/health, catálogo publicável F03 e reserva/estado de ingresso F04. Integrações cujo comportamento pertence somente a F05, F07 ou F08 ficam nos contratos dessas features.

## 4. Visão de Componentes

### Configuração e documentação de contrato

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/backend/src/config/env.ts` | Modificado | Configuração do parceiro | Validar `PARTNER_API_KEY` server-side sem valor default em produção |
| `.env.test` | Modificado | Testes da integração | Definir chave de parceiro determinística, bases HTTP e timeouts sem segredo real |
| `README.md` | Modificado | Contrato operacional | Documentar base da API, chave local, as três rotas e shapes sem cartão completo adicional |
| `apps/backend/prisma/seed.ts` | Modificado | Estado de parceiro | Preservar dados F01/F03/F04 e disponibilizar cenários publicados/esgotados/tickets somente em modo de teste |
| `apps/backend/tests/factories/partner.factory.ts` | Novo | Setup de contratos | Materializar evento, ticket dos canais e estados necessários sem criar participante para parceiro |

### Boundary de aplicação e DTOs

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/backend/src/usecase/partner/list-partner-events.dto.ts` | Novo | Catálogo externo | Shape público de evento, ordem e `availableSeats` já calculado |
| `apps/backend/src/usecase/partner/list-partner-events.usecase.ts` | Novo | Adaptação F03 | Chamar query pública e devolver DTOs sem entidade |
| `apps/backend/src/usecase/partner/create-partner-purchase.dto.ts` | Novo | Entrada/saída de compra | Traduzir body estrito para o contexto `partner` e devolver três campos |
| `apps/backend/src/usecase/partner/create-partner-purchase.usecase.ts` | Novo | Compra externa | Delegar à reserva comum F04 e mapear saída `pending` |
| `apps/backend/src/usecase/partner/get-partner-ticket.dto.ts` | Novo | Consulta externa | Cinco campos exatos, sem metadados de canal/contato |
| `apps/backend/src/usecase/partner/get-partner-ticket.usecase.ts` | Novo | Consulta cross-canal | Delegar ao resumo F04 e mapear ticket inexistente |
| `apps/backend/src/domain/partner/partner-event.queries.ts` | Novo | Porta de leitura | Contrato mínimo do catálogo consumido pelo adapter de aplicação |
| `apps/backend/src/domain/partner/partner-ticket.queries.ts` | Novo | Porta de ticket | Contrato de consulta por ID opaco |
| `apps/backend/src/domain/partner/errors.ts` | Novo | Erros estáveis | `Unauthorized`, `EventNotAvailable`, `SoldOut`, `TicketNotFound` e sanitização interna |

### Infraestrutura HTTP

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/backend/src/infra/http/middleware/partner-api-key.ts` | Novo | Autenticação inicial | `onRequest`, comparação timing-safe e `401` sem parser |
| `apps/backend/src/infra/http/partner/partner.schemas.ts` | Novo | Schemas Fastify/Zod | Body/params estritos, formatos e serialization dos três responses |
| `apps/backend/src/infra/http/partner/list-events.handler.ts` | Novo | `GET events` | Chamar catálogo e devolver array de campos exatos |
| `apps/backend/src/infra/http/partner/create-purchase.handler.ts` | Novo | `POST purchase` | Validar shape, delegar à reserva e devolver `202` imediato |
| `apps/backend/src/infra/http/partner/get-ticket.handler.ts` | Novo | `GET ticket` | Consultar qualquer canal e devolver cinco campos |
| `apps/backend/src/infra/http/partner/partner.routes.ts` | Novo | Registro encapsulado | Aplicar hook, autenticar e registrar exatamente três paths |
| `apps/backend/src/infra/queries/partner/partner-event.prisma-queries.ts` | Novo | Adapter F03 | Adaptar `EventQueries` ao catálogo externo |
| `apps/backend/src/infra/queries/partner/partner-ticket.prisma-queries.ts` | Novo | Adapter F04 | Adaptar consulta de ticket sem duplicar SQL de regras |
| `apps/backend/src/infra/http/error-handler.ts` | Modificado | Mapeamento HTTP | Erros públicos exatos e fallback `internal_error` sanitizado |
| `apps/backend/src/infra/http/index.ts` | Modificado | Registro | Montar o plugin/rotas F06 |
| `apps/backend/src/main.ts` | Modificado | Composition root | Instanciar chave/queries/use cases/handlers sem imports reversos |

### Testes

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/backend/src/infra/http/middleware/partner-api-key.spec.ts` | Novo | Unitário | Precedência da chave, múltiplos valores, comparação segura |
| `apps/backend/src/infra/http/partner/partner.schemas.spec.ts` | Novo | Unitário | Objeto estrito, e-mail, cartão, IDs e serialization |
| `apps/backend/src/usecase/partner/create-partner-purchase.usecase.spec.ts` | Novo | Unitário | Delegação ao boundary comum sem identidade de participante |
| `apps/backend/src/usecase/partner/get-partner-ticket.usecase.spec.ts` | Novo | Unitário | Qualquer canal, shape sanitizada e não encontrado |
| `apps/backend/src/usecase/partner/list-partner-events.usecase.spec.ts` | Novo | Unitário | DTO público e delegação ao catálogo F03 |
| `tests/integration/partner-api.spec.ts` | Novo | Fastify/Prisma | Três rotas, precedência, bodies exatos, persistência e sanitização |
| `tests/integration/partner-purchase-concurrency.spec.ts` | Novo | PostgreSQL | Reuso da serialização de vagas de F04 sob chamadas concorrentes |
| `tests/e2e/partner-api.e2e.spec.ts` | Novo | E2E HTTP real | Chave, catálogo, compra, worker/estado e consulta cross-canal |

## 5. Contratos de API

### Convenções comuns

- **Base:** endereço HTTP do backend entregue por F01; nenhuma rota passa pelo BFF.
- **Autenticação:** `X-Api-Key: <chave>` em cada rota.
- **Chave ausente/inválida em qualquer rota:** `401`, body JSON exato:

```json
{"error":"unauthorized"}
```

- A autenticação ocorre em `onRequest`; ela precede parser, `Content-Type`, params, body, evento, ticket e vaga.
- Corpos e respostas são `application/json; charset=utf-8` e somente os campos documentados.
- IDs são strings estáveis, não interpretadas pelo cliente; os exemplos usam UUID v4 por compatibilidade com F03/F04.
- Valores de cartão, chave, e-mail, SQL, Prisma, stack trace e URL interna nunca aparecem em erro ou observabilidade.

### `GET /api/partner/events`

- **Método:** GET
- **Caminho:** `/api/partner/events`
- **Autenticação:** `X-Api-Key`
- **Request body:** nenhum
- **Sucesso:** `200`

| Campo | Tipo | Obrigatório | Validação | Descrição |
|---|---|---|---|---|
| `id` | `string` | Sim | UUID v4 opaco | ID estável do evento |
| `name` | `string` | Sim | string não vazia de F03 | Nome público |
| `startsAt` | `string` | Sim | ISO 8601 | Início com offset equivalente ao persistido |
| `priceCents` | `integer` | Sim | `> 0` | Preço corrente em centavos |
| `availableSeats` | `integer` | Sim | `>= 0` | Capacidade menos pendentes/confirmados |

**Response `200`:**

```json
[
  {
    "id": "8f2f3b71-5a9d-4c0e-bc71-a2de7d9d1f22",
    "name": "Jazz no Porão",
    "startsAt": "2026-12-05T21:00:00.000Z",
    "priceCents": 10000,
    "availableSeats": 2
  }
]
```

A lista contém somente eventos `published` e não cancelados. Cada item contém exatamente cinco campos; nenhum `ownerId`, `status`, capacidade, ocupação ou `participantId` é serializado.

| Falha | HTTP | Body exato |
|---|---:|---|
| Chave ausente/inválida | 401 | `{"error":"unauthorized"}` |
| Falha interna não prevista | 500 | `{"error":"internal_error"}` |

### `POST /api/partner/events/{eventId}/purchases`

- **Método:** POST
- **Caminho:** `/api/partner/events/{eventId}/purchases`
- **Autenticação:** `X-Api-Key`
- **Content-Type:** `application/json`
- **Body:** objeto estrito, sem campos adicionais
- **Sucesso:** `202`, somente depois de ticket e job persistidos

| Campo | Tipo | Obrigatório | Validação | Descrição |
|---|---|---|---|---|
| `buyerEmail` | `string` | Sim | trim, formato e-mail, lowercase, máx. 320 | Contato da compra; nunca identidade |
| `cardNumber` | `string` | Sim | regex `^[0-9]{16}$` | Número transitório, não persistido/retornado |

**Request:**

```json
{
  "buyerEmail": "ana@example.com",
  "cardNumber": "4000000000000001"
}
```

**Response `202`:**

```json
{
  "ticketId": "51c6da8f-6eb9-44bd-b7cb-e8a0cf6a1d91",
  "code": "K7Q2M9XA",
  "status": "pending"
}
```

| Campo | Tipo | Descrição |
|---|---|---|
| `ticketId` | `string` | UUID v4 estável/opaco do ingresso |
| `code` | `string` | Código único de check-in entregue por F04 |
| `status` | `"pending"` | Estado no instante da reserva aceita |

A resposta contém exatamente esses três campos. O `202` não espera o gateway; antes da resposta, reserva, ticket, job e ocupação já estão confirmados em PostgreSQL.

**Ordem e respostas de erro:**

1. autenticação;
2. parsing/validação do body;
3. disponibilidade do evento;
4. vaga/reserva.

| Condição | HTTP | Body exato |
|---|---:|---|
| Chave ausente/inválida | 401 | `{"error":"unauthorized"}` |
| `Content-Type` incorreto | 422 | `{"error":"invalid_request"}` |
| JSON inválido/malformado | 422 | `{"error":"invalid_request"}` |
| Campo ausente, adicional, e-mail inválido, cartão fora de 16 dígitos ou tipo incorreto | 422 | `{"error":"invalid_request"}` |
| Evento inexistente, `draft` ou `cancelled` | 404 | `{"error":"event_not_available"}` |
| Evento publicado sem vaga | 409 | `{"error":"sold_out"}` |
| Falha interna não prevista | 500 | `{"error":"internal_error"}` |

Nenhum erro ecoa o body, os campos enviados, o ID de evento como diagnóstico adicional, o cartão ou o comprador. Um `422` é decidido antes de consultar evento/vaga; um `404` é decidido antes de declarar sold out.

### `GET /api/partner/tickets/{ticketId}`

- **Método:** GET
- **Caminho:** `/api/partner/tickets/{ticketId}`
- **Autenticação:** `X-Api-Key`
- **Request body:** nenhum
- **Sucesso:** `200`

| Campo | Tipo | Descrição |
|---|---|---|
| `ticketId` | `string` | ID solicitado, estável/opaco |
| `code` | `string` | Código único do ingresso |
| `eventId` | `string` | Evento associado |
| `status` | `string` | Estado atual de F04 |
| `checkedIn` | `boolean` | Estado atual de check-in |

**Response `200`:**

```json
{
  "ticketId": "51c6da8f-6eb9-44bd-b7cb-e8a0cf6a1d91",
  "code": "K7Q2M9XA",
  "eventId": "8f2f3b71-5a9d-4c0e-bc71-a2de7d9d1f22",
  "status": "confirmed",
  "checkedIn": false
}
```

O ingresso pode ter vindo da web ou da API. A consulta nunca filtra por canal, sessão, parceiro ou e-mail e não devolve `participantId`, `buyerEmail`, preço, `createdAt`, job, cartão ou sufixo.

| Condição | HTTP | Body exato |
|---|---|---|
| Chave ausente/inválida | 401 | `{"error":"unauthorized"}` |
| ID inexistente ou inválido | 404 | `{"error":"ticket_not_found"}` |
| Falha interna não prevista | 500 | `{"error":"internal_error"}` |

## 6. Modelo de Dados

### Impacto

F06 não cria tabela, coluna, enum, migration ou cache. A fonte persistida permanece PostgreSQL/Prisma. A API lê os modelos de F03/F04 e somente adapta resultados para JSON; duplicar `availableSeats`, status, preço ou vínculo em armazenamento próprio quebraria a consistência do produto.

### Leitura de evento F03

| Campo persistido | Tipo PostgreSQL/Prisma | Uso F06 | Regra |
|---|---|---|---|
| `events.id` | `UUID` / `String @db.Uuid` | `id` | Stable opaque ID |
| `events.name` | `varchar/text` / `String` | `name` | Somente valor público de evento publicável |
| `events.starts_at` | `timestamptz` / `DateTime @db.Timestamptz` | `startsAt` | Serialização ISO 8601 |
| `events.price_cents` | `integer` / `Int` | `priceCents` | Inteiro positivo vigente |
| `events.capacity` | `integer` / `Int` | origem de `availableSeats` | Nunca excedida |
| `events.occupied_seats` | `integer` / `Int` | origem de `availableSeats` | `capacity - occupied_seats` |
| `events.status` | `varchar` / `String` | filtro | somente `published` |
| `events.cancelled_at` | `timestamptz?` / `DateTime?` | filtro | somente `NULL` |

**Contrato de query:** retornar somente `published` com `cancelled_at IS NULL`, projetando o cálculo `greatest(0, capacity - occupied_seats)` como `availableSeats`. A execução deve usar os índices/queries de F03, não uma consulta concorrente própria.

### Escrita/leitura de ingresso F04

| Campo persistido | Tipo PostgreSQL/Prisma | Uso F06 | Regra |
|---|---|---|---|
| `tickets.id` | `UUID` / `String @db.Uuid` | `ticketId` | Stable opaque ID |
| `tickets.event_id` | `UUID` / FK | `eventId` | Referência ao evento |
| `tickets.code` | `varchar(32)` / `String` | `code` | Único, fornecido por F04 |
| `tickets.status` | `varchar(16)` / `String` | `status` | Estado real de F04 |
| `tickets.checked_in` | `boolean` / `Boolean` | `checkedIn` | Valor real de F04 |
| `tickets.channel` | `varchar(16)` / `String` | não exposto | `partner` na compra F06 |
| `tickets.participant_id` | `UUID?` / FK opcional | não exposto | Deve permanecer `NULL` em compra partner |
| `tickets.buyer_email` | `varchar(320)` / `String` | não exposto | Contato normalizado, sem conta/sessão |
| job `payload` | JSON de F04 | não exposto | Somente sufixo permitido, nunca cartão completo |

**Invariantes consumidos:** o `ReserveTicketUseCase` valida o corpo já estruturado e executa lock/contagem/insert/job/incremento em uma única transação de F04. O handler F06 não lê `occupied_seats` para decidir venda por conta própria. A consulta por ticket não altera estado e não exige canal.

### Configuração não persistida

| Chave | Tipo | Obrigatória | Local | Regra |
|---|---|---|---|---|
| `PARTNER_API_KEY` | string | Sim | somente `src/config/env.ts`/servidor | Mínimo 32 caracteres; sem echo, fallback de produção ou prefixo público |

### Migração

Não há migration F06. Mudanças necessárias em `schema.prisma` ou migração pertencem às features F03/F04; qualquer divergência descoberta deve falhar o pré-check de dependência até que a feature dona entregue o contrato.

## 7. Estratégia de Testes

### Seams públicos

1. **Service de parceiro:** invocação dos casos de uso/adapters públicos; verifica delegação observável, shape e erros, sem classes internas.
2. **HTTP Fastify:** `inject()` e depois socket real; verifica precedência, status, headers, corpo byte-shape e ausência de campos extras.
3. **PostgreSQL:** banco real migrado; verifica catálogo filtrado, compra atômica e ticket any-channel sem mocks produtivos.
4. **E2E API:** catálogo → compra → leitura pendente → transição do worker → nova leitura, sempre com `X-Api-Key`.
5. **Sanitização:** captura controlada de respostas/logs e inspeção do ticket/job; nunca fixa cartão completo como saída de teste.

### Unitários e schemas

| Arquivo | Funções/descrições de teste |
|---|---|
| `partner-api-key.spec.ts` | `authorizes matching header`; `rejects missing key`; `rejects invalid key`; `runs before body parser`; `does not accept duplicate header values`; `never returns key` |
| `partner.schemas.spec.ts` | `accepts exact purchase body`; `rejects missing/extra field`; `rejects invalid email`; `rejects card with 15/17 digits or separators`; `serializes only response fields` |
| `list-partner-events.usecase.spec.ts` | `maps public query item exactly`; `preserves current availability`; `omits internal event fields` |
| `create-partner-purchase.usecase.spec.ts` | `uses shared partner reservation`; `returns pending tuple`; `does not request or create participant`; `forwards no full card beyond allowed boundary` |
| `get-partner-ticket.usecase.spec.ts` | `reads web ticket`; `reads partner ticket`; `returns exact five fields`; `maps absence to ticket_not_found` |

### Integração Fastify/PostgreSQL

| Arquivo | Cenários |
|---|---|
| `tests/integration/partner-api.spec.ts` | três rotas com chave válida; 401 precede JSON inválido/params/recurso em cada rota; catálogo somente publicável; `422` antes de evento; `404` antes de vaga; `409` sold out; `404` ticket; compras partner sem `participantId`/user; corpo e cabeçalho sanitizados |
| `tests/integration/partner-purchase-concurrency.spec.ts` | para evento isolado lotação 5, 30 POSTs concorrentes produzem exatamente 5 `202` e 25 `409 {"error":"sold_out"}`; `occupied_seats=5`; cada `202` tem ticket/job |
| `tests/integration/partner-error-sanitization.spec.ts` | falha Prisma/config/adaptação vira `500 {"error":"internal_error"}`; logs possuem request ID/diagnóstico sanitizado, sem stack/SQL/chave/cartão/e-mail |

### E2E HTTP e estado

| Arquivo | Jornadas |
|---|---|
| `tests/e2e/partner-api.e2e.spec.ts` | chave válida lista somente evento publicado; compra retorna exatamente `202/ticketId/code/pending`; consulta imediata retorna o ticket; após o worker, recarrega `confirmed` para final `0001`; consulta encontra ingresso originalmente criado pela web |
| `tests/e2e/partner-api-precedence.e2e.spec.ts` | em cada rota, chave ausente/inválida domina payload/recurso; na compra, body inválido domina evento inexistente e evento indisponível domina sold out |

O E2E usa serviço Fastify real, PostgreSQL migrado, seed/factories e worker de F04. Não inicia web/BFF. Não usa F05/F07/F08 para observar o ticket: consulta a rota de parceiro e o efeito persistido diretamente necessário à jornada.

### TDD, qualidade e runtime

Cada slice começa com teste red no seam público, termina verde com a implementação mínima e nunca é commitado em estado red. Fronteiras HTTP exigem `inject()` e integração/socket real; reserva exige PostgreSQL/concorrência; consulta exige estado de ticket F04 e worker real quando observar transição. Depois do green: `code-simplifier`, gates oficiais de F01, `git diff --check`, revisão de segredos, progresso auditável e commit verde. Nenhum gate alternativo substitui `npm run gates`/comandos oficiais quando disponíveis.
