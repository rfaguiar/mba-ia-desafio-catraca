# Especificação Técnica: Cancelamento e estorno

## 1. Visão Geral Técnica

### O que

F08 entrega o cancelamento terminal de eventos publicados pela URL de gestão do próprio organizador. A confirmação executa uma única transação PostgreSQL que bloqueia o evento, muda seu estado para `cancelled`, converte `confirmed` em `refunded`, converte `pending` em `cancelled`, zera a ocupação projetada, encerra os jobs de pagamento atingidos e registra um evento de domínio durável. O commit é o único ponto de visibilidade: evento, ingressos, vagas, jobs e registro de cancelamento nunca aparecem parcialmente.

A feature integra o estado terminal de F03 com ingressos e jobs de F04. Também adapta as consultas de F03, o boundary de reserva de F04 e a página operacional consumidora para que cancelamento impeça imediatamente nova edição, publicação, compra, check-in e qualquer nova transformação financeira.

### Por quê

Cancelar no objeto de evento isolado permitiria que catálogo, compras, worker e painel observassem versões diferentes do negócio. F08 fixa uma única decisão serializável no PostgreSQL: a mesma transação tanto bloqueia novas operações quanto altera os ingressos elegíveis. A atualização condicional do worker de F04 é o complemento necessário: uma resposta que estava em trânsito somente pode atingir um ingresso ainda `pending`; `cancelled` e `refunded` permanecem terminais.

O desenho preserva o preço histórico: estornar é transicionar o estado, sem apagar, recalcular ou reusar `price_cents`. A receita derivada deixa de incluir esses ingressos porque passa a considerar somente `confirmed`, enquanto a contagem `refunded` continua auditável.

### Escopo

**Incluído:**

- Cancelamento explícito e irreversível somente de evento `published` pelo proprietário autenticado.
- Negação neutra de visitante, participante, evento alheio ou inexistente.
- Repetição idempotente do cancelamento, sem novos eventos, decrements ou transições.
- Transação única para evento, ingressos, vagas, jobs e evento de domínio durável.
- Transição em lote `confirmed` → `refunded` e `pending` → `cancelled`; preservação de `declined`, `cancelled` e `refunded`.
- Encerramento condicional dos jobs de pagamento dos ingressos transicionados.
- Worker F04 protegendo `cancelled` e `refunded` contra decisão tardia de gateway.
- Remoção imediata após o commit dos catálogos público/web e de parceiros e bloqueio do boundary comum de reserva.
- Bloqueio de edição e publicação em `cancelled`.
- Página de gestão sem edição/publicação, com aviso **Evento cancelado**, zero vagas e receita zero após recarga.
- Painel com contagem de estornos coerente e resposta de check-in **Evento cancelado**.
- BFF same-origin, handler Fastify, schemas Zod, DTOs e erros estáveis.
- Migração Prisma/PostgreSQL, índices/constraints de cancelamento e testes de atomicidade, concorrência, idempotência, temporalidade, HTTP, worker, evento, UI e E2E.

**Fora do escopo:**

- Cancelamento ou transferência iniciados pelo participante.
- Reembolso real em adquirente externo, captura, estorno financeiro assíncrono ou conciliação bancária; `refunded` é o estado persistido do produto.
- Cadastro de organizador, identidade, edição, criação ou publicação original de eventos.
- Compra, listagem da API de parceiros ou painel/check-in como capacidades novas; F08 somente modifica sua leitura/permitência diante de `cancelled`.
- WebSocket, SSE, polling automático ou atualização em tempo real.
- Reativação, republicação, desfazer cancelamento ou editar o preço após terminalidade.
- Mudança do preço histórico pago, do código do ingresso ou do atributo `checkedIn` durante o estorno.

### Complexidade e rastreabilidade

F08 é **complexa**: atravessa domínio, PostgreSQL, worker, HTTP/BFF, evento durável, consultas de catálogo/reserva/operação, UI e E2E. Pertence à **Wave 5**, com prioridade 1 e dependências declaradas **F02, F03 e F04**, além da fundação transitiva F01.

`Consumes` determina principal/autorização, agregado de evento e ingressos/jobs. `Provides` determina o estado terminal e as regras consumidas por catálogo, venda, edição, publicação e check-in. `Capabilities`, `Experience` e `Error Handling` informam a transação, a idempotência, os estados, os textos e os bloqueios. Os critérios próprios e os critérios de integração cuja ação observável pertence a F08 são mapeados somente no `Coverage Manifest`; critérios de consumidores F05/F06/F07 não entram como dependências desta feature.

Os serviços públicos de cancelamento e operabilidade têm consumidores reais fora do módulo: a página/rota de gestão da feature de eventos, a operação comum de reserva de F04 e as queries F08 fechadas por flag que recebem consumidores futuros. Isso admite a superfície `Service` sem transformar entidades, VOs ou helpers internos em itens.

## 2. Impacto de Arquitetura

### Diagrama de contexto

