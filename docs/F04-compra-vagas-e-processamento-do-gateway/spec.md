# Especificação Técnica: Compra, vagas e processamento do gateway

## 1. Visão Geral Técnica

### O que

F04 entrega uma operação única de reserva de ingresso para os canais web e de parceiro, a persistência atômica da reserva e de seu job, e o processamento assíncrono do gateway. Cada tentativa válida cria um único ingresso `pending`, copia o preço corrente, ocupa uma vaga antes do `202` e nunca aguarda a resposta do gateway. A aprovação ou recusa posterior é aplicada por transição condicional e idempotente; recusar libera exatamente uma vaga.

A compra web parte do participante autenticado por F02 e vincula o ingresso ao seu `participantId`. A compra de parceiro recebe `buyerEmail` como contato, mas não procura, cria nem vincula uma conta; esse contexto usa o mesmo caso de uso com uma união discriminada de canal. O número completo do cartão existe somente durante a validação e o derivamento do final de quatro dígitos; ele não é persistido, retornado, incluído em jobs ou enviado a logs.

### Por quê

Overselling acontece quando consulta de disponibilidade e criação do ingresso não constituem uma única decisão serializável. F04 fixa esse ponto de convergência: transação PostgreSQL curta, lock da linha do evento, contagem de ingressos `pending` e `confirmed`, inserção de ingresso e job e incremento coerente de `occupied_seats`. O gateway é chamado fora da transação para não reter o lock durante atrasos de 2–40 segundos.

Ingressos e jobs são uma fronteira compartilhada por F05, F06, F07 e F08. F04 deve publicar tipos e contratos estáveis de reserva, estado e transição sem implementar as experiências ou operações dessas features. A persistência histórica do preço evita que alterações futuras do evento reescrevam receita passada.

### Escopo

**Incluído:**

- Domínio rico `Ticket`, ID, código único, status, canal, contato de comprador e preço pago.
- Operação `ReserveTicketUseCase` única para compra web e futuro endpoint de parceiro.
- Vínculo `participantId` exclusivamente no canal web; `buyerEmail` do parceiro nunca resolve identidade.
- Validação de cartão com exatamente 16 dígitos antes de qualquer persistência.
- Entrega transitória somente dos quatro últimos dígitos ao job/gateway; ausência total do número completo em banco, resposta, relatório e logs.
- Reserva transacional com lock de evento, contagem de `pending + confirmed`, checks, criação do ingresso e job e atualização de `occupied_seats`.
- Resposta imediata `202` com ingresso `pending`, sem aguardar gateway.
- Conflito sem vaga, `409 {"error":"sold_out"}`, e mensagem web exata **Ingressos esgotados**.
- Gateway simulado de F01 nos cinco comportamentos por final, com atrasos padrão 2–5 e 30–40 segundos e overrides somente de teste.
- Jobs persistidos, claim concorrente seguro, recuperação após reinício e trabalho paralelo.
- Transições condicionais de `pending` para `confirmed` ou `declined`; recusa libera a vaga atomicamente.
- Reexecução idempotente de aprovação, recusa, job concluído e resposta tardia.
- Endpoint web e BFF; probe HTTP fechado por configuração para exercitar o contexto de parceiro antes de F06.
- Preparation Pattern para F05–F08: consultas/portas, fábrica/seed/flags, sem implementar listagem de participante, API de parceiro, check-in, painel, cancelamento ou estorno.
- Migração, índices e constraints de ingressos e evolução de `foundation_jobs`.

**Fora do escopo:**

- Página “Meus ingressos”, filtros de posse e atualização visual completos de F05.
- Autenticação `X-Api-Key`, listagem de eventos ou as três rotas públicas de F06.
- Check-in, contadores e painel de F07.
- Cancelamento do evento, estorno em lote ou transições `cancelled`/`refunded` de F08.
- Compartilhamento do cartão, tokenização real, cobrança externa, reembolso externo, recorrência, parcelamento e mais de um ingresso por compra.
- Notificações push, WebSocket, polling automático e fuso especial além de ISO 8601.

### Complexidade e rastreabilidade

F04 é **complexa**: possui dois canais sobre um boundary comum, concorrência de banco, worker assíncrono paralelo, integração de gateway, segurança de PII e browser. Pertence à Wave 4, com dependência autorizada F01 + F02 + F03.

`Consumes` fixa infraestrutura/job/gateway, principal confiável e termos públicos do evento. `Provides` fixa ingresso, reserva/liberação e transição. `Capabilities`, `Experience` e `Error Handling` determinam os fluxos, contratos e falhas. R05–R09 do `DESAFIO.md` e os ACs próprios da seção 9 do PRD são a base comportamental. As integrações F02 → F04 e F03 → F04 são cobertas neste triple; F01 → F04 permanece no contrato proprietário de F01, e integrações cujo comportamento pertence a F05–F08 permanecem no contrato da feature proprietária.

## 2. Impacto de Arquitetura

### Diagrama de contexto

