# F03 — Progresso de implementação

## Estado atual

- Status: implementando
- Branch: `feature/F03-gestao-e-publicacao-de-eventos`
- Início: 2026-12-06T10:16:21Z
- Escopo: fase 1 — rastreabilidade e núcleo do evento
- Baseline: `e4a978c` (`master`, PR #10 mergeado)
- Dependências: F01 e F02 concluídas na baseline

## Slices auditáveis

| Step | Boundary | Status | Commit | Gates | Contrato/critério | Revisão | Desvios |
|---|---|---|---|---|---|---|---|
| 1 | Diário de implementação | concluído | `e71ac001`; correção `5e49363` | JSON parseado; `git diff --check` verde; Markdown inspecionado | `plan.md` step 1; P-SLICE | final Standards 0 / Spec 0 | Sem validador Markdown oficial; estrutura revisada manualmente |
| 2 | Linguagem de evento | concluído | `4cddb4d` — `feat(F03): modelar linguagem de evento`; `404d05e` — erro/mapper; `6d063e7` — preservar o código público | red por módulos ausentes; 46/46 focados; lint, typecheck, arquitetura, build e `git diff --check` verdes; suíte completa: 135 verdes e 3 suites Prisma bloqueadas sem PostgreSQL | R01; SVC-CREATE-01; SVC-CAPACITY-02 | inicial Standards 1 / Spec 3; releitura Standards 1 / Spec 0; comportamento final Standards 0 / Spec 1 somente auditado; correção neste boundary | `publicDetails` permite somente metadados primitivos explicitamente allowlisted; mensagens internas continuam ocultas e o código de erro prevalece sobre qualquer chave concorrente; PostgreSQL será exercitado no step 4 |
| 3 | Invariantes de criação | pendente | — | TDD focado; lint; typecheck; arquitetura; build | R01/R02; SVC-CREATE-01 | pendente | — |
| 4 | Persistência do agregado | pendente | — | Prisma/PostgreSQL; migração; lint; typecheck; arquitetura; build | R01/R02/R03; SVC-CREATE-01/CAPACITY | pendente | — |

## Registro de revisão

Cada step será revisado isoladamente contra o diff `HEAD^...HEAD` nos
eixos Standards e Spec antes do próximo slice. Achados acionáveis bloqueiam
o avanço e recebem commit corretivo auditado.

## Seams TDD confirmados

1. Agregado e casos de uso observados por saídas, erros e fakes nas portas,
   sem inspecionar estado privado de VOs.
2. Persistência observada por Prisma e PostgreSQL reais, incluindo
   round-trip, constraint de capacidade e contadores.
