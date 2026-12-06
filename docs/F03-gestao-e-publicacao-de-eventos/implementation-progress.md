# F03 — Progresso de implementação

## Estado atual

- Status: implementando
- Branch: `feature/F03-fase-01`
- Início: 2026-12-06T10:16:21Z
- Escopo: fase 1 — rastreabilidade e núcleo do evento
- Baseline: `e4a978c` (`master`, PR #10 mergeado)
- Dependências: F01 e F02 concluídas na baseline

## Slices auditáveis

| Step | Boundary | Status | Commit | Gates | Contrato/critério | Revisão | Desvios |
|---|---|---|---|---|---|---|---|
| 1 | Diário de implementação | em execução | — | `git diff --check`; parse JSON e Markdown | `plan.md` step 1; P-SLICE | Standards/Spec pendentes | Sem validador Markdown oficial |
| 2 | Linguagem de evento | pendente | — | TDD focado; lint; typecheck; arquitetura; build | R01; SVC-CREATE-01; SVC-CAPACITY-02 | pendente | — |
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