```mermaid
flowchart LR
    P["Participante autenticado"] --> W["apps/web"]
    W --> BFF["BFF same-origin"]
    BFF --> WH["Compra web Fastify"]
    FUT["F06 - parceiro futuro"] -.-> RS["ReserveTicketUseCase"]
    PROBE["Probe F04 somente em teste"] --> PH["Handler de reserva interna"]
    PH --> RS
    WH --> RS
    RS --> S["Sessão F02"]
    RS --> T["Termos F03"]
    RS --> U["Transação PostgreSQL"]
    U --> E[("Linha do evento bloqueada")]
    U --> C[("Ticket pending")]
    U --> J[("Job persistido")]
    WKR["Worker no processo"] --> J
    WKR --> GW["Gateway simulado F01"]
    WKR --> X["Transição condicional"]
    X --> C
    X --> E
    UI["Vitrine F03"] --> W
```

### Fronteiras e fluxo

Handlers validam shapes e identidade: o handler web usa somente o principal resolvido por F02; o handler de parceiro futuro e o probe de F04 recebem `buyerEmail`, sem mapear e-mail para usuário. Ambos convertem o envelope no DTO discriminado e chamam `ReserveTicketUseCase`.

O caso de uso valida o modelo de entrada já estruturado e delega a reserva à porta transacional. A implementação PostgreSQL:

1. inicia transação;
2. lê a linha de `events` por `id` com `SELECT ... FOR UPDATE`;
3. rejeita estado não publicado/cancelado;
4. conta tickets `pending` e `confirmed`;
5. rejeita `ocupados >= capacidade` com `SoldOutError`;
6. insere exatamente um ticket `pending` com preço da leitura bloqueada;
7. incrementa `events.occupied_seats` mantendo `occupied + 1 <= capacity`;
8. insere o job de gateway referenciando o ticket e carregando somente `cardSuffix`;
9. commita tudo antes de retornar o DTO `202`.

O gateway nunca roda dentro dessa transação. O worker reivindica jobs independentemente por `FOR UPDATE SKIP LOCKED` ou atualização condicional equivalente. Após a resposta do adapter:

- aprovação executa `UPDATE tickets SET status='confirmed' WHERE id=? AND status='pending'`;
- recusa executa, na mesma transação, `UPDATE tickets ... declined WHERE pending`; se afetou uma linha, decrementa `occupied_seats` sob lock do evento;
- resultado recebido depois de `cancelled`/`refunded` afeta zero linhas e apenas conclui o job;
- erro inesperado não altera ticket ou vaga e devolve o job a estado recuperável.

O claim e a chamada externa podem coexistir em paralelo até o limite planejado; a transação que aplica o resultado fica curta e sempre adquire lock do ingresso/evento em ordem consistente para evitar deadlock.

### Componentes afetados

| Área | Componente | Impacto |
|---|---|---|
| Domínio | Ticket, status/canal/código, erros e portas | Invariantes e contrato externo de reserva |
| Aplicação | Reserva e processamento | Mesmo fluxo para web/parceiro; transições e idempotência |
| Persistência | `tickets` + evolução de `foundation_jobs` | Reserva/job atômicos, claim e histórico |
| Gateway | adapter de F01 | Decisão pelos quatro finais sem PII |
| HTTP/BFF | Fastify, Route Handler e validação | Compra web e probe fechado |
| Web | botão/formulário da vitrine | `pending`, conflito e cartão |
| Integração | DTOs e portas consumidos futuramente | Preparo de F05–F08 sem implementar seus fluxos |
| Verificação | Vitest, Prisma/PostgreSQL, Playwright | Concorrência, timing, transição, browser e PII |

## 3. Decisões Técnicas e Assumptions

| Decisão | Abordagem escolhida | Alternativa considerada | Trade-off aceito |
|---|---|---|---|
| Operação compartilhada | Um `ReserveTicketUseCase` com input discriminado `web \| partner` | Dois fluxos por canal | Garante regra única; handlers adaptam apenas identidade |
| Identidade | `participantId` obrigatório somente no contexto `web` | Resolver usuário pelo e-mail | Impede que parceiro obtenha identidade de conta por e-mail |
| Cartão | Validar 16 dígitos e extrair os 4 finais em memória | Persistir mascarado ou token real | Sem token externo; dado sensível existe pelo mínimo necessário |
| Reserva | Lock da linha do evento, contagem, insert e incremento na mesma transação | Constraint numérica isolada ou contador sem contagem | Garante R05/R07 e mantém tabela/contador reconciliáveis |
| Disponibilidade | `pending + confirmed` contam; `declined/cancelled/refunded` não contam | Somar todos os tickets | Corresponde exatamente a R05 |
| Concorrência | Uma serialização por evento, operações diferentes de eventos independentes | Lock global ou isolamento serializable | Contenção limitada ao evento disputado |
| Job | Evoluir `foundation_jobs` com `ticket_id` único e `kind=process_payment` | Nova fila/tabela exclusiva | Reutiliza fundação persistida sem Redis |
| Gateway | Chamada fora da transação; atraso no adapter | Manter transação durante 2–40 s | Evita contenção longa |
| Claim | `FOR UPDATE SKIP LOCKED`/update condicional, lock timeout curto e polling | Entrega in-memory ou banco bloqueado por delay | Recuperação/reinício e paralelismo |
| Transição | Update `WHERE status='pending'` seguido de efeito de vaga no mesmo transaction | Carregar e salvar sem condição | Idempotência mesmo com duplicata ou atraso |
| Recusa | Transição e `occupied_seats - 1` atômicos; nunca abaixo de zero | Liberar por worker separado | Sem janela inconsistente |
| Preço | `price_cents` copiado da linha bloqueada para o ticket | Consultar evento ao confirmar | Preserva histórico sob edições |
| Código | UUID aleatório de ticket + código aleatório de alta entropia, UNIQUE | Código sequencial | Opaco e difícil de colidir |
| Probe de parceiro | Rota F04 com flag somente de teste/desenvolvimento e contexto não autenticado real | Expor rota de parceiro antes de F06 | Exercita shared use case e concorrência sem antecipar `X-Api-Key` |
| UI | Vitrine publica formulário de um ingresso; cliente nunca recebe principal ou cartão de volta | Compra em página dedicada | Jornada F04 mínima, F05 prepara listagem |
| PII em observabilidade | Logs contêm IDs e estado, nunca body de compra/cartão/suffix, e redator bloqueia campos sensíveis | Log de request body mascarado parcialmente | Menor superfície de vazamento |
| Preparation Pattern | F04 entrega query/DTO de ticket, seam de reserva e fixture/override para F05–F08 | Depender de implementação futura | Contrato exercitável com o closure F01–F04 |
| Qualidade | Omite `## Quality gates` no contrato por ausência de manifest existente | Inventar comandos | Plano exige descobrir e executar os gates oficiais quando F01 estiver implementado |

