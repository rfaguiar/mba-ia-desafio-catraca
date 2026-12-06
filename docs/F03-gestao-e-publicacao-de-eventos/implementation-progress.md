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
| 4 | Persistência do agregado | concluído | `17eeaa9` — `feat(F03): persistir agregado de evento`; auditoria `90bdafb`, fechamento `f8d559d` | red por adapter ausente; 4/4 Prisma/PostgreSQL; backend 162/162; migração deploy e seed verdes; lint, typecheck, arquitetura, build e `git diff --check` verdes; 98/500 linhas produtivas | durabilidade de R01/R02/R03; base de SVC-CREATE-01/CAPACITY | final Standards 0 / Spec 0, registrado em `review-log-phase-1.md` | índice parcial de publicação vive na migration SQL; o nome Prisma segue o padrão existente `event.prisma.repository.ts`; hooks ativos continuam ausentes |

## Verificação da fase 1

- Status: fase 1 concluída; F03 permanece `implementing` até as fases 2–5.
- Branch: `feature/F03-gestao-e-publicacao-de-eventos`.
- Steps entregues: 1 rastreabilidade, 2 linguagem, 3 criação e 4
  persistência. Cada boundary funcional ou corretivo recebeu revisão isolada
  Standards/Spec antes do próximo step.
- Gates oficiais: `npm run gates` verde com Prisma, lint, typecheck,
  arquitetura, build, auditoria, scan de segredos, migração/seed, integração
  5/5, runtime completo e Playwright 16/16.
- Suítes da entrega: backend 162/162, root 16/16 e web 19/19. Os testes
  específicos F03 somam 46/46 de linguagem, 10/10 de criação e 4/4 de
  persistência PostgreSQL.
- Runtime: o harness construiu backend/web, aplicou as três migrations,
  repetiu a seed, iniciou BFF/API/PostgreSQL e encerrou containers/rede/portas;
  o volume persistente foi preservado.
- Componentes ausentes por desenho: queries/listagem, HTTP, BFF, UI, termos
  de compra, transição de publicação e atualização transacional de capacidade
  pertencem aos steps 5–20.
- Prerequisites: as três contas de F02 continuam seedadas. As fixtures
  persistentes de eventos e a factory F03 serão produzidas quando os seams de
  leitura/HTTP/browser passarem a consumi-las; esta fase não as apresenta como
  prontidão canônica.
- Readiness: R01/R02/R03 têm fundações parciais no domínio e PostgreSQL.
  Nenhum AC do contrato é declarado concluído até os boundaries observáveis
  correspondentes e o `evaluator` isolado da feature completa.
- Regressões: nenhuma observada nos gates e suites executados.
- Rollback: se a fase 1 ainda não foi aplicada em ambiente, reverter os commits
  do PR preserva o schema anterior. Depois de aplicar a migration, interromper
  a aplicação, respaldar o banco e reverter código/schema antes de executar
  transação controlada que remova `events` e o registro
  `20261206120000_events` de `_prisma_migrations`; usuários e sessões F01/F02
  permanecem preservados:

  ```sql
  BEGIN;
  DROP TABLE IF EXISTS "events";
  DELETE FROM "_prisma_migrations"
  WHERE migration_name = '20261206120000_events';
  COMMIT;
  ```

  Depois, `prisma migrate status` deve ser conciliado antes de qualquer novo
  deploy.

## Registro de revisão

Cada step será revisado isoladamente contra o diff `HEAD^...HEAD` nos
eixos Standards e Spec antes do próximo slice. Achados acionáveis bloqueiam
o avanço e recebem commit corretivo auditado.

## Seams TDD confirmados

1. Agregado e casos de uso observados por saídas, erros e fakes nas portas,
   sem inspecionar estado privado de VOs.
2. Persistência observada por Prisma e PostgreSQL reais, incluindo
   round-trip, constraint de capacidade e contadores.
