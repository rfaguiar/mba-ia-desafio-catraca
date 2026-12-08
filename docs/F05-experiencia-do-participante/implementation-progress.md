# F05 — Progresso de implementação

## Estado atual

- Status: fase 2 em andamento; step 6 concluído
- Branch: `feature/F05-experiencia-do-participante-fase-02`
- Início: 2026-12-08T17:07:00Z
- Escopo: fase 2 — HTTP seguro e BFF
- Baseline: `c88a4b7` (`master`, PR #22 mergeado)
- Dependências: F02, F03 e F04 concluídas na baseline

## Slices auditáveis

| Step | Boundary | Status | Commit | Gates | Contrato/critério | Revisão | Desvios |
|---|---|---|---|---|---|---|---|
| 1 | Diário de implementação | concluído | `d94b870`; correções `2cc56af`, `d362240`, `564c789`, `41fdc55`, `3d0cead`, `2aac1a5`, `acfb6e6`, `9a842ad`, `09bc6f2`, `be167e3`, `e217e9c`, `945ac69`, `68108a2`, `be52a19`, `bf03550`, `1e323c9`, `501a748`, `62bb9db`, `7d69db7`, `11f57fe`, `970b743`, `4588428`, `ad2fc2e`, `0efd44c`, `b4ea3d2`, `33e3f60`, `2eb8442`, `707de04`, `060e99c`, `77873f8`, `b235776` e `2e7f852` | red pelo validator ausente e fixture com placeholder; testes focados 4/4 verdes; lint, typecheck, arquitetura, build e `git diff --check` verdes; scan de segredos e JSON verde; `code-simplifier` sem alteração; 282/500 linhas produtivas tocadas no step 1 | `plan.md` step 1; P-SLICE; sem AC observável próprio | achados intermediários registrados; revisão histórica Standards 0 / Spec 0; correção do bypass do gate revisada Standards 0 / Spec 0 | execução usa worktree dedicado e branch com sufixo de fase; commits do validador da fase 2 ficam explicitamente citados para impedir autoexceção |
| 2 | Projeção de ingresso próprio | concluído | `c8372ac`; correção `afcff93` | red pelo DTO/porta ausentes; testes focados 3/3 verdes; lint, typecheck, dependências, estrutura, ciclos, exports, build e `git diff --check` verdes; `code-simplifier` sem alteração; 84/500 linhas produtivas | base de API-MY-TICKETS-01/API-MY-TICKETS-02; DTO sem `participantId`, e-mail, cartão, job ou metadado interno de evento | revisão inicial Standards 2 / Spec 1; re-revisão `afcff93`: Standards 0 / Spec 0 | a porta de listagem evolui a query F04; o leitor de detalhe recebe apenas `getById` via `Pick` |
| 3 | Caso de uso de listagem | concluído | `1e9c09c`; correção `3f5f4d3` | red pelo use case ausente e, na correção, pela fixture fora de ordem; 6/6 focados verdes; lint, typecheck, arquitetura, build e `git diff --check` verdes; `code-simplifier` sem alteração; 49/500 linhas produtivas | API-MY-TICKETS-01/02/03 na autorização pelo principal, papel participante, ordem e DTO sanitizado | revisão inicial Standards 4 / Spec 1; re-revisão `3f5f4d3`: Standards 0 / Spec 0 | a autenticação 401 pertence ao HTTP da fase 2; o use case recebe principal confiável |
| 4 | Query PostgreSQL de posse | concluído | `5d3a4f0`; correções de query/teste `cdbcbc9`, `09bc6f2` e `be167e3` | red por `listByParticipant` ausente; integração real 1/1 e unitários focados 4/4 verdes; `npm run gates` verde com 39/39 integrações e 26/26 E2E; `code-simplifier` sem alteração; 42/500 linhas produtivas | API-MY-TICKETS-01/02 e R09/R13 no filtro de posse, canal web, join, ordem, índice e FKs | revisão histórica do diff `e1d31bf...e217e9c` em dois contextos isolados: Standards 0 / Spec 0; HEAD posterior aguarda revisão externa do PR | a query consome `ix_tickets_participant_created` e os vínculos entregues por F04 sem migration adicional; `09bc6f2`/`be167e3` são transversais ao gate do step 1 |
| 5 | Listagem Fastify | concluído | `299a527`; correção `088f4dd` | red pelo handler ausente; 16/16 testes HTTP verdes; `npm run gates` verde com 39/39 integrações e 26/26 E2E; lint, typecheck, arquitetura, build e `git diff --check` verdes; `code-simplifier` sem alteração; 47/500 linhas produtivas | API-MY-TICKETS-01/03: `401` sem sessão, `403` para papel indevido, `200` sanitizado e coleção vazia sem identidade do cliente | revisão inicial Standards 1 / Spec 1; re-revisão Standards 0 / Spec 0 | autenticação permanece exclusivamente no middleware; o handler pressupõe o principal injetado pela rota protegida |
| 6 | Isolamento de conta | concluído | `c92ed53` | integração real red pela reaplicação consumida do corpo; 3/3 focados verdes e 42/42 integrações; `npm run gates` verde com 26/26 E2E; lint, typecheck, arquitetura, build, scan e `git diff --check` verdes; `code-simplifier` sem alteração; 0/500 linhas produtivas | API-MY-TICKETS-02/03 e R13: sessão de A não recebe ingressos web de B ou parceiro, B não recebe A e visitante/organizador não observam ingressos | Standards 0 / Spec 0 | o teste considera o histórico web legítimo já persistido e usa identificadores/códigos exclusivos para executar em paralelo com a integração de query |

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
- O step 5 registra `GET /api/me/tickets` como rota autenticada e prova que
  `participantId` de query é ignorado, inclusive para a resposta sanitizada.
- O step 6 usa Fastify real, login, sessão e PostgreSQL; a lista preserva todos
  os ingressos históricos próprios sem aceitar a identidade fornecida pelo cliente.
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
- Nenhum conhecido ao iniciar a fase 2.
- Desvio de processo documentado para aprovação no PR: após `e217e9c`, algumas
  correções exclusivamente documentais/de gate foram convergidas em revisões
  globais encadeadas, em vez de manter cada commit documental em 0/0 antes do
  seguinte. Nenhum novo slice ou código funcional foi avançado durante esse
  intervalo; todos os achados foram corrigidos e a evidência final fica
  vinculada ao PR da fase.

## Verificação da fase 1

- Implementação funcional concluída preliminarmente após os steps 1–4.
- A query, o DTO, o caso de uso e a integração PostgreSQL foram exercitados;
  o endpoint HTTP, BFF e UI pertencem às fases seguintes.
- Fase 1 implementada e validada com `npm run gates` verde; a revisão
  Standards/Spec do `HEAD` será encerrada pelo PR desta fase.