### Assumptions

1. Wave 4 está em modo de planejamento. F01, F02 e F03 não estão implementadas; seus triples aprovados são contratos planejados obrigatórios e são consumidos sem afirmar existência atual de código.
2. O dependency closure de F04 é F04 + F01 + F02 + F03. F05–F08 são downstream e não podem ser prerequisites reais.
3. F01 entregará os paths e contratos planejados de worker, `foundation_jobs`, gateway simulado, Prisma, PostgreSQL, `.env.test`, `tests/fixtures/` e `tests/mocks/`. F02 entregará principal e sessões; F03 entregará `PurchaseEventTerms` e os campos `capacity`, `occupied_seats`, `price_cents` e estado.
4. A execução do adapter usa somente o final de quatro dígitos. O teste constrói cartões determinísticos, mas persistência, query, resposta, exceção, métrica e log nunca recebem o número completo.
5. O modo padrão preserva os atrasos exatos do desafio. Testes podem reduzir as faixas por configuração interna sem mudar essa classificação; testes de timing do contrato exercem as faixas padrão.
6. `occupied_seats` é a projeção mantida junto aos tickets. A transação compara a contagem real bloqueada com o contador; divergência detectada é erro interno e rollback, nunca venda.
7. `cardNumber` é string para preservar zeros iniciais e precisa corresponder a `^\d{16}$`; espaços e separadores não são normalizados.
8. `buyerEmail` do parceiro é validado e persistido em minúsculas como contato, sem FK para `users`; o handler de parceiro é responsabilidade de F06, enquanto o caso de uso/probe F04 já permite esse contexto.
9. O endpoint web devolve o ingresso mínimo e retorna `202` depois do commit; um `202` prova reserva e job duráveis. Falha antes do commit não devolve ID, código ou versão parcial.
10. A página “Meus ingressos” não pertence a F04. A resposta da compra e um seam de consulta F04 entregue como preparação permitem F05 produzir essa página sem depender de um endpoint de F05 durante avaliação de F04.
11. O probe HTTP `/api/f04/reservations` é habilitado somente quando `F04_RESERVATION_PROBE_ENABLED=true`; usa o contexto `partner` sem `X-Api-Key` e não é registrado em produção.
12. F08 poderá cancelar ingressos depois de F04, mas o worker já possui update condicional que não altera `cancelled`/`refunded`; o contrato materializa esses estados por factory/seed F04-scoped e não chama F08.
13. A seed/fábrica de F04 materializa eventos e tickets dos cenários de concorrência/timing sem depender das UIs de F05–F08. Estado persistente usa `apps/backend/prisma/seed.ts` e `apps/backend/tests/factories/`; fixtures estáticas usam `tests/fixtures/f04/`; mocks usam `tests/mocks/`; configuração usa `.env.test`.
14. Sem manifests existentes, o `## Quality gates` é omitido. O plano usa `npm run gates` e os comandos oficiais produzidos por F01 sem duplicar gate documental no contrato.
15. Contrato em `Service`, `HTTP API`, `Worker`, `UI` e `E2E`: há consumidor externo F06, boundary HTTP web/probe, processamento assíncrono, formulário de vitrine e jornada cross-stack.
16. O scope de F04 inclui as integrações em que F04 é consumidor de F02/F03 e proprietário do comportamento observável; F01 → F04 já pertence ao contrato de F01. Consumo de F04 por F05–F08 usa somente Preparation Pattern, e o item final permanece no contrato da feature consumidora.
17. A preparação downstream é explícita: F05 consome o resumo de ticket e vínculo de participante; F06 chama o input/serviço `partner` sem identidade implícita; F07 consome código, `checkedIn`, estado e preço; F08 pode transicionar estados terminais e o worker já ignora decisões tardias. F04 não entrega as páginas, rotas, painéis ou ações dessas features.

## 4. Visão de Componentes