```mermaid
flowchart LR
    O["Organizador proprietário"] --> W["apps/web"]
    W --> BFF["BFF same-origin"]
    BFF --> API["Fastify - cancelamento"]
    API --> AUTH["Sessão e propriedade de F02"]
    API --> UC["CancelEventUseCase"]
    UC --> E["Agregado Event de F03"]
    UC --> PORT["EventCancellationRepository"]
    PORT --> TX["Transação PostgreSQL"]
    TX --> ER[("events")]
    TX --> TR[("tickets")]
    TX --> JR[("foundation_jobs")]
    TX --> DR[("event_cancellation_events")]
    DR --> EVT["Evento event.cancelled.v1"]
    Q["Catálogos e queries"] --> ER
    Q --> TR
    R["Reserva de F04"] --> TX
    G["Worker de F04"] --> TR
    G -. "UPDATE somente WHERE pending" .-> TR
    W --> UI["Página própria em estado cancelado"]
```

### Fluxo de cancelamento

1. O BFF encaminha a sessão e `Origin`; o Fastify resolve o principal de F02.
2. O handler valida shape, cria o DTO com `actorId` confiável e chama o caso de uso.
3. O caso de uso exige papel `organizer` e invoca uma única porta transacional; payload nunca informa `ownerId`.
4. A implementação adquire `SELECT ... FOR UPDATE` na linha do evento já filtrada por proprietário.
5. Se a linha não existe ou é alheia, devolve `not_found` indistinguível. Se está `draft`, devolve `event_not_operable`.
6. Se já está `cancelled`, lê o registro existente e devolve o mesmo snapshot sem repetir efeito.
7. Se está `published`, a mesma transação:
   - atualiza evento para `cancelled`, grava `cancelled_at` e define `occupied_seats=0`;
   - atualiza tickets `confirmed` para `refunded` e `pending` para `cancelled`;
   - preserva `declined`, `cancelled`, `refunded`, preço histórico, código e check-in;
   - encerra jobs dos tickets atingidos que ainda não estão concluídos;
   - insere exatamente um registro `event.cancelled.v1`;
   - grava o snapshot final em um retorno DTO.
8. Depois do commit, reloads de catálogo, API, compra, painel e gestão observam o estado terminal. Antes do commit, todos continuam observando o estado anterior.

### Concorrência e atomicidade

`CancelEvent` e as mutações de F04 usam sempre a linha do evento como primeiro recurso bloqueado. Cancelamento adquire esse lock antes das linhas de ticket; aplicação de resultado do gateway também adquire lock do evento depois de obter o ticket, mantendo ordem documentada: `events` → `tickets` → `foundation_jobs`. Respostas externas do gateway são chamadas fora de qualquer transação longa.

O registro de cancelamento possui unicidade por `event_id`, tornando repetição ou duas confirmações simultâneas idempotentes. Updates de ticket são condicionais pelo status de origem. A transação pode terminar sem ticket elegível, mas ainda cancela o evento validamente. Uma falha antes do commit reverte todas as tabelas afetadas; não há tarefa posterior necessária para cumprir os estados em até 10 segundos.

### Componentes afetados

| Área | Componente | Impacto |
|---|---|---|
| Domínio | `Event`, status terminal e política de operabilidade | Impede edição/publicação/venda e expõe a transição |
| Aplicação | `CancelEventUseCase` | Autorização e boundary transacional público |
| PostgreSQL | Evento, tickets, jobs e registro durável | Commit atômico, idempotência e encerramento |
| Worker | `ProcessPaymentJobUseCase`/adapter F04 | Decisão tardia só afeta `pending` |
| Leitura | Catálogo, detalhes, compra e painel | Filtram/derivam estado terminal na fonte única |
| Fastify | Handler e rota própria | Mutation explícita, status e erros estáveis |
| Next.js | BFF e página de gestão | Confirmação, reload, aviso e controles removidos |
| Evento | Registro `event.cancelled.v1` | Evidência atômica com contagens, sem duplicidade |
| Verificação | Vitest, PostgreSQL real e Playwright | Conclusão, rollback, corrida, gateway tardio e UI |

## 3. Decisões Técnicas e Assumptions

| Decisão | Abordagem escolhida | Alternativa considerada | Trade-off aceito |
|---|---|---|---|
| Ponto de serialização | Lock da linha de `events` por `FOR UPDATE`, seguido de tickets/jobs | Lock no processo ou SERIALIZABLE amplo | Contenção limitada a um evento, ordem previsível |
| Atomicidade | Uma transaction cobre evento, tickets, jobs, ocupação e evento durável | Tarefa compensatória ou job de estorno posterior | Commit ligeiramente maior, sem janela parcial |
| Estado terminal | `cancelled`/`refunded` só entram por transições condicionais de origem conhecida | Sobrescrita incondicional | Rastreabilidade e proteção contra corrida |
| Repetição | Resultado estável `200` com snapshot de `event.cancelled.v1` existente | `409` na repetição | Facilita retry e idempotência do cliente |
| Evento durável | Registro append-only único por `event_id` no mesmo commit | Publicação best-effort após commit | Nenhum commit sem evidência e nenhum evento antecipado |
| Jobs tardios | `UPDATE tickets WHERE status='pending'`; job cancelado conclui sem efeito | Cancelar chamada externa em voo | Gateway pode responder, mas a decisão não reabre terminalidade |
| Vagas | `occupied_seats=0` no commit e projeção cancelada sempre zero | Preservar contador histórico | Disponibilidade correta; ocupação histórica deriva dos tickets |
| Receita | Soma somente `confirmed`; `refunded` sai da receita e conta separado | Subtrair refunded do histórico confirmado | Uma projeção F08 reutilizável sem aritmética duplicada |
| Check-in | Política do fluxo existente observa evento cancelado antes de ticket após validação de pertencimento | Alterar status de ticket por check-in | Mensagem **Evento cancelado** consistente com R10 |
| UI | Server Component carrega estado; pequeno Client Component confirma ação | Página inteira cliente ou polling | Bundle menor e reload suficiente |
| BFF | Route Handler same-origin existente, sem URL backend no browser | Chamada direta ao Fastify | Mantém cookie HttpOnly e política de origem |
| Estorno | Estado de domínio `refunded`; nenhum processador financeiro real | Integrar gateway de refund | Sem dependência externa exigida pelo PRD |
| Gates | Omitir `## Quality gates` até F01 produzir manifests/scripts reais | Declarar comandos planejados | O plano exigirá descobrir e rodar os gates oficiais |

