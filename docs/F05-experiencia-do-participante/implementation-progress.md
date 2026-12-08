# F05 — Progresso de implementação

## Estado atual

- Status: fase 1 concluída preliminarmente; PR pendente
- Branch: `feature/F05-experiencia-do-participante-fase-01`
- Início: 2026-12-08T17:07:00Z
- Escopo: fase 1 — rastreabilidade e boundary de leitura
- Baseline: `e1d31bf` (`master`, PR #21 mergeado)
- Dependências: F02, F03 e F04 concluídas na baseline

## Slices auditáveis

| Step | Boundary | Status | Commit | Gates | Contrato/critério | Revisão | Desvios |
|---|---|---|---|---|---|---|---|
| 1 | Diário de implementação | concluído | `d94b870`; correções `2cc56af`, `d362240`, `564c789` e `41fdc55` | red pelo validator ausente e fixture com placeholder; testes focados 2/2 verdes; lint, typecheck, arquitetura, build e `git diff --check` verdes; scan de segredos e JSON verde; `code-simplifier` sem alteração; 0/500 linhas produtivas | `plan.md` step 1; P-SLICE; sem AC observável próprio | revisão inicial: Standards 1 / Spec 2; `2cc56af`: Standards 2 / Spec 1; `d362240`: Standards 2 / Spec 2; `564c789`: Standards 0 / Spec 0 em um contexto e Standards 1 / Spec 1 no outro; `41fdc55`: Standards 1 / Spec 1 em um contexto e Standards 2 / Spec 2 no outro; cadeia registra cada correção | execução usa worktree dedicado e branch com sufixo de fase |
| 2 | Projeção de ingresso próprio | concluído | `c8372ac`; correção `afcff93` | red pelo DTO/porta ausentes; testes focados 3/3 verdes; lint, typecheck, dependências, estrutura, ciclos, exports, build e `git diff --check` verdes; `code-simplifier` sem alteração; 66/500 linhas produtivas | base de API-MY-TICKETS-01/API-MY-TICKETS-02; DTO sem `participantId`, e-mail, cartão, job ou metadado interno de evento | revisão inicial Standards 2 / Spec 1; re-revisão `afcff93`: Standards 0 / Spec 0 | a porta de listagem evolui a query F04; o leitor de detalhe recebe apenas `getById` via `Pick` |
| 3 | Caso de uso de listagem | concluído | `1e9c09c`; correção `3f5f4d3` | red pelo use case ausente e, na correção, pela fixture fora de ordem; 6/6 focados verdes; lint, typecheck, arquitetura, build e `git diff --check` verdes; `code-simplifier` sem alteração; 105/500 linhas produtivas | API-MY-TICKETS-01/02/03 na autorização pelo principal, papel participante, ordem e DTO sanitizado | revisão inicial Standards 4 / Spec 1; re-revisão `3f5f4d3`: Standards 0 / Spec 0 | a autenticação 401 pertence ao HTTP da fase 2; o use case recebe principal confiável |
| 4 | Query PostgreSQL de posse | concluído | `5d3a4f0`; correções `cdbcbc9`, `09bc6f2`, `be167e3` e `e217e9c` | red por `listByParticipant` ausente; integração real 1/1 e unitários focados 4/4 verdes; `npm run gates` verde com 39/39 integrações e 26/26 E2E; `code-simplifier` sem alteração; 44/500 linhas produtivas | API-MY-TICKETS-01/02 e R09/R13 no filtro de posse, canal web, join, ordem, índice e FKs | revisão global final em dois contextos: Standards 0 / Spec 0 | a query consome `ix_tickets_participant_created` e os vínculos entregues por F04 sem migration adicional |

## Evidências de validação

- A fase 1 limita-se ao boundary de leitura: diário, projeção autorizada,
  caso de uso e adapter PostgreSQL.
- O índice `ix_tickets_participant_created` já existe na migração entregue por
  F04; F05 o consome sem recriar schema ou duplicar persistência.
- A projeção do step 2 copia explicitamente ingressos e evento para impedir
  que propriedades anexadas ao snapshot atravessem para a saída.
- O step 3 recebe um principal confiável, rejeita papel não participante com
  `ForbiddenError` e consulta exclusivamente `principal.id`; a ausência de
  sessão permanece responsabilidade da fronteira HTTP da fase 2.
- O step 4 lê o PostgreSQL real e prova que tickets web de outra conta e
  tickets de parceiro não atravessam a projeção.
- A integração do step 4 consulta `pg_indexes` e falha se o
  `ix_tickets_participant_created` ou sua definição parcial/descendente
  desaparecer; também prova as FKs `tickets.participant_id → users.id` e
  `tickets.event_id → events.id` nos catálogos PostgreSQL.
- O step 1 usa o seam público do script
  `scripts/validate-f05-progress.mjs`; o teste invoca sua CLI contra o workspace
  e contra fixtures inválidos, e o script resolve via Git cada hash citado nas
  colunas de commit.
- O step 1 não contém código produtivo; `code-simplifier` não encontrou escopo
  produtivo para refatorar nesse slice.

## Bloqueios e soft-fails

- Nenhum conhecido ao iniciar a fase 1.

## Verificação da fase 1

- Implementação funcional concluída preliminarmente após os steps 1–4.
- A query, o DTO, o caso de uso e a integração PostgreSQL foram exercitados;
  o endpoint HTTP, BFF e UI pertencem às fases seguintes.
- O step 4 está implementado; restam a revisão global da fase, os gates
- Fase 1 concluída: revisão global final Standards 0 / Spec 0 e
  `npm run gates` verde; resta somente abrir o PR desta fase.