### Banco, seed e configuração

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/backend/prisma/schema.prisma` | Modificado | Schema de compra | Adicionar `Ticket` e evoluir o job persistido com vínculo único ao ticket |
| `apps/backend/prisma/migrations/<timestamp>_tickets_and_payment_jobs/migration.sql` | Novo | Migração PostgreSQL | Criar tickets, FKs, CHECKs, índices e constraints/idempotência dos jobs |
| `apps/backend/prisma/seed.ts` | Modificado | Estado F04 | Preservar seed anterior; disponibilizar eventos/tickets determinísticos opt-in de teste sem cartões |
| `apps/backend/tests/factories/ticket.factory.ts` | Novo | Factory de tickets | Criar estados, canais e preços históricos sem persistir cartão |
| `apps/backend/tests/factories/payment-job.factory.ts` | Novo | Factory de jobs | Criar jobs recuperáveis com apenas sufixo e `ticketId` |
| `apps/backend/src/config/env.ts` | Modificado | Configuração | Probe, paralelismo, polling e atrasos apenas de teste |
| `.env.test` | Modificado | Configuração de teste | Bases, sessão, probe e atrasos/gateway determinísticos |
| `tests/fixtures/f04/gateway-cases.json` | Novo | Casos estáticos | Cinco finais, decisão e faixa temporal sem cartões persistidos |
| `tests/mocks/payment-gateway.mock.ts` | Novo/Modificado | Mock externo | Simular erro/timing determinístico em unitários, nunca em produção |

### Domínio de compra

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/backend/src/domain/ticket/ticket-id.vo.ts` | Novo | ID tipado | Gerar e restaurar UUID |
| `apps/backend/src/domain/ticket/ticket-code.vo.ts` | Novo | Código de entrada | Código aleatório/validado e comparação |
| `apps/backend/src/domain/ticket/ticket-status.vo.ts` | Novo | Estado | `pending`, `confirmed`, `declined`, `cancelled`, `refunded` |
| `apps/backend/src/domain/ticket/sale-channel.vo.ts` | Novo | Canal discriminado | `web`/`partner` sem coerção de identidade |
| `apps/backend/src/domain/ticket/buyer-email.vo.ts` | Novo | Contato | Normalizar/validar e-mail sem resolver usuário |
| `apps/backend/src/domain/ticket/ticket.entity.ts` | Novo | Aggregate root | Criar pendente e expressar preço, estado, vínculo e `checkedIn=false` |
| `apps/backend/src/domain/ticket/ticket.repository.ts` | Novo | Escrita | Reserva atômica e transições condicionais |
| `apps/backend/src/domain/ticket/ticket.queries.ts` | Novo | Leitura | Ticket mínimo para resposta, probe e consumidores futuros |
| `apps/backend/src/domain/ticket/payment-job.repository.ts` | Novo | Porta de jobs | Claim, retry, complete e recuperação |
| `apps/backend/src/domain/ticket/payment-gateway.gateway.ts` | Novo | Gateway | Aceitar somente final permitido e devolver decisão |
| `apps/backend/src/domain/ticket/errors.ts` | Novo | Erros públicos | Cartão, e-mail, evento indisponível, esgotado e conflito |
| `apps/backend/src/domain/ticket/reserve-ticket.input.ts` | Novo | União discriminada | Contratos `web` e `partner` sem identidade implícita |

### Casos de uso e DTOs

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/backend/src/usecase/ticket/reserve-ticket.usecase.ts` | Novo | Reserva comum | Orquestrar principal/contato, termos e transação |
| `apps/backend/src/usecase/ticket/reserve-ticket.dto.ts` | Novo | Contrato comum | Input discriminado e saída `202` sanitizada |
| `apps/backend/src/usecase/ticket/process-payment-job.usecase.ts` | Modificado/Novo | Job de F04 | Chamar gateway e aplicar resultado condicional |
| `apps/backend/src/usecase/ticket/get-ticket-summary.usecase.ts` | Novo | Preparação de consumidores | DTO mínimo por ID e boundary de posse futura |
| `apps/backend/src/usecase/ticket/get-ticket-summary.dto.ts` | Novo | DTO estável | `ticketId`, `code`, `eventId`, `status`, `checkedIn`, `priceCents` e `createdAt` |
| `apps/backend/src/usecase/ticket/apply-gateway-decision.usecase.ts` | Novo | Transição idempotente | Confirmar/recusar/rejeitar duplicata sem segundo efeito |

### Infraestrutura e worker

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/backend/src/infra/repository/ticket/ticket.mapper.ts` | Novo | Mapper | Converter ticket persistido sem cartão |
| `apps/backend/src/infra/repository/ticket/ticket.prisma-repository.ts` | Novo | Reserva/transição | Lock, contagem, insert, job e liberação atômicos |
| `apps/backend/src/infra/repository/ticket/payment-job.prisma-repository.ts` | Novo | Claim persistente | `SKIP LOCKED`, backoff, recover e complete idempotente |
| `apps/backend/src/infra/queries/ticket/ticket.prisma-queries.ts` | Novo | Leitura | Resumo de ticket sem entidade |
| `apps/backend/src/infra/gateway/simulated-payment.gateway.ts` | Modificado | Adapter F01 | Receber somente sufixo e preservar tempo padrão |
| `apps/backend/src/infra/worker/payment-job.worker.ts` | Modificado | Worker paralelo | Claims independentes, limite, shutdown, erro recuperável |
| `apps/backend/src/main.ts` | Modificado | Composição | Instanciar repositórios, use cases, worker e handlers |