### Assumptions

1. F02–F04 são dependências aprovadas e ainda não implementadas neste planejamento. O triple de F08 os consome como contratos existentes; nenhum código pressuposto é declarado como já presente.
2. O closure autorizado é F08 + F01 transitiva + F02 + F03 + F04. Prerequisites e itens não exigem implementação de F05, F06 ou F07 como pré-condição.
3. F02 entrega `organizer-a@catraca.local`, `organizer-b@catraca.local`, papel persistido, sessão `catraca_session` e `AuthorizeEventOwner`.
4. F03 mantém `events.owner_id`, `status`, `capacity`, `occupied_seats`, `price_cents`, `starts_at` e rotas/queries de gestão. F04 mantém `tickets`, preços históricos, `checked_in` e `foundation_jobs.ticket_id`.
5. `refunded` representa estorno lógico do MVP. Nenhum novo valor ou gateway financeiro é chamado; o estado do ticket é a evidência.
6. O cancelamento só admite evento publicado. Draft recebe `409 {"error":"event_not_operable"}`; repetição de cancelled recebe `200` e o snapshot original.
7. Evento alheio ou inexistente recebe `404 {"error":"not_found"}`. Participante recebe `403 {"error":"forbidden"}`; visitante recebe `401 {"error":"unauthenticated"}`.
8. A confirmação gráfica usa texto irreversível e botão **Cancelar evento**. Sucesso navega/recarrega para a mesma URL; não há atualização em tempo real.
9. O limite de 10 segundos é medido do início da ação confirmada até o estado final persistido. Como tudo termina no próprio commit, o esperado é antes do timeout, não um job posterior.
10. A migração não altera enum/status existente de `tickets`; F04 já reserva `cancelled` e `refunded`. Ela acrescenta campos/registro necessários à terminalidade.
11. Estado persistente usa `apps/backend/prisma/seed.ts` e `apps/backend/tests/factories/`; configuração usa `.env.test`; fixtures, quando necessárias, usam `tests/fixtures/f08/`; mocks ficam em `tests/mocks/`.
12. O projeto ainda não possui manifest/scripts de produto; por isso o contrato omite Quality gates e o plano obriga descoberta dos comandos oficiais criados por F01.
13. As superfícies são `Service`, `HTTP API`, `UI`, `Worker`, `Event` e `E2E`: há boundary público de cancelamento, mutação web, processamento concorrente, evento durável, interface humana e prova cross-stack.
14. O evento de domínio `event.cancelled.v1` é persistido em tabela append-only como parte da transaction. Ele serve como contrato verificável para consumidores já presentes ou futuros sem torná-los prerequisite.
15. Catálogo web, catálogo parceiro, reserva, check-in e painel não duplicam status: leem a mesma linha de `events` e tickets após o commit.
16. `F08_PREPARATION_PROBES_ENABLED=true` habilita somente em teste/desenvolvimento probes F08 para catálogo de parceiro, snapshot operacional e prioridade de check-in. Esses probes exercitam as queries/políticas que F06/F07 consumirão depois, sem exigir que essas features existam ou declarar seus estados como prerequisito.

### Traceabilidade do PRD

| Bloco do PRD | Destino técnico |
|---|---|
| Consumes | Seções 1, 2, 4 e 6; pré-requisitos de F02/F03/F04 |
| Provides | estado terminal, evento durável e bloqueios documentados em arquitetura, componentes e contratos |
| Capabilities | transação, transições, idempotência, bloqueio e worker |
| Experience | diálogo irreversível, recarga, ausência de edição, aviso de cancelamento e painel zero |
| Error Handling | `401/403/404/409/500`, rollback e repetição sem segundo efeito |

## 4. Visão de Componentes

