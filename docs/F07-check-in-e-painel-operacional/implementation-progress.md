# F07 — Progresso de implementação

## Rastreabilidade

| Slice | Commit | Gates e evidência | Critérios/itens | Revisão | Desvios |
|---|---|---|---|---|---|
| 1. Diário de implementação | `1ba74b0` + correção auditável neste commit | `git diff --check`; validação documental | Estrutura auditável para os itens do Coverage Manifest | Standards 1/1 resolvido; Spec 1/1 resolvido | Placeholder inicial removido |
| 2. Linguagem de check-in | `7d4b97a` + correção auditável neste commit | 9 testes unitários; lint; typecheck; arquitetura; `git diff --check` | Prioridade/API-CHECKIN-01..05, UI-CHECKIN-01..05 | Standards 1/1 resolvido; Spec 0 | erros mantidos em `errors.ts` pela convenção estrutural |
| 3. Snapshot operacional | `a679dff` + correções `44a141f` e desta etapa | 7 testes unitários; lint; typecheck; arquitetura; `git diff --check` | API-DASHBOARD-01..03, UI-DASHBOARD-01..03 | Standards 2/2 resolvidos; Spec 1/1 resolvido | `operational-snapshot.vo.ts` por convenção estrutural; cancelado exige vagas zero |
| 4. Portas de aplicação | `ee5b14e` | 2 testes unitários; lint; typecheck; arquitetura; `git diff --check` | limites API-CHECKIN-05/API-DASHBOARD-01 | Standards 1/1 resolvido; Spec 0 | nenhum |
| 5. Factory operacional | `3eefd1b` + correção auditável neste commit | teste unitário; seed real isolado; lint; typecheck; arquitetura; `git diff --check` | prerequisites persistentes; API/UI/E2E de todos os cenários | Standards 0; Spec 2/2 resolvidos | reset F07 isolado; fixtures em Prisma e factory de testes |
| 6. Prioridade persistida | `59720db` | integração PostgreSQL real (2 casos); lint; typecheck; arquitetura; `git diff --check` | API-CHECKIN-01/08/11, UI/E2E de código inválido | Standards 1/1 resolvido; Spec 0 | caminho elegível incompleto até slice 7 |
| 7. Uso único condicional | `22a55f3` + correção auditável neste commit | integração PostgreSQL real; lint; typecheck; arquitetura; `git diff --check` | API-CHECKIN-05, E2E-CHECKIN-01 | Standards 1/1 e Spec 2/2 resolvidos | snapshot temporariamente no gateway; extraído no slice 10 |
| 8. Concorrência simultânea | `7362133` + correção auditável neste commit | barreira de lock PostgreSQL; integração concorrente; lint; typecheck; arquitetura; `git diff --check` | API-CHECKIN-05, E2E-CONCURRENCY-01 | Standards 2/2 resolvidos; Spec 0 | duas transações comprovadamente bloqueadas no mesmo código |
| 9. Lock de cancelamento | `0d9bd23` + correção auditável neste commit | barreira PostgreSQL de cancelamento; lint; typecheck; arquitetura; `git diff --check` | API-CHECKIN-02/03/11, UI-CHECKIN-02/03 | Standards 1/1 e Spec 1/1 resolvidos | lock curto em evento depois do pertencimento, comprovado em corrida |
| 10. Agregação do painel | `e2f4629` | 3 integrações PostgreSQL; lint; typecheck; arquitetura; `git diff --check` | API-DASHBOARD-01..03 | Standards 0; Spec 0 | uma query com `FILTER` e `now()` |
| 11. Snapshot pós-check-in | `dc8e0d4` + correção auditável neste commit | integração PostgreSQL de rollback; lint; typecheck; arquitetura; `git diff --check` | API-CHECKIN-05, E2E-CHECKIN-01 | Standards 1/1 e Spec 1/1 resolvidos | a falha observa o update dentro da transação e prova rollback externo |
| 12. Autorização operacional | `09c7cfc` + correção auditável neste commit | testes de casos de uso; lint; typecheck; arquitetura; `git diff --check` | API-CHECKIN-06/07/09/10, UI/E2E ownership | Spec 1/1 e Standards 1/1 resolvidos | painel e check-in autorizam papel/propriedade antes do adapter |
| 13. Caso de uso de check-in | `c90270e` + correção auditável neste commit | 7 testes de caso de uso; lint; typecheck; arquitetura; `git diff --check` | API-CHECKIN-01..08 | Standards 0; Spec 1/1 resolvido | preserva decisões e exige exatamente uma chamada atômica |
| 14. POST de check-in | `97a8962` + `7a6593c` e correção desta etapa | integração Fastify/PostgreSQL; layouts fonte/build; lint; typecheck; arquitetura; build; `git diff --check` | API-CHECKIN-01..08/11 | Standards 2/2 e Spec 2/2 resolvidos | fixture F02 independente do CWD e do layout `src`/`dist`; decisões, shape e origem cobertos |
| 15. GET de painel | `30d13fc` + `a1d9a1b` e correção desta etapa | integração Fastify/PostgreSQL (2 casos); lint; typecheck; arquitetura; build; `git diff --check` | API-DASHBOARD-01..03, API-CHECKIN-09/10 | Standards 0; Spec 1/1 resolvido | GET protegido por sessão/papel/propriedade e same-origin |
| 16. BFF operacional | `ea106d4` + correção auditável neste commit | teste do proxy; typecheck; lint; build; `git diff --check` | API/UI check-in e dashboard same-origin | Standards 0; Spec 1/1 resolvido | GET sem `Origin` recebe a origem web confiável no BFF |
| 17. Painel visível | `51beadc` + correção auditável neste commit | testes React/server; typecheck; lint; build; `git diff --check` | UI-DASHBOARD-01/02/03 | Standards 2/2 resolvidos; Spec 0 | leitura server-side e seis categorias; adapter verifica cookie/origem/404 |
| 18. Formulário de check-in | `1dbc0e7` + correção auditável neste commit | 3 testes React; typecheck; lint; build; `git diff --check` | UI-CHECKIN-01/03/04/05/06 | Standards 0; Spec 1/1 resolvido | feedback único também para erros BFF sem `message` |
| 19. Estado cancelado e acesso | `faa9098` + correção auditável neste commit | testes React/E2E; typecheck; lint; build; `git diff --check` | UI-CHECKIN-02, UI-DASHBOARD-02, UI-OWNERSHIP-01/02 | Standards 2/2 resolvidos; Spec 0 | participante recebe negação sem painel; cancelado substitui formulário |
| 20. Evidência, avaliação e PR | `1456275` + correções auditáveis; avaliação final em `9303c91` | gates estáticos oficiais; 93 integrações; 21+454+76 testes; Playwright F07 3/3; runtime compilado isolado; concorrência/rollback | Coverage Manifest completo e prerequisites | revisão isolada final limpa; avaliação canônica separada e pós-merge limpa | PR a abrir; E2E F01 global incompatível com isolamento; item conhecido fora do contrato F07 |
| 21. Revisão GitHub Copilot — SQL operacional | `18c922b` + `47fa3bc` | 18 integrações PostgreSQL; teste de teto seguro; lint; typecheck; arquitetura; `git diff --check` | API-DASHBOARD-01..03, API-CHECKIN-05/11 | Standards e Spec limpos | soma preservada em `bigint` até validação de teto seguro, UUID indexável e rascunhos fora da operação |
| 22. Revisão GitHub Copilot — UI e E2E | `640271e` | 5 testes React; Playwright F07 3/3; lint; typecheck; build; `git diff --check` | UI-DASHBOARD-01..03, E2E-DASHBOARD-01..02 | Standards e Spec limpos | snapshot do servidor sincronizado após refresh; contadores comparados exatamente |
| 23. Reavaliação após revisão do PR | este commit | avaliação canônica limpa sobre `640271e`; 32/32 itens; 13/13 ACs; 18 integrações; 3 E2E; todos os gates | Coverage Manifest completo após as cinco correções | avaliação independente pendente de revisão documental | relatório `eval-report-2026-12-11T00-41-19Z.md` |

## Estado

Implementação concluída e sincronizada com `master`. Cada slice registra hash,
gates, itens/cobertura e resultado de revisão. O relatório canônico
`eval-report-2026-12-11T00-41-19Z.md` avaliou o HEAD pós-correções
`640271eede7b347c46758a8b60efa867b18c0518` com 32/32 itens e 13/13 critérios
verificados, status `clean` e estado de progresso `done`.