### Fastify, BFF e web

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/backend/src/infra/http/ticket/reserve-web-ticket.handler.ts` | Novo | Compra web | Validar cartão, exigir participante e responder `202` |
| `apps/backend/src/infra/http/ticket/reserve-ticket-probe.handler.ts` | Novo | Probe de parceiro | Registrar somente com flag e exercitar contexto `partner` |
| `apps/backend/src/infra/http/ticket/get-ticket-summary.handler.ts` | Novo | Preparação | Entregar DTO mínimo por ID sob boundary fechado |
| `apps/backend/src/infra/http/ticket/ticket.routes.ts` | Novo | Rotas | Registrar compra web e probes condicionais |
| `apps/backend/src/infra/http/error-handler.ts` | Modificado | Erros HTTP | 422 cartão, 404 evento, 409 sold_out, 503 recuperação |
| `apps/backend/src/infra/http/index.ts` | Modificado | Registro | Adicionar rotas F04 |
| `apps/web/app/api/[...path]/route.ts` | Modificado | BFF | Encaminhar compra same-origin com cookie e sem URL interna |
| `apps/web/lib/ticket-api.ts` | Novo | Cliente server-side | Tipos sanitizados e chamada de compra |
| `apps/web/components/purchase-ticket-form.tsx` | Novo | Formulário | Cartão e envio; estado pendente/erro sem PII |
| `apps/web/components/event-card.tsx` | Modificado | Compra | Exibir preço, vagas e CTA/sem vaga |
| `apps/web/app/page.tsx` | Modificado | Vitrine | Integrar formulário mínimo por participante |

### Testes e artefatos

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/backend/src/domain/ticket/ticket.entity.spec.ts` | Novo | Domínio | Estados, canal, checkedIn e preço histórico |
| `apps/backend/src/usecase/ticket/reserve-ticket.usecase.spec.ts` | Novo | Caso de uso | Contextos, validação, saída sanitizada e operação única |
| `apps/backend/src/usecase/ticket/process-payment-job.usecase.spec.ts` | Novo | Aplicação | Decisão, erro recuperável e idempotência |
| `tests/integration/ticket-reservation.spec.ts` | Novo | PostgreSQL/HTTP | Lock, contagem, job, cartão e sold out |
| `tests/integration/ticket-concurrency.spec.ts` | Novo | Concorrência real | Duas rodadas de 30 pedidos e distribuição 5/25 |
| `tests/integration/payment-worker.spec.ts` | Novo | Worker/DB/gateway | Paralelismo, timing, retry e restart |
| `tests/integration/ticket-transition.spec.ts` | Novo | Estado | Condicional, liberação e atraso tardio |
| `tests/integration/ticket-bff.spec.ts` | Novo | BFF/sessão | Same-origin, cookie, sanitização e resposta |
| `tests/integration/ticket-pii.spec.ts` | Novo | Segurança | Busca em DB/respostas/relatórios/logs sem cartão completo |
| `tests/e2e/ticket-purchase.e2e.spec.ts` | Novo | Playwright | Compra pendente, sold out e reload |
| `tests/e2e/ticket-gateway.e2e.spec.ts` | Novo | Browser/API | Confirmar/recusar e tempos observáveis |
| `docs/F04-compra-vagas-e-processamento-do-gateway/implementation-progress.md` | Novo | Progresso auditável | Slices, gates, itens, revisões, commits e desvios |

## 5. Contratos de API, UI e Serviço

### Convenções

- JSON usa `application/json`; erros estáveis têm `{"error":"codigo"}`.
- IDs são UUID; `cardNumber` é string de 16 dígitos ASCII e não aparece em respostas.
- O BFF recebe e repassa `Cookie` no servidor; o browser nunca chama Fastify diretamente.
- A rota web exige participante autenticado, `Origin` permitido e usa o ID do principal, ignorando qualquer identidade do body.
- O probe de parceiro só existe com `F04_RESERVATION_PROBE_ENABLED=true`; não usa `X-Api-Key` e não é documentação de F06.
- `202` é devolvido somente após commit do ticket e do job.
- Campos externos de ticket são serializáveis; entidade nunca é retornada.

### Serviço `ReserveTicketUseCase`

Entrada discriminada:

| Campo | Tipo | Contexto | Descrição |
|---|---|---|---|
| `channel` | `"web" \| "partner"` | Ambos | Seleciona identidade permitida |
| `eventId` | UUID | Ambos | Evento publicável |
| `cardNumber` | string | Ambos | Exatamente 16 dígitos; somente em memória |
| `actorId` | UUID | Somente `web` | Participante confiável de F02 |
| `buyerEmail` | string | Somente `partner` | Contato validado, sem lookup em `users` |

Saída:

```json
{
  "ticketId": "51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70",
  "code": "K8P4N2Q7RT",
  "eventId": "3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1",
  "status": "pending",
  "checkedIn": false,
  "priceCents": 10000,
  "createdAt": "2027-01-10T18:00:00.000Z"
}
```