### Banco, seed e configuração

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/backend/prisma/schema.prisma` | Modificado | Estado de cancelamento | Adicionar `cancelled_at` e modelos de auditoria/evento sem alterar preço/ticket |
| `apps/backend/prisma/migrations/<timestamp>_event_cancellation/migration.sql` | Novo | Migração PostgreSQL | Coluna, índices, checks, unique por evento e evento durável |
| `apps/backend/prisma/seed.ts` | Modificado | Harness reproduzível | Preservar contas/eventos; permitir opt-in de cenários F08 sem cancelar o ambiente padrão |
| `apps/backend/tests/factories/event-cancellation.factory.ts` | Novo | Estados de teste | Criar published/draft/cancelled com tickets, jobs e donos conhecidos |
| `apps/backend/src/config/env.ts` | Modificado | Configuração | Reutilizar URLs, origem e timeout de 10 segundos sem segredo |
| `.env.test` | Modificado | Testes | Definir base web/API, DB, cookie, origem e `CANCELLATION_TIMEOUT_MS=10000` |

### Domínio

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/backend/src/domain/event/event.entity.ts` | Modificado | Aggregate root | Adicionar cancelamento terminal sem permitir outra saída de `cancelled` |
| `apps/backend/src/domain/event/event-status.vo.ts` | Modificado | Estado | Modelar `draft/published/cancelled` e guardas de edição/publicação |
| `apps/backend/src/domain/event/event-cancellation.ts` | Novo | Resultado de valor | Contar confirmed/pending transicionados e carregar snapshot idempotente |
| `apps/backend/src/domain/event/event-cancellation.repository.ts` | Novo | Porta transacional | Executar evento/tickets/jobs/registro em um único boundary |
| `apps/backend/src/domain/event/event-cancellation-event.ts` | Novo | Evento de domínio | Contrato `event.cancelled.v1`, versão, evento, contagens e instante |
| `apps/backend/src/domain/event/event-operability.policy.ts` | Novo/Modificado | Política compartilhada | Declarar edição/publicação/venda/check-in permitidos ou bloqueados |
| `apps/backend/src/domain/event/errors.ts` | Modificado | Erros públicos | `event_not_operable`, acesso e falha de cancelamento |
| `apps/backend/src/domain/ticket/ticket-status.vo.ts` | Modificado | Estados do ticket | Tornar `cancelled` e `refunded` terminais no domínio |
| `apps/backend/src/domain/ticket/payment-job.repository.ts` | Modificado | Porta do worker | Permitir conclusão idempotente sem aplicar resultado terminal |

### Casos de uso e DTOs

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/backend/src/usecase/event/cancel-event.usecase.ts` | Novo | Cancelamento | Aplicar papel/propriedade e executar a porta atômica |
| `apps/backend/src/usecase/event/cancel-event.dto.ts` | Novo | Contrato | Entrada/retorno sanitizado com ID, estado, contagens e instante |
| `apps/backend/src/usecase/event/get-owner-event.dto.ts` | Modificado | Detalhe | Expor `status`, `cancelledAt`, zero vagas e flags operacionais |
| `apps/backend/src/usecase/ticket/reserve-ticket.usecase.ts` | Modificado | Reserva | Propagar cancelamento como `event_not_available` antes de persistir |
| `apps/backend/src/usecase/ticket/process-payment-job.usecase.ts` | Modificado | Gateway | Continuar aplicando decisão exclusivamente a `pending` |
| `apps/backend/src/usecase/event/get-cancelled-event-snapshot.dto.ts` | Novo | Snapshot operacional | Mostrar estado, receita zero, refunded e zero vagas sem depender de F07 |
| `apps/backend/src/usecase/ticket/classify-cancelled-ticket-check-in.dto.ts` | Novo | Preparação de check-in | Preservar pertencimento primeiro e a mensagem de evento cancelado sem implementar F07 |

### Infraestrutura PostgreSQL, worker e evento

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/backend/src/infra/repository/event/event-cancellation.prisma-repository.ts` | Novo | Transação | Lock, updates condicionais, jobs, evento e snapshot em `$transaction` |
| `apps/backend/src/infra/repository/event/event.mapper.ts` | Modificado | Mapper | Reidratar `cancelled_at` e impedir campo ausente/cancelado incoerente |
| `apps/backend/src/infra/repository/ticket/payment-job.prisma-repository.ts` | Modificado | Worker | Completar job sem tocar ticket terminal; manter claim idempotente |
| `apps/backend/src/infra/repository/ticket/ticket.prisma-repository.ts` | Modificado | Reserva/transição | Condicionar venda e decisão pela linha de evento/estado pending |
| `apps/backend/src/infra/queries/event/event.prisma-queries.ts` | Modificado | Leitura | Excluir `cancelled` do catálogo e projetar zero disponibilidade |
| `apps/backend/src/infra/queries/event/cancelled-event.prisma-queries.ts` | Novo | Queries F08 | Expor filtro publicável e snapshot com disponibilidade/receita/refunded coerentes |
| `apps/backend/src/infra/http/event/event-cancellation-probe.handler.ts` | Novo | Preparation Pattern | Expor catálogo parceiro, snapshot e prioridade de check-in somente sob flag F08 |
| `apps/backend/src/infra/worker/payment-job.worker.ts` | Modificado | Worker | Tratar resposta tardia como no-op e finalizar job sem efeito |
| `apps/backend/src/infra/event/event-cancellation.prisma-publisher.ts` | Novo | Evento durável | Persistir `event.cancelled.v1` na transaction sem publicar antes do commit |
| `apps/backend/src/infra/http/event/cancel-event.handler.ts` | Novo | Handler | Zod, actor confiável e resposta `200`/erros |
| `apps/backend/src/infra/http/event/event.routes.ts` | Modificado | Rotas | Registrar `POST /cancel` sem rota concorrente |
| `apps/backend/src/infra/http/error-handler.ts` | Modificado | Erros | Mapear operabilidade, auth e falha atômica |
| `apps/backend/src/infra/http/index.ts` | Modificado | Registro | Registrar a rota e probes somente quando aplicável |
| `apps/backend/src/main.ts` | Modificado | Composition | Conectar repository, use case, publisher, handler e worker |

