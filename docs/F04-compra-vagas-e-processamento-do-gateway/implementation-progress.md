# F04 — Progresso de implementação

## Estado atual

- Status: em implementação
- Branch: `feature/F04-compra-vagas-e-processamento-do-gateway-fase-01`
- Início: 2026-12-07T12:22:59Z
- Escopo: fase 1 — rastreamento e linguagem de reserva
- Baseline: `5eb5ee9` (`master`, PR #15 mergeado)
- Dependências: F01, F02 e F03 concluídas na baseline

## Slices auditáveis

| Step | Boundary | Status | Commit | Gates | Contrato/critério | Revisão | Desvios |
|---|---|---|---|---|---|---|---|
| 1 | Diário de implementação | concluído | `164f24a`; correções `434b31e` e `5d99ad3` | JSON parseado; Markdown inspecionado; `git diff --check` e scan de segredos verdes | `plan.md` step 1; P-SLICE; sem AC observável próprio | final Standards 0 / Spec 0 | desvio aprovado: a branch literal do plano está ocupada por outro worktree; esta execução usa sufixo de fase |
| 2 | Linguagem de ingresso | concluído | `948b8cd`; correção `6db88be` | red por módulos/VO faltantes; 45/45 focados verdes; lint, typecheck, arquitetura, build e `git diff --check` verdes; 403/500 linhas produtivas cumulativas | base de SVC-RESERVE-01, SVC-VALIDATION-01, SVC-HISTORY-01 e erros públicos de reserva; linguagem de status/canal dos demais itens | final Standards 0 / Spec 0 em `6db88be` | preço histórico pertence ao domínio de ticket; contato existe somente no canal partner; web não inventa contato por corpo |
| 3 | Contextos de reserva | concluído | `b8842f0` | red no typecheck por boundary ausente; 2/2 focados e 47/47 ticket verdes; lint, typecheck, arquitetura, build e `git diff --check` verdes; 23/500 linhas produtivas | SVC-RESERVE-01; identidade web e contato partner sem duplicar o boundary comum | Standards 0 / Spec 0 | `reserve-ticket.input.ts` é admitido pelo gate estrutural como contrato de domínio discrimado |
| 4 | Sanitização de cartão | concluído | `477859c` | red por VO ausente; 8/8 focados verdes; lint, typecheck, arquitetura, build e `git diff --check` verdes; 28/500 linhas produtivas | SVC-VALIDATION-01 e SVC-PRIVACY-01 no boundary sensível | Standards 0 / Spec 0 | somente o sufixo tem getter; o número completo usa campo privado ECMAScript e serialização falha explicitamente |
| 5 | Saída de ingresso | correção em revisão | `b1a5c85`; correção neste boundary | red por DTO/query/use case ausentes e regressão com campos extras; 3/3 focados e 58/58 ticket verdes; lint, typecheck, arquitetura, build e `git diff --check` verdes; 74/500 linhas produtivas cumulativas | API-WEB-01 e API-OBSERVE-01 no shape sanitizado; SVC-HISTORY-01 no snapshot de preço; preparação F05/F06/F07 | `b1a5c85`: Standards 0 / Spec 1; correção projeta explicitamente os sete campos e aguarda re-review | query retorna snapshot serializável; a entidade e a resposta só copiam campos permitidos, nunca propriedades extras |

## Evidências de validação

- O diário cobre slices, commits, gates, IDs de contrato/critério, revisão e
  desvios. O step 1 ainda não possui AC observável próprio; sua rastreabilidade
  é o próprio `plan.md`.
- O estado de F04 em `docs/prd_progress.json` foi movido de `pending` para
  `implementing`; as demais features permanecem inalteradas.
- A prontidão desta fase é preliminar e não substitui o evaluator canônico do
  contrato.

## Bloqueios e soft-fails

- A suíte backend completa executou 230 testes verdes e 23 skipped, mas quatro
  suites Prisma não alcançaram setup porque PostgreSQL não está acessível em
  `127.0.0.1:5433`. O teste focado do domínio passou integralmente; o bloqueio é
  ambiental e anterior ao comportamento deste slice.

## Pendências

- A correção do step 5 deve receber Standards 0 / Spec 0 antes de abrir o PR da fase 1.
- Steps 2–5 da fase 1 aguardam implementação e revisão individual.