Erros de domínio: `invalid_card`, `invalid_buyer_email`, `event_not_available`, `sold_out` e `reservation_conflict` sanitizado como erro interno recuperável.

### `POST /api/events/:eventId/purchases`

- **Autenticação:** cookie de sessão F02; papel `participant`.
- **Origem:** permitida pelo BFF.

**Request:**

| Campo | Tipo | Obrigatório | Validação |
|---|---|---:|---|
| `cardNumber` | string | sim | exatamente 16 dígitos |

```json
{
  "cardNumber": "4000000000000001"
}
```

**Sucesso `202`:**

```json
{
  "ticketId": "51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70",
  "code": "K8P4N2Q7RT",
  "eventId": "3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1",
  "status": "pending",
  "checkedIn": false,
  "priceCents": 10000,
  "createdAt": "2027-01-10T18:00:00.000Z"
}
```

**Erros:**

| Código | HTTP | Condição |
|---|---:|---|
| `invalid_request` | 422 | shape inválido ou cartão sem 16 dígitos |
| `event_not_available` | 404 | evento inexistente, draft ou cancelled |
| `sold_out` | 409 | nenhuma vaga na decisão bloqueada |
| `unauthenticated` | 401 | sessão ausente/inválida |
| `forbidden` | 403 | papel diferente de participante |

### `POST /api/f04/reservations` — probe

Rota de teste/desenvolvimento, inexistente em produção:

```json
{
  "eventId": "3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1",
  "buyerEmail": "carga@example.com",
  "cardNumber": "4000000000000001"
}
```

Resposta e transação são idênticas à operação comum; validação inválida vem primeiro, depois evento, depois vaga. `buyerEmail` gera somente contato no ticket. Sucesso é `202`; sem vaga é `409 {"error":"sold_out"}`.

### `GET /api/f04/tickets/:ticketId` — probe de observação

Probe fechado por flag. Devolve o DTO mínimo sem `buyerEmail`, `participantId`, `cardSuffix`, `jobId` ou PII adicional:

```json
{
  "ticketId": "51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70",
  "code": "K8P4N2Q7RT",
  "eventId": "3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1",
  "status": "pending",
  "checkedIn": false,
  "priceCents": 10000,
  "createdAt": "2027-01-10T18:00:00.000Z"
}
```

### Worker e gateway

Entrada técnica transitória:

```json
{
  "jobId": "72f2fb4a-3dd1-4ca1-ae66-83c0e7d2d4f4",
  "ticketId": "51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70",
  "cardSuffix": "0001"
}
```

| Final | Decisão | Tempo padrão |
|---|---|---|
| `0001` | aprovado | 2–5 s |
| `0002` | recusado | 2–5 s |
| `0003` | aprovado | 30–40 s |
| `0004` | recusado | 30–40 s |
| outro | recusado | 2–5 s |

Toda resposta positiva só confirma `pending`; toda recusa só recusa `pending` e libera vaga. Estado terminal, job já completo ou repetição não produz segundo efeito.

### UI da vitrine

- Evento com vaga e sessão participante exibe formulário/cartão e ação única de compra.
- Enquanto enviado, a ação fica desabilitada; sucesso mostra o ingresso mínimo com status `pending`/label **pendente**.
- Sem vaga, a UI exibe **Ingressos esgotados** e não envia compra válida para endpoint.
- Shape/cartão inválido preserva somente campos não sensíveis; cartão é limpo após tentativa e não aparece em DOM de confirmação, URL ou relatório.
- Visitante continua sendo direcionado ao login conforme F02, sem expor erro de evento.

## 6. Modelo de Dados

### Tabela `tickets`

| Coluna | Tipo | Nulo | Default | Descrição |
|---|---|---:|---|---|
| `id` | UUID | Não | UUID gerado | ID opaco do ingresso |
| `event_id` | UUID | Não | — | FK para `events.id` |
| `participant_id` | UUID | Sim | — | FK para `users.id`, somente canal web |
| `channel` | `varchar(16)` | Não | — | `web` ou `partner` |
| `buyer_email` | `varchar(320)` | Não | — | Contato normalizado, sem identidade implícita |
| `price_cents` | `integer` | Não | — | Preço histórico no instante da reserva |
| `code` | `varchar(32)` | Não | — | Código aleatório único de check-in |
| `status` | `varchar(16)` | Não | `pending` | `pending/confirmed/declined/cancelled/refunded` |
| `checked_in` | `boolean` | Não | `false` | Uso futuro por F07 |
| `checked_in_at` | `timestamptz` | Sim | — | Uso futuro por F07 |
| `created_at` | `timestamptz` | Não | `now()` | Reserva |
| `updated_at` | `timestamptz` | Não | `now()` | Última mudança |

**Índices e constraints:**