### Web e BFF

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/web/app/api/[...path]/route.ts` | Modificado | BFF | Encaminhar POST de cancelamento, `Origin`, cookie, status e corpo |
| `apps/web/lib/event-api.ts` | Modificado | Cliente servidor | Incluir cancelamento e flags operacionais do evento |
| `apps/web/app/organizer/events/[eventId]/page.tsx` | Modificado | Página própria | Remover edição/publicação/check-in após `cancelled` e exibir aviso |
| `apps/web/app/organizer/events/[eventId]/cancel-event-dialog.tsx` | Novo | Confirmação cliente | Explicar irreversibilidade, prevenir duplo submit e recarregar |
| `apps/web/app/organizer/events/[eventId]/event-management-actions.tsx` | Modificado | Ações | Exibir cancelamento somente a publicado; esconder depois do sucesso |
| `apps/web/app/organizer/events/[eventId]/cancelled-event-summary.tsx` | Novo | Resumo terminal | Mostrar zero vagas/receita e quantidade de estornados na página F03 |
| `apps/web/app/page.tsx` | Modificado | Vitrine | Retirar o evento na primeira recarga após commit |
| `apps/web/components/event-card.tsx` | Modificado | Compra | Não renderizar CTA em estado terminal ou receber compra cancelada |

### Testes, fixtures e progresso

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/backend/src/domain/event/event.entity.spec.ts` | Modificado | Domínio | Terminalidade, idempotência e bloqueios |
| `apps/backend/src/usecase/event/cancel-event.usecase.spec.ts` | Novo | TDD aplicação | Propriedade, draft, repetição e snapshot |
| `tests/integration/event-cancellation.spec.ts` | Novo | PostgreSQL | Atomicidade, rollback, contagens e idempotência |
| `tests/integration/event-cancellation-race.spec.ts` | Novo | Concorrência | Cancelamento versus compra/check-in/worker |
| `tests/integration/payment-worker-cancellation.spec.ts` | Novo | Worker | Respostas tardias de approval/decline não alteram terminal |
| `tests/integration/event-cancellation-http.spec.ts` | Novo | HTTP/BFF | Status, corpo, cookie, origem e propriedade |
| `tests/integration/event-cancellation-queries.spec.ts` | Novo | Consultas | Catálogos, venda, painel e zero disponibilidade/receita |
| `tests/e2e/event-cancellation.e2e.spec.ts` | Novo | Playwright | Confirmação, reload, remoção de campos e bloqueios |
| `tests/e2e/event-cancellation-late-gateway.e2e.spec.ts` | Novo | Cross-stack | Cancelar pending/confirmed e deixar gateway tardio completar |
| `tests/fixtures/f08/cancellation-cases.json` | Novo | Fixture | Matriz de status anteriores e resultados esperados |
| `tests/mocks/payment-gateway.mock.ts` | Modificado | Determinismo unitário | Liberar respostas tardias sem mock em produção |
| `docs/F08-cancelamento-e-estorno/implementation-progress.md` | Novo (fase de implementação) | Diário | Slices, commits, gates, itens, revisão e desvios |

## 5. Contratos de API, UI, Query e Evento

### Convenções

- JSON usa `application/json`.
- Erros estáveis usam `{"error":"codigo"}` e não incluem stack, SQL, proprietário ou conteúdo do evento alheio.
- Mutação browser exige sessão `catraca_session` e `Origin` permitido.
- O BFF é a única origem chamada pelo JavaScript; a URL interna do Fastify permanece no servidor.
- `eventId`, `ticketId` e IDs de usuário são UUIDs.
- O cancelamento termina em `200` tanto no primeiro commit quanto na repetição idempotente.

### Serviço `CancelEventUseCase`

Entrada:

| Campo | Tipo | Obrigatório | Origem |
|---|---|---:|---|
| `eventId` | UUID | sim | path do handler |
| `actorId` | UUID | sim | principal F02 resolvido na fronteira |
| `confirmed` | boolean literal `true` | sim | confirmação explícita do cliente |

Saída:

```json
{
  "eventId": "3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1",
  "status": "cancelled",
  "cancelledAt": "2027-01-10T18:00:00.000Z",
  "refundedCount": 2,
  "cancelledCount": 1,
  "availableSeats": 0,
  "revenueCents": 0,
  "idempotent": false
}
```

Na repetição, `cancelledAt` e as contagens são as mesmas e `idempotent` muda para `true`; não se cria segundo evento durável nem se altera ticket.

### `POST /api/organizer/events/:eventId/cancel`

- **Autenticação:** sessão F02; papel `organizer`.
- **Origem:** permitida pelo BFF.
- **Corpo:** `{"confirmed":true}`.

**Request:**

| Campo | Tipo | Obrigatório | Validação | Descrição |
|---|---|---:|---|---|
| `confirmed` | boolean | sim | exatamente `true` | Confirmação explícita e irreversível |

```json
{
  "confirmed": true
}
```

**Sucesso `200`:**

```json
{
  "eventId": "3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1",
  "status": "cancelled",
  "cancelledAt": "2027-01-10T18:00:00.000Z",
  "refundedCount": 2,
  "cancelledCount": 1,
  "availableSeats": 0,
  "revenueCents": 0,
  "idempotent": false
}
```

