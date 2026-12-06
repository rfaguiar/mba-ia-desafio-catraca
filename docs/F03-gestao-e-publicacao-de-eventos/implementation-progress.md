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
| 2 | Linguagem de evento | concluído | `4cddb4d` — `feat(F03): modelar linguagem de evento`; `404d05e` — erro/mapper; `6d063e7` — preservar o código público; correção auditável `d0aaab9`; evidência `c2c25ea` | red por módulos ausentes; 46/46 focados; lint, typecheck, arquitetura, build e `git diff --check` verdes; skill `code-simplifier` inspeccionou o diff e não exigiu edição; 225/500 linhas produtivas tocadas pelo diff cumulativo (`223+2`); mapper HTTP exercitado diretamente; hooks ativos ausentes e nenhum commit usou `--no-verify`; suíte completa: 135 verdes e 3 suites Prisma bloqueadas sem PostgreSQL | fundação parcial de R01; SVC-CREATE-01 e SVC-CAPACITY-02 aguardam agregado/persistência nos steps 3–4 | inicial Standards 1 / Spec 3; releitura Standards 1 / Spec 0; behavior final Standards 0 / Spec 1 somente auditável; revisão de `d0aaab9`: Standards 1 / Spec 2; revisão de `c2c25ea`: Standards 3 / Spec 0; correções neste boundary | `publicDetails` permite somente metadados primitivos explicitamente allowlisted; mensagens internas continuam ocultas e o código de erro prevalece sobre qualquer chave concorrente. Desvio: `404d05e`/`6d063e7` anteciparam uma alteração restrita ao mapper HTTP central para honrar o corpo contratual `minCapacity`; não houve nova rota ou adapter. Não há processo runtime próprio no step 2; PostgreSQL será exercitado no step 4 |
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