| Nome | Tipo | Definição | Propósito |
|---|---|---|---|
| `pk_tickets` | PRIMARY KEY | `id` | Identidade |
| `fk_tickets_event` | FOREIGN KEY | `event_id REFERENCES events(id)` | Evento da compra |
| `fk_tickets_participant` | FOREIGN KEY | `participant_id REFERENCES users(id)` | Vínculo web opcional |
| `uq_tickets_code` | UNIQUE btree | `code` | Código único |
| `ix_tickets_event_status` | btree | `(event_id, status)` | Contagem de ocupação e consultas futuras |
| `ix_tickets_participant_created` | btree | `(participant_id, created_at DESC) WHERE participant_id IS NOT NULL` | Preparação de F05 |
| `ix_tickets_pending` | btree parcial | `(event_id, created_at) WHERE status='pending'` | Worker/ocupação e preparação de F08 |
| `ck_tickets_channel_identity` | CHECK | `(channel='web' AND participant_id IS NOT NULL) OR (channel='partner' AND participant_id IS NULL)` | Identidade exclusiva da web |
| `ck_tickets_status` | CHECK | `status IN (...)` | Estados R08/R11 |
| `ck_tickets_price` | CHECK | `price_cents > 0` | Histórico válido |
| `ck_tickets_checked_in` | CHECK | `checked_in = false OR status='confirmed'` | Não permite uso inválido antes de F07 |

### Evolução de `foundation_jobs`

| Coluna nova | Tipo | Nulo | Default | Descrição |
|---|---|---:|---|---|
| `ticket_id` | UUID | Sim | — | Único para `kind=process_payment` |
| `lease_expires_at` | `timestamptz` | Sim | — | Claim recuperável/stale |
| `gateway_completed_at` | `timestamptz` | Sim | — | Evidência de resposta processada |

Os campos F01 permanecem: `id`, `kind`, `payload`, `status`, `attempts`, `available_at`, `locked_at`, `completed_at`, `last_error`, `created_at`.

**Índices e constraints adicionais:**

| Nome | Tipo | Definição | Propósito |
|---|---|---|---|
| `fk_foundation_jobs_ticket` | FOREIGN KEY | `ticket_id REFERENCES tickets(id)` | Vida transacional do job |
| `uq_jobs_ticket_payment` | UNIQUE parcial | `ticket_id WHERE kind='process_payment'` | Exatamente um job por reserva |
| `ix_jobs_payment_claim` | btree | `(kind,status,available_at,created_at)` | Claim paralelo |
| `ix_jobs_stale_claim` | btree parcial | `(lease_expires_at) WHERE status='processing'` | Recuperação após crash |
| `ck_jobs_payment_ticket` | CHECK | `(kind='process_payment' AND ticket_id IS NOT NULL) OR kind<>'process_payment'` | Vínculo obrigatório |

`payload` de job de pagamento contém somente `{"cardSuffix":"0001"}`. O migration não adiciona coluna para cartão completo nem aceita dado desconhecido em payload por caminho de produto.

### Condições transacionais

Na reserva, após `FOR UPDATE`:

```sql
SELECT count(*)::int AS occupied
FROM tickets
WHERE event_id = $1
  AND status IN ('pending', 'confirmed');
```

O contador `occupiedSeats` da linha deve ser igual à contagem antes da reserva; divergência causa rollback. Em seguida:

```sql
UPDATE events
SET occupied_seats = occupied_seats + 1
WHERE id = $1
  AND status = 'published'
  AND cancelled_at IS NULL
  AND occupied_seats < capacity
RETURNING id, price_cents;
```

Essa update é só um guard adicional após o lock e a contagem; insert de ticket e job compõem a mesma transação. A recusa usa condicional de ticket e decremento sob lock:

```sql
UPDATE tickets
SET status = 'declined', updated_at = now()
WHERE id = $1
  AND status = 'pending'
RETURNING event_id;
```

```sql
UPDATE events
SET occupied_seats = occupied_seats - 1
WHERE id = $1
  AND occupied_seats > 0;
```

### Migração

```sql
CREATE TABLE tickets (
  id UUID PRIMARY KEY,
  event_id UUID NOT NULL REFERENCES events(id),
  participant_id UUID REFERENCES users(id),
  channel VARCHAR(16) NOT NULL,
  buyer_email VARCHAR(320) NOT NULL,
  price_cents INTEGER NOT NULL CHECK (price_cents > 0),
  code VARCHAR(32) NOT NULL UNIQUE,
  status VARCHAR(16) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','confirmed','declined','cancelled','refunded')),
  checked_in BOOLEAN NOT NULL DEFAULT false,
  checked_in_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT ck_tickets_channel_identity
    CHECK ((channel = 'web' AND participant_id IS NOT NULL)
        OR (channel = 'partner' AND participant_id IS NULL)),
  CONSTRAINT ck_tickets_checked_in
    CHECK (checked_in = false OR status = 'confirmed')
);

CREATE INDEX ix_tickets_event_status ON tickets(event_id, status);
CREATE INDEX ix_tickets_participant_created
  ON tickets(participant_id, created_at DESC)
  WHERE participant_id IS NOT NULL;
CREATE INDEX ix_tickets_pending
  ON tickets(event_id, created_at)
  WHERE status = 'pending';

ALTER TABLE foundation_jobs ADD COLUMN ticket_id UUID REFERENCES tickets(id);
ALTER TABLE foundation_jobs ADD COLUMN lease_expires_at TIMESTAMPTZ;
ALTER TABLE foundation_jobs ADD COLUMN gateway_completed_at TIMESTAMPTZ;
CREATE UNIQUE INDEX uq_jobs_ticket_payment
  ON foundation_jobs(ticket_id)
  WHERE kind = 'process_payment';
CREATE INDEX ix_jobs_payment_claim
  ON foundation_jobs(kind, status, available_at, created_at);
CREATE INDEX ix_jobs_stale_claim
  ON foundation_jobs(lease_expires_at)
  WHERE status = 'processing';
```