| Código | HTTP | Condição |
|---|---:|---|
| `invalid_request` | 422 | corpo inválido, `confirmed` ausente ou diferente de `true` |
| `event_not_operable` | 409 | evento próprio em `draft` |
| `not_found` | 404 | evento inexistente ou pertencente a outro organizador |
| `unauthenticated` | 401 | sessão ausente/inválida |
| `forbidden` | 403 | principal válido, mas não organizador |
| `invalid_origin` | 403 | mutação web fora da origem permitida |
| `internal_error` | 500 | falha antes do commit; nenhum estado parcial é visível |

### `GET /api/organizer/events/:eventId` após cancelamento

O DTO de F03 continua sendo o contrato da URL própria e acrescenta:

```json
{
  "status": "cancelled",
  "cancelledAt": "2027-01-10T18:00:00.000Z",
  "availableSeats": 0,
  "isEditable": false,
  "isPublishable": false,
  "canSell": false,
  "canCheckIn": false
}
```

Campos de tickets, contadores e dados alheios não são expostos sem a rota/autorização correspondente. Evento alheio continua `404 {"error":"not_found"}`.

### Consultas afetadas

| Superfície herdada | Regra F08 |
|---|---|
| `GET /api/events` | Filtra `status='published'`; cancelled desaparece no commit seguinte |
| `GET /api/partner/events` | Mesmo predicado; cancelled retorna ausência e contagem zero nunca é publicada |
| Reserva web/parceiro | Sob lock, estado cancelled ou diferente de published produz `404 {"error":"event_not_available"}` |
| Edição de evento | Estado cancelled produz `409 {"error":"event_not_operable"}` sem mutação |
| Publicação | Estado cancelled produz `409 {"error":"event_not_operable"}` sem reativação |
| Snapshot de preparação operacional | `availableSeats=0`, `revenueCents=0` e `refunded` contam ingressos `refunded`; F07 reutilizará a mesma query quando existir |
| Probe de check-in F08 | Depois de resolver que o código pertence ao evento, cancelled produz a mensagem **Evento cancelado**; o probe não implementa F07 |

Os probes F08 existem somente quando `F08_PREPARATION_PROBES_ENABLED=true`; eles não expõem `X-Api-Key`, não simulam a autenticação ou as rotas de F06/F07 e não são registrados em produção. Seu objetivo é provar, dentro do closure F02/F03/F04, a mesma política/query que os consumidores futuros irão chamar.

### Probes fechados de preparação

`GET /api/f08/partner-catalog-probe` retorna a mesma projeção publicável que a consulta de F03 usará para expor eventos a F06. `GET /api/f08/events/:eventId/operational-snapshot` usa a query F08 para validar `availableSeats`, `revenueCents` e `refunded`. `POST /api/f08/events/:eventId/check-in-probe` recebe `{ "code": "..." }`, verifica primeiro pertencimento ao evento e então responde `409` com `{"message":"Evento cancelado"}` quando o evento é terminal.

Os probes não recebem usuário parceiro, não usam `X-Api-Key`, não criam tela/painel de F07 e não alteram o contrato fixo de F06. Eles são removidos do registro de rotas em produção e existem para satisfazer o Preparation Pattern sem transformar F06/F07 em dependências.

### Evento durável `event.cancelled.v1`

O registro é append-only e inserido no mesmo commit do cancelamento:

```json
{
  "type": "event.cancelled.v1",
  "eventId": "3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1",
  "occurredAt": "2027-01-10T18:00:00.000Z",
  "actorId": "organizer-a-id",
  "refundedCount": 2,
  "cancelledCount": 1,
  "aggregateVersion": 1
}
```

Não existe publicação best-effort antes do commit. Um replay entrega o mesmo conteúdo sem segundo efeito; a unique de evento impede dois registros. Payload não contém nome, local, preço, código, cartão ou dados de participante.

### UI de gestão

- Evento `published` oferece ação **Cancelar evento**.
- O diálogo informa que a ação é irreversível e exige confirmação explícita.
- Durante a chamada, o botão fica desabilitado e evita submissão duplicada.
- Sucesso permanece/recarrega na URL própria, exibe **Evento cancelado** e remove campos de edição, ação de publicar e formulário de check-in.
- Evento `draft` não oferece cancelamento; cancelled não oferece novamente.
- O painel mostra zero vagas, receita zero e `refunded` coerente.
- Eventos alheios continuam com resposta visual neutra; participante e visitante não obtêm a ação.

## 6. Modelo de Dados

### Evolução de `events`

| Coluna | Tipo | Nulo | Default | Descrição |
|---|---|---:|---|---|
| `cancelled_at` | timestamptz | sim | — | Instante terminal preenchido uma vez |
| `cancelled_by_id` | UUID | sim | — | FK opcional para organizador que confirmou |

### Constraints adicionais

