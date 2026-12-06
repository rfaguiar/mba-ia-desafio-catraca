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
| 2 | Linguagem de evento | concluído | `4cddb4d` — `feat(F03): modelar linguagem de evento`; `404d05e` — erro/mapper; `6d063e7` — preservar o código público; auditoria `d0aaab9`, `c2c25ea`, `ef817ad`, `f1a7538`, `a55379f` | red por módulos ausentes; 46/46 focados, root 16/16 e web 19/19 verdes; backend: 136 verdes, 12 pulados e 3 suites Prisma bloqueadas sem PostgreSQL; lint, typecheck, arquitetura, build e `git diff --check` verdes; skill `code-simplifier` inspeccionou o diff e não exigiu edição; 225/500 linhas produtivas tocadas no diff cumulativo; mapper HTTP exercitado diretamente | fundação parcial de R01/R02/R03; SVC-CREATE-01 aguardava agregado no step 3, e SVC-CAPACITY-02 aguarda o step 8 | final Standards 0 / Spec 0; histórico de correções preservado | `publicDetails` permite somente metadados primitivos explicitamente allowlisted; mensagens internas continuam ocultas e o código de erro prevalece sobre qualquer chave concorrente. Desvios: `404d05e`/`6d063e7` anteciparam metadados públicos no `AppError`, construção dos erros de domínio e mapeamento central HTTP para honrar `minCapacity`; não houve nova rota/adapter. Hooks ativos não existem no repositório (somente samples), portanto a exigência "com hooks" ficou bloqueada e não foi contornada. Não há processo runtime próprio no step 2; PostgreSQL será exercitado no step 4 |
| 3 | Invariantes de criação | concluído | `49b5aaa` — `feat(F03): criar rascunho de evento`; `cbdc51a` — distinguir visitante na criação; auditoria `5a803e6` | red por agregado/use case ausentes; 10/10 focados; lint, typecheck, arquitetura, build e `git diff --check` verdes; 231/500 linhas produtivas tocadas no diff cumulativo | R01; SVC-CREATE-01; base do draft de R02 | final Standards 0 / Spec 0 | visitante usa `401 unauthenticated`; participante usa `403 forbidden`; relógio injetado e proprietário recebido somente do principal confiável |
| 4 | Persistência do agregado | em revisão | `17eeaa9` — `feat(F03): persistir agregado de evento`; auditoria `90bdafb`; correção de fechamento neste boundary | red por adapter ausente; 4/4 Prisma/PostgreSQL; backend 162/162; migração deploy e seed verdes; lint, typecheck, arquitetura, build e `git diff --check` verdes; 98/500 linhas produtivas | durabilidade de R01/R02/R03; base de SVC-CREATE-01/CAPACITY | inicial Standards 1 / Spec 1; auditoria `90bdafb`: Standards 1 / Spec 1; releitura final pendente | índice parcial de publicação vive na migration SQL; o nome Prisma segue o padrão existente `event.prisma.repository.ts`; hooks ativos continuam ausentes |

## Registro de revisão

Cada step será revisado isoladamente contra o diff `HEAD^...HEAD` nos
eixos Standards e Spec antes do próximo slice. Achados acionáveis bloqueiam
o avanço e recebem commit corretivo auditado.

## Seams TDD confirmados

1. Agregado e casos de uso observados por saídas, erros e fakes nas portas,
   sem inspecionar estado privado de VOs.
2. Persistência observada por Prisma e PostgreSQL reais, incluindo
   round-trip, constraint de capacidade e contadores.