A implementação materializa constraints nomeadas via Prisma/SQL; a migração real preserva dados de jobs de preparação de F01 e não usa `ADD CONSTRAINT IF NOT EXISTS` inválido.

## 7. Estratégia de Testes

### Seams públicos

1. **Service de reserva:** chamada direta com contextos `web` e `partner`; verifica saída, erro e persistência comum.
2. **HTTP/BFF:** Fastify `inject()`, BFF real e cookie de F02; verifica status, corpo, origem e sanitização.
3. **PostgreSQL:** transações concorrentes e migração real; mede ocupação, jobs e atomicidade.
4. **Worker:** claim, timing e observação do ticket por queries do produto.
5. **UI/E2E:** browser Playwright; verifica `pending`, conflito, recarregamento e mensagens.
6. **Observabilidade/PII:** inspeção controlada de DB, respostas, relatórios e captura de logs da execução.

### Unitários e domínio

| Arquivo | Funções/descrições de teste |
|---|---|
| `ticket.entity.spec.ts` | `creates pending web ticket with participant`, `creates partner ticket without participant`, `copies historical price`, `rejects invalid identity/channel`, `starts not checked in` |
| `reserve-ticket.usecase.spec.ts` | `uses same operation for both channels`, `rejects card before repository`, `passes only suffix downstream`, `does not resolve partner buyer as user`, `returns sanitized pending ticket` |
| `process-payment-job.usecase.spec.ts` | `approves pending once`, `declines pending and releases once`, `does nothing for terminal ticket`, `requeues unexpected gateway error`, `marks already completed job idempotently` |

### Integração

| Arquivo | Cenários |
|---|---|
| `tests/integration/ticket-reservation.spec.ts` | sucesso commitado, job no mesmo commit, cartão inválido sem linhas, evento draft/cancelled, price snapshot, no card no DB |
| `tests/integration/ticket-concurrency.spec.ts` | evento lotação 5; 30 `Promise.all`; exatamente 5 `202` e 25 `409`; repetir com evento novo; `occupied=5`; zero jobs/cartões extras |
| `tests/integration/payment-worker.spec.ts` | jobs 0001/0002 em 2–5 s, 0003/0004 em 30–40 s, outro final em 2–5 s; jobs independentes concluem em paralelo; crash/reinício retoma |
| `tests/integration/ticket-transition.spec.ts` | duplicata aprovada/recusada sem segundo efeito; recusa libera uma vez; estado terminal recebe resposta tardia sem alteração |
| `tests/integration/ticket-bff.spec.ts` | cookie e `Origin`, participante ignorando `participantId` de payload, BFF same-origin, resposta não contém cartão |
| `tests/integration/ticket-pii.spec.ts` | busca exata do cartão em tabelas, JSON, corpo de resposta, captura de logs e artefatos produzidos |

As duas rodadas de concorrência usam eventos novos e reset explícito entre rodadas. A primeira falha se houver menos ou mais que cinco aceites ou se qualquer `202` não possuir ticket+job. A segunda repete o mesmo protocolo para detectar dependência de estado acumulado.

### Worker e timing

Os testes de tempo medem a diferença entre `created_at` do ticket/job e o instante da transição. Eles aceitam os limites inclusivos das faixas padrão; tolerância somente de clock do host não altera faixa configurada. Um job `0003` ou `0004` não bloqueia claims/conclusão de job `0001` em outro ticket.

### E2E

| Arquivo | Jornadas |
|---|---|
| `tests/e2e/ticket-purchase.e2e.spec.ts` | participante compra por vitrine, vê resposta `pending`/pendente, recarrega para observar confirmado; sold out exibe texto exato; cartão inválido não cria estado parcial |
| `tests/e2e/ticket-gateway.e2e.spec.ts` | resposta curta e longa observadas no sistema real; recusa longa volta a permitir compra; contexto terminal simulado por factory não é alterado |

O browser usa acessibilidade/`data-testid` estáveis, nunca valor de cartão em selector, snapshot ou evidência persistida.

### TDD, qualidade e runtime

Cada slice começa por um teste público red, sem commit red, e termina com teste e implementação mínimos em verde. Cada fronteira nova passa por teste unitário/inject, integração PostgreSQL/Fastify e exercício real de runtime quando aplicável; UI/HTTP também exige browser/BFF real. Depois do green: `code-simplifier`, gates oficiais descobertos pela implementação de F01, `git diff --check`, revisão de PII, atualização de progresso e commit verde.

### Tratamento de erros e recuperação

Cartão/shape é validado antes da reserva; evento inválido não revela dados; `sold_out` é rollback sem ticket/job; gateway inesperado mantém ticket `pending`, registra erro sanitizado, incrementa tentativas e agenda retry/backoff. Lease expirado é recuperado sem duplicar a transição. Nenhum log contém cartão, e qualquer serialização defensiva redige `cardNumber`, `payload.cardNumber` e chaves equivalentes.