| Nome | Tipo | Definição | Propósito |
|---|---|---|---|
| `fk_events_cancelled_by` | FOREIGN KEY | `cancelled_by_id REFERENCES users(id)` | Auditoria de ator |
| `ck_events_cancelled_shape` | CHECK | `(status='cancelled' AND cancelled_at IS NOT NULL AND cancelled_by_id IS NOT NULL) OR (status<>'cancelled' AND cancelled_at IS NULL AND cancelled_by_id IS NULL)` | Estado e auditoria inseparáveis |
| `ck_events_cancelled_occupancy` | CHECK | `status<>'cancelled' OR occupied_seats=0` | Zero vagas persistidas no terminal |
| `ix_events_status_cancelled_at` | btree | `(status,cancelled_at)` | Consultas operacionais/temporais |

### Tabela `event_cancellation_events`

| Coluna | Tipo | Nulo | Default | Descrição |
|---|---|---:|---|---|
| `id` | UUID | não | gerado no domínio | ID do evento durável |
| `event_id` | UUID | não | — | Agregado cancelado |
| `type` | varchar(64) | não | `event.cancelled.v1` | Tipo versionado |
| `aggregate_version` | integer | não | 1 | Versão para ordenação/idempotência |
| `actor_id` | UUID | não | — | Organizador confiável |
| `cancelled_at` | timestamptz | não | — | Mesmo instante do evento |
| `refunded_count` | integer | não | 0 | Confirmados transicionados |
| `cancelled_count` | integer | não | 0 | Pendentes transicionados |
| `created_at` | timestamptz | não | `now()` | Persistência do registro |

| Nome | Tipo | Definição | Propósito |
|---|---|---|---|
| `pk_event_cancellation_events` | PRIMARY KEY | `id` | Identidade |
| `fk_event_cancellation_event` | FOREIGN KEY | `event_id REFERENCES events(id)` | Agregado |
| `fk_event_cancellation_actor` | FOREIGN KEY | `actor_id REFERENCES users(id)` | Auditoria |
| `uq_event_cancellation` | UNIQUE btree | `(event_id)` | Uma única terminalidade |
| `ck_event_cancellation_type` | CHECK | `type='event.cancelled.v1'` | Versão fechada |
| `ck_event_cancellation_counts` | CHECK | `refunded_count>=0 AND cancelled_count>=0` | Contadores válidos |

### Regras sobre `tickets`

F08 não adiciona status desconhecido; consome o CHECK de F04 para `pending`, `confirmed`, `declined`, `cancelled` e `refunded`. Adiciona query/índices somente se a cardinalidade justificar:

| Índice/constraint herdado | Uso |
|---|---|
| `ix_tickets_event_status` | Leitura agrupada por origem e updates do evento |
| `uq_tickets_code` | Código permanece inalterado |
| `ck_tickets_checked_in` | `refunded/cancelled` não podem manter check-in verdadeiro sem regra compatível |

Como um ingresso confirmado pode já ter `checkedIn=true`, o check existente `checked_in=false OR status='confirmed'` de F04 impede sua transição para `refunded`. A migração de F08 deve evoluí-lo explicitamente para:

| Constraint | Definição |
|---|---|
| `ck_tickets_checked_in` | `checked_in=false OR status IN ('confirmed','refunded')` |

Isso preserva o fato histórico de check-in em um ticket estornado sem permitir check-in novo.

### Regras sobre `foundation_jobs`

Não se cria estado novo de job. Jobs relacionados aos tickets transicionados são concluídos por:

- `status='completed'`;
- `completed_at=coalesce(completed_at, cancellation timestamp)`;
- `locked_at=NULL`;
- `lease_expires_at=NULL`;
- `last_error=NULL` no caso de cancelamento (não como erro do gateway);
- `payload` inalterado e sem PII.

Um worker que já estava executando gateway fora da transaction pode responder depois. Ao aplicar:

```sql
UPDATE tickets
SET status = <approved-or-declined>, updated_at = now()
WHERE id = $1 AND status = 'pending';
```

Só `pending` recebe a decisão. Se zero linhas forem afetadas, o worker verifica que o job/ticket está terminal e conclui sem decrementar vaga ou registrar segundo efeito.

### Migração e transação

```sql
ALTER TABLE events ADD COLUMN cancelled_at TIMESTAMPTZ;
ALTER TABLE events ADD COLUMN cancelled_by_id UUID REFERENCES users(id);

CREATE TABLE event_cancellation_events (
  id UUID PRIMARY KEY,
  event_id UUID NOT NULL UNIQUE REFERENCES events(id),
  type VARCHAR(64) NOT NULL DEFAULT 'event.cancelled.v1',
  aggregate_version INTEGER NOT NULL DEFAULT 1,
  actor_id UUID NOT NULL REFERENCES users(id),
  cancelled_at TIMESTAMPTZ NOT NULL,
  refunded_count INTEGER NOT NULL DEFAULT 0,
  cancelled_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

Na transaction, o evento é bloqueado e os updates de ticket usam `RETURNING id, old-status` ou consultas condicionais equivalentes. `occupied_seats` é zerado no mesmo update do evento. O snapshot e as contagens são construídos das linhas realmente afetadas; contagens não vêm do payload do cliente. O isolamento padrão `READ COMMITTED` é suficiente porque o lock da linha serializa reserva/cancelamento e os updates condicionais impedem efeito duplo.

## 7. Estratégia de Testes

### Seams públicos

1. **Service:** `CancelEventUseCase`, retorno/erro e efeito no estado fornecido; sem testar classe privada.
2. **HTTP/BFF:** Fastify `inject()` e Route Handler real, cookie/origem, corpo e ausência de vazamento.
3. **PostgreSQL:** migrations e concorrência real; observa atomia, locks, contagens e rollback.
4. **Worker:** jobs persistidos de F04; injeta/espera resposta tardia, depois observa ticket/vaga/job.
5. **Event:** registro durável e replay idempotente sem publicação antecipada.
6. **UI/E2E:** Playwright real para confirmação, reload, catálogo, panel e ausência de controles.

### Unitários e domínio

| Arquivo | Funções/casos | Assertivas |
|---|---|---|
| `event.entity.spec.ts` | `cancels published once`; `rejects draft cancellation`; `keeps cancelled terminal`; `blocks edit and publish after cancel` | Estado, timestamp, erro, sem mutação parcial |
| `cancel-event.usecase.spec.ts` | `cancels own published event`; `masks foreign event`; `reuses prior snapshot`; `forbids participant`; `requires confirmed true` | Ator/propriedade, idempotência, DTO |
| `ticket-status.spec.ts` | `preserves terminal cancelled/refunded`; `allows checkedIn history only on confirmed/refunded` | Terminalidade e histórico |
| `process-payment-job.usecase.spec.ts` | `ignores approval after cancelled`; `ignores decline after refunded`; `completes duplicate without vacancy change` | Update condicional, no-op e conclusão |

### Integração PostgreSQL/Fastify

| Arquivo | Funções/cenários | Assertivas |
|---|---|---|
| `tests/integration/event-cancellation.spec.ts` | `commits event tickets jobs and durable event together`; `rolls back all tables on injected precommit failure`; `cancels only eligible statuses`; `zeroes occupancy` | Uma snapshot antes/depois, sem intermediário |
| `tests/integration/event-cancellation-race.spec.ts` | `serialization wins cancellation or purchase exactly once`; `two cancellations are idempotent`; `check-in racing cancellation never creates check-in on terminal invalid state` | Estados finais e ausência de oversell/duplo efeito |
| `tests/integration/payment-worker-cancellation.spec.ts` | `late approval keeps cancelled`; `late decline keeps cancelled/refunded`; `late worker does not free seats twice`; `job becomes completed` | `pending` como única origem e counter estável |
| `tests/integration/event-cancellation-http.spec.ts` | `owner success`; `draft conflict`; `foreign neutral`; `participant forbidden`; `visitor unauthenticated`; `invalid confirmation`; `invalid origin` | Status/corpo exato e zero vazamento |
| `tests/integration/event-cancellation-queries.spec.ts` | `removed from web and preparation partner probe`; `reservation returns event_not_available`; `edit/publish rejected`; `snapshot has zero revenue/availability`; `historical prices unchanged` | Consultas e probes F08 após o mesmo commit, sem F06/F07 |
| `tests/integration/event-cancellation-event.spec.ts` | `one durable event at commit`; `repeat/replay has one row`; `rollback has no row` | Append-only e unificidade |

### UI e E2E

| Arquivo | Jornadas/casos | Assertivas |
|---|---|---|
| `tests/e2e/event-cancellation.e2e.spec.ts` | proprietário abre diálogo, confirma, recarrega URL, tenta comprar/editar/publicar/check-in | Texto, navegação, controles removidos, estado persistido |
| `tests/e2e/event-cancellation-late-gateway.e2e.spec.ts` | compra final `0003/0004`, cancela antes da resposta e espera 30–40 s | pending fica cancelled; resposta não reabre; job concluído |
| `tests/e2e/event-cancellation-ownership.e2e.spec.ts` | A visita evento de B; participante/visitante acessam URL | Resposta neutra, sem dados/ação |

### Concorrência, tempo e idempotência

- Medir de `when` do POST `cancel` até a leitura confirmada do estado final; o limite inclusivo é 10 segundos.
- Executar cancelamento simultâneo a 30 reservas do boundary F04 em evento com vagas; em todos os interleavings, cada resposta deve corresponder a um único estado: reserva commitada antes do lock e portanto cancelada, ou `event_not_available` depois do commit.
- Executar duas confirmações simultâneas; exatamente uma transitiona e ambas recebem snapshot coerente, mas apenas um evento durável existe.
- Pausar gateway controladamente em job final `0003/0004`, cancelar e liberar a resposta; status terminal nunca muda.
- Simular falha imediatamente antes do commit e consultar todas as tabelas: evento publicado, tickets originais, jobs originais e ausência de evento durável.

### TDD, qualidade e runtime

Cada slice começa por teste público red e termina com o mínimo green no mesmo commit. Fronteira de banco exige PostgreSQL real; fronteira HTTP exige Fastify/BFF; UI exige Playwright. Depois de green: `code-simplifier`, gates oficiais descobertos após F01, `git diff --check`, exercício de runtime, progresso e commit com hooks. O `evaluator` final roda em contexto novo; correções retornam por commits revisados, sem amend.

### Tratamento de erros e observabilidade

- Falha antes do commit devolve `500 internal_error`; a operação pode ser repetida.
- Não há log do corpo com informações financeiras; logs contêm IDs opacos, contagens e duração.
- Evento alheio não é carregado para resposta; a query de propriedade reduz o dado já na borda.
- Job cancelado não usa `last_error`; cancelamento não é falha de gateway.
- O timeout de 10 segundos é observado no teste; não é transformado em job posterior invisível.
