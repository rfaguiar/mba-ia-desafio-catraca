# F03 — Progresso de implementação

## Estado atual

- Status: concluído; evaluator `clean`; PR #15 aberto
- Branch: `feature/F03-gestao-e-publicacao-de-eventos-fase-05`
- Início: 2026-12-06T10:16:21Z
- Escopo: fase 5 — vitrine e fechamento integrado
- Baseline: `0c4a703` (`master`, PR #14 mergeado)
- Dependências: F01 e F02 concluídas na baseline

## Slices auditáveis

| Step | Boundary | Status | Commit | Gates | Contrato/critério | Revisão | Desvios |
|---|---|---|---|---|---|---|---|
| 1 | Diário de implementação | concluído | `e71ac001`; correção `5e49363` | JSON parseado; `git diff --check` verde; Markdown inspecionado | `plan.md` step 1; P-SLICE | final Standards 0 / Spec 0 | Sem validador Markdown oficial; estrutura revisada manualmente |
| 2 | Linguagem de evento | concluído | `4cddb4d` — `feat(F03): modelar linguagem de evento`; correção cumulativa `41682bf` | red por módulos ausentes; 33/33 focados, root 16/16 e web 19/19 verdes; backend: 162/162 com PostgreSQL; lint, typecheck, arquitetura, build e `git diff --check` verdes; `code-simplifier` reinspecionou o diff final após `41682bf` e não exigiu edição; 216/500 linhas produtivas no diff final do step | fundação parcial de R01/R02/R03; SVC-CREATE-01 usa o agregado no step 3, e SVC-CAPACITY-02 aguarda o step 8 | final Standards 0 / Spec 0; correção cumulativa `41682bf` também Standards 0 / Spec 0 | erros mantêm detalhes de domínio; nenhum mapper HTTP ou contrato de infraestrutura foi antecipado. Capacidade e preço são limitados ao `INTEGER` PostgreSQL. Hooks ativos não existem no repositório (somente samples); os gates foram executados diretamente |
| 3 | Invariantes de criação | concluído | `49b5aaa` — `feat(F03): criar rascunho de evento`; `cbdc51a` — distinguir visitante na criação; auditoria `5a803e6` | red por agregado/use case ausentes; 10/10 focados; lint, typecheck, arquitetura, build e `git diff --check` verdes; 227/500 linhas produtivas no diff final | R01; SVC-CREATE-01; base do draft de R02 | final Standards 0 / Spec 0 | visitante usa `401 unauthenticated`; participante usa `403 forbidden`; relógio injetado e proprietário recebido somente do principal confiável |
| 4 | Persistência do agregado | concluído | `17eeaa9` — `feat(F03): persistir agregado de evento`; auditoria `90bdafb`, fechamento `f8d559d` | red por adapter ausente; 4/4 Prisma/PostgreSQL; backend 162/162; migração deploy e seed verdes; lint, typecheck, arquitetura, build e `git diff --check` verdes; 78/500 linhas produtivas TypeScript | durabilidade de R01/R02/R03; base de SVC-CREATE-01/CAPACITY | final Standards 0 / Spec 0, registrado em `review-log-phase-1.md` | índice parcial de publicação vive na migration SQL; o nome Prisma segue o padrão existente `event.prisma.repository.ts`; hooks ativos continuam ausentes |
| 5 | Listagem do proprietário | concluído | `1480f67` — `feat(F03): listar eventos do organizador` | red pelo caso de uso ausente; 3/3 focados verdes; lint, typecheck, dependências, estrutura, ciclos, exports, build e `git diff --check` verdes; integração Prisma criada, mas bloqueada localmente por Docker/PostgreSQL indisponível | base de SVC-OWNERSHIP-01 e API-LIST-01/02/03; isolamento por `ownerId` vindo do principal | Standards 0 / Spec 0 (HTTP explicitamente deferido ao step 11) | Docker não está disponível no host; não houve claim de integração PostgreSQL, embora o seam real tenha sido materializado no teste Prisma |
| 6 | Detalhe por URL própria | concluído | `c606bfe` — `feat(F03): ocultar detalhe de evento alheio` | red pelo caso de uso ausente; 7/7 focados verdes; lint, typecheck, arquitetura, build e `git diff --check` verdes; integração Prisma criada, mas bloqueada pelo mesmo runtime indisponível | SVC-OWNERSHIP-01/02 e base de API-DETAIL-01/02/03 | Standards 0 / Spec 0 | ausência e evento alheio convergem na query `getOwned` e no único erro `not_found`, sem carregar antes o evento alheio |
| 7 | Edição válida | concluído | `9ef6c9e` — `feat(F03): editar evento próprio atomicamente` | red por `Event.update` e caso de uso ausentes; 12/12 focados verdes; lint, typecheck, arquitetura, build e `git diff --check` verdes | SVC-UPDATE-01; API-UPDATE-03/04/05 (seams de serviço) | Standards 0 hard; Spec 0 acionável (capacidade vai ao step 8; snapshot de preço ao step 10) | a entidade reconstrói e valida todos os valores antes de mutar; visitante/participante são barrados antes da carga e alheio/inexistente convergem em `not_found` |
| 8 | Limite de capacidade ocupada | concluído | `7ea6fdb` — `feat(F03): proteger capacidade ocupada em transação`; corretivo `96fb95b` — `fix(F03): releer capacidade após atualização` | red pelo uso ainda de `save` e por ocupação obsoleta na saída concorrente; 20/20 focados verdes; lint, typecheck, arquitetura, build e `git diff --check` verdes; teste Prisma de snapshot obsoleto criado, mas sua execução depende de PostgreSQL/Docker | SVC-CAPACITY-01/02; API-UPDATE-01/02 (seams de serviço) | commit inicial e corretivo: Standards 0 / Spec 0 | `occupied_seats` é preservado pelo update condicional; redução concorrente falha com `minCapacity` atual; o DTO é serializado somente após releitura do estado persistido na mesma transação. A execução da corrida em PostgreSQL real permanece bloqueada pelo host |
| 9 | Publicação explícita | concluído | `c4effdb` — `feat(F03): publicar evento próprio`; corretivo `1e7f052` | red por método/caso de uso ausentes; 18/18 focados verdes; lint, typecheck, dependências, estrutura, ciclos, exports, build, scan de segredos e `git diff --check` verdes; suíte backend: 173 testes verdes; teste Prisma real da publicação foi materializado, mas a suite permaneceu bloqueada por PostgreSQL indisponível em `127.0.0.1:5433` | R02; API-PUBLISH-01/02/03/04 no seam de serviço; transição `draft` → `published` | commit inicial Standards 1 / Spec 0; corretivo Standards 0 / Spec 0 | publicação exige organizador e usa `findByIdForUpdate` na Unit of Work; alheio/inexistente convergem em `not_found`; repetição/cancelado permanecem `event_not_operable` |
| 10 | Termos de compra | concluído | `b2c4a28` — `feat(F03): expor termos atuais de compra`; corretivo `dd622f6` | red pelo caso de uso/porta ausentes; 12/12 focados verdes; lint, typecheck, arquitetura, build, scan de segredos e `git diff --check` verdes; teste Prisma real da filtragem foi materializado, mas permanece bloqueado por PostgreSQL indisponível | R03; SVC-TERMS-01/02/03 | commit inicial Standards 1 / Spec 1; corretivo Standards 0 / Spec 0 | snapshot retorna valores congelados e `observedAt`; a query própria seleciona somente id/capacidade/ocupação/preço e filtra `published`; draft/cancelled/inexistente convergem em `not_found` |
| 11 | Criação e listagem HTTP | concluído | `713f952`; `d635df2`; `b2eed1b`; corretivo `20abed1` | red por handlers/rotas ausentes; 9/9 `inject()` verdes; lint, typecheck, arquitetura, build, scan de segredos e `git diff --check` verdes; integração real cobre login, sessão, `Origin`, persistência, isolamento, DTO completo e todas as invariantes de criação sem mutação; os casos receberam `ECONNREFUSED 127.0.0.1:4000` porque o runtime/PostgreSQL não está disponível | R01/R02/R04; API-CREATE-01/02/03/04/05 e API-LIST-01/02/03 | revisão final Standards 0 / Spec 0 após três corretivos | POST valida shape estrito, aplica `Origin` e retorna 201; GET usa principal autenticado e `EventQueries`; cleanup agrega falhas e registra qualquer 201 inesperado antes da asserção |
| 12 | Detalhe, edição e publicação HTTP | concluído | `65ed750`; `2cb6afa`; `9f1323b`; corretivo pós-PR `173dbe7` | red por handlers/rotas ausentes; 40/40 focados de autorização/HTTP verdes após a correção; lint, typecheck, arquitetura, build, scan de segredos e `git diff --check` verdes; integração real cobre 404 neutro, edição atômica, ocupação/minCapacity, publicação repetida, cancelado e alheio, mas os casos recebem `ECONNREFUSED 127.0.0.1:4000` porque o runtime/PostgreSQL não está disponível | R01/R02/R03/R04; API-DETAIL-01/02/03, API-UPDATE-01/02/03/04/05 e API-PUBLISH-01/02/03/04 | corretivo pós-PR Standards 0 / Spec 0 | PATCH aceita somente campos controlados e exige ao menos um; mutações autenticam antes de `Origin`; GET/PATCH/POST de participante com ID inválido retorna 403; organizador com ID inválido recebe 404 sem consultar persistência |
| 13 | Catálogo público persistido | concluído | `0476a4b` — `feat(F03): expor catalogo publico de eventos` | red por caso de uso/rota ausentes; 12/12 focados e 224 testes backend executáveis verdes; lint, typecheck, dependências, estrutura, ciclos, exports, build e `git diff --check` verdes; integração PostgreSQL/Fastify materializada, bloqueada pelo banco local indisponível; 104 linhas produtivas adicionadas | R02; API-CATALOG-01 | Standards 0 / Spec 0 | query filtra `published` no banco, ordena por início e projeta somente ID, nome, início, local, preço e disponibilidade |
| 14 | BFF de eventos | concluído | `d551d48` — `feat(F03): tipar cliente BFF de eventos`; corretivo `c012d84` — `fix(F03): preservar boundary de mutacao do BFF` | red por clientes/rota PATCH ausentes e cookie não filtrado; 17/17 focados e 27/27 web verdes; lint, typecheck, build e `git diff --check` verdes; `npm run up` bloqueado objetivamente por Docker indisponível no host | E2E-MANAGE-01/02/03; transporte de API-CREATE/UPDATE/PUBLISH | corretivo Standards 0 / Spec 0 | cliente browser nunca lê cookie; adapter server-side envia somente `catraca_session`; publicação não declara JSON sem body; erros preservam `fields` e `minCapacity` em um parser único |
| 15 | Formulário de criação | concluído | `cf0d98a` — `feat(F03): criar evento pelo formulario web`; `b32c66a` — `fix(F03): abrir evento criado na gestao real` (pai `cf0d98a`); `c2fe7e3` — `fix(F03): conter estado e resposta da publicacao` (pai `b32c66a`); `5f2c453` — `test(F03): cobrir publicacao da gestao no browser` (pai `c2fe7e3`); `4df81be` — `test(F03): endurecer jornada de gestao E2E` (pai `5f2c453`); `a27bffb` — `fix(F03): verificar sigilo da jornada de gestao` (pai `4df81be`); `f2c8546` — `test(F03): limpar sessao da jornada E2E` (pai `a27bffb`); `e02559a` — `test(F03): limpar sessao mesmo em falha de login` (pai `f2c8546`) | red pelo boundary de formulário ausente; 34/34 web, 246/246 backend, integração 10/10 e E2E geral 17/17 verdes; a única jornada F03 passou em runtime integrado; lint, typecheck, build e `git diff --check` verdes | R01/R02/R04; cobertura comportamentalmente equivalente de UI-CREATE-01, UI-PUBLISH-01 e E2E-MANAGE-01 (não os givens/nome fixos canônicos) | Standards 0 / Spec 0 para `e02559a`; rastreio completo em `review-log-phase-4.md` | preços reais são convertidos por inteiros; recargas observam draft/publicado; HTML/storage não contêm token, hash ou URL interna; teardown deriva sessões do contexto mesmo em falhas de login |
| 16 | Listagem e detalhe do organizador | concluído | `0ad276f` — `feat(F03): listar eventos reais do organizador`; `fbee3de` — `fix(F03): preservar mutacoes da seed`; `2f42194` — `fix(F03): renovar fixture vencido sem sobrescrever`; `f8b4394` — `fix(F03): isolar restauracao dos fixtures`; `f954a0e` — `test(F03): restaurar fixtures mesmo no setup`; `2e317aa` — `fix(F03): agregar falhas de limpeza` | red pelo page ainda ligado ao probe F02 e seed sem estados; 12/12 integração, 6/6 E2E F03/autorização, 11/11 Prisma do agregado, 246/246 backend, 34/34 web; lint, typecheck, build, arquitetura/exports e `git diff --check` verdes | R02/R04; UI-LIST-01/02; UI-DETAIL-01; E2E-ACCESS-01/02; prerequisites dos quatro eventos | Standards 0 / Spec 0 no corretivo final `2e317aa` | seed cria os quatro estados, preserva preço/status/ocupação/data futura e só renova `startsAt` vencido; cleanup agrega erro primário e falhas de restauração; `/organizer` usa EventQueries e detalhe alheio é neutro |
| 17 | Edição e publicação na gestão | concluído | `c1a02cf` — `feat(F03): editar e publicar evento pela gestao`; `92439c1` — `fix(F03): preservar instante na edicao local`; `c8f81cc` — `fix(F03): manter instante original da edicao`; `018c980` — `docs(F03): fechar auditoria da edicao`; `6fb6469` — `test(F03): provar atomicidade completa da edicao`; `c7eca5c` — `test(F03): comparar evento integral apos conflito` | red por helpers/formulário ausentes; 8/8 focados e jornada F03 real verde; integração 12/12, lint, typecheck, build e `git diff --check` verdes; `TZ=UTC` materializado no `.env.test` | R03; cobertura comportamentalmente equivalente de UI-EDIT-01/02, UI-PUBLISH-01 e E2E-MANAGE-03 (sem substituir os fixtures/givens canônicos) | Standards 0 / Spec 0 no corretivo final `c7eca5c` | formulário `?edit=1` reutiliza o ISO original; conflito mostra **A capacidade mínima é 3** e o registro Prisma completo permanece idêntico; capacidade/publicação sobrevivem à recarga |
| 18 | Vitrine mínima | concluído | `90b1d12` (pai `0c4a703`) — `feat(F03): exibir vitrine publica`; corretivo `2dcdca6` (pai `90b1d12`) — `fix(F03): ocultar identidade na vitrine` | red por adapter público ausente e regressão red com sessão de proprietário; 3/3 focados, 38/38 web e `npm run gates` verdes no commit inicial; 10/10 E2E focados e `npm run gates` verdes após o corretivo; `code-simplifier` hoistou os formatters e confirmou o escopo; 213/500 linhas produtivas; inspeção visual e `git diff --check` verdes | R02; UI-CATALOG-01/02 | inicial Standards 1 / Spec 1; corretivo funcional Spec 0, com 1 achado documental encerrado nesta auditoria; revisão final da cadeia: 0 achados acionáveis | página `/` força consulta server-side sem cookie e não serializa proprietário, ocupação, estado ou principal autenticado; data/preço/disponibilidade são renderizados em UTC/BRL; testes F02 verificam identidade pelo endpoint de sessão, não por HTML público |
| 19 | Jornadas cross-stack de F03 | concluído | `7e39ca6` (pai `9dd01e4`); `5f67ce8` (pai `7e39ca6`); `2ca934b` (pai `5f67ce8`); `313e6d6` (pai `2ca934b`); `d8a0ac2` (pai `313e6d6`); corretivo PR `131367b` (pai `4211af2`) | execução sequencial pós-review de `npm run gates` verde com 12/12 integração e 21/21 E2E; 9/9 jornadas F03 dedicadas passaram no primeiro fechamento, 5/5 após a jornada de data passada e 3/3 catálogo após a regressão de visitante; lint, typecheck, arquitetura, build, segredo e `git diff --check` verdes | R01/R02/R03/R04; E2E-MANAGE-01/02/03, E2E-ACCESS-01/02, E2E-CATALOG-01/02 | resultados por commit em `review-log-phase-5.md`; cadeia funcional e o corretivo do PR #15 receberam Standards 0 / Spec 0; lacunas documentais e de E2E-MANAGE-02 encerradas | publicação observada após remover o cookie e recarregar `/` como visitante; filtros persistem após reload; data passada atravessa BFF sem persistir; `afterEach` revoga sessões do contexto; reexecuções concorrentes do revisor derrubavam o harness compartilhado, enquanto a execução sequencial final ficou verde |
| 20 | Avaliação e PR | concluído | veredito canônico `eval-report-2026-12-07T00-14-00Z.md` e 19 screenshots com paths relativos; relatórios anteriores preservados como histórico imutável; PR #15 criado | evaluator independente sobre `926ec9a`: `clean`, 49/49 itens, 7/7 ACs, zero falha/bloqueio/manual/skipped; tool `GitHub Copilot evaluator skill`, model `gpt-5.3-codex`; ambiente encerrado; `prd_progress.json` F03=`done` | Coverage Manifest integral | persistência portátil Standards 0 / Spec 0; PR criado após a revisão, com descrição e evidências completas | sem desvio; PR #15 fecha somente steps 18–20 |

| PR15-2 | Textos longos na vitrine | concluído | `dee3e3f` — `fix(F03): conter textos longos na vitrine`; corretivo `1b05bb7` (pai `dee3e3f`) | red mobile: card 2.478px em 390px; `npm run gates` verde com 12/12 integração e 22/22 E2E; lint/typecheck/build/arquitetura/secret scan/runtime verdes | UI-CATALOG-01/02; limites válidos de nome/local da spec | Standards 0 / Spec 0 na cadeia final; thread `discussion_r4824421103` | `overflow-wrap: anywhere` no card; E2E cria nome de 120 e local de 300 caracteres sem espaços, confirma ambos renderizados e nenhum overflow |
| PR14-1 | Correções da revisão do PR #14 | concluído | `9105d15` — `fix(F03): corrigir feedback de UX e teardown`; `107bbe1` — `fix(F03): desativar fallback nominal apos obter ID`; `3393f26` — `docs(F03): registrar correcoes da revisao do PR 14`; `49fc629` — `docs(F03): aguardar publicacao das correcoes do PR 14` | red no E2E ao reter a navegação; jornada focada 1/1 verde, lint/typecheck e `git diff --check` verdes; `npm run gates` verde em 12/12 integração e 17/17 E2E | cobertura comportamentalmente equivalente de UI-CREATE-01, UI-EDIT-01/02 e E2E-MANAGE-01/03, sem substituir fixtures/givens canônicos; comentários `discussion_r4818869749`, `discussion_r4818869767` e `discussion_r4818869786` | cadeia funcional Standards 0 / Spec 0; branch publicada no HEAD `49fc629`; os três threads remotos foram resolvidos | detalhe informa `UTC` explicitamente; POST/PATCH mantêm `pending` após sucesso até navegar; teardown remove pelo UUID e desativa o fallback nominal assim que o ID existe |
| R12-1 | Correção de revisão concorrente | concluído | `87efc08` — `fix(F03): serializar edicoes parciais`; corretivo `328515b` — `fix(F03): exigir transacao para lock` | red por ausência de `findByIdForUpdate` e por fallback fora de transação; 28/28 focados verdes; lint, typecheck, arquitetura, build e `git diff --check` verdes; teste concorrente Prisma materializado | SVC-UPDATE-01; SVC-CAPACITY-01/02; atomicidade de edição parcial | `87efc08`: Standards 1 judgment / Spec 0; `328515b`: Standards 0 / Spec 0 | carga de edição usa `FOR UPDATE` filtrado por evento e proprietário, falha explicitamente fora da Unit of Work; o teste de listagem usa datas distintas em vez de depender da ordem UUID |
| R13-1 | Correções da revisão do PR 13 | concluído | `9bbc4bf` e corretivo `805d4df` | 70/70 focados verdes; lint, typecheck, arquitetura, build, scan de segredos e `git diff --check` verdes | threads `PRRT_kwDOWDNCes7AWLUN`, `PRRT_kwDOWDNCes7AWLUi`, `PRRT_kwDOWDNCes7AWLU0`; SVC-TERMS-03 e API-CREATE/UPDATE/PUBLISH | correção cumulativa Standards 0 / Spec 0 | UUID aceito em maiúsculas é normalizado antes dos locks e queries; termos rejeitam ID inválido antes do Prisma; o mesmo caso de uso de preflight garante 401/403/404 antes do parse de body e é reutilizado pelos casos de uso reais |

## Verificação da fase 4

- Status: steps 13–17 concluídos e revisados; a fase está pronta para PR.
- Branch: `feature/F03-gestao-e-publicacao-de-eventos-fase-04`, baseada em
  `47c92e6` (`master`, PR #13 mergeado).
- Entregas: catálogo público, BFF same-origin, formulário de criação, lista
  real do organizador, detalhe neutro, edição atômica, publicação explícita e
  seed reproduzível com os quatro estados de contrato.
- Gates oficiais: `npm run gates` verde, com Prisma, lint, typecheck,
  arquitetura/dependências/ciclos/exports, build, audit, scan de segredos,
  preparation, delivery, artifacts, smoke/runtime, 12/12 integrações e 17/17
  E2E. As suítes de workspace com PostgreSQL em execução passaram com
  247/247 backend, 37/37 web e 16/16 testes raiz.
- Runtime: o catálogo, criação, URL própria, publicação, listagem, URL alheia,
  mínimo de capacidade, atomicidade integral e recarga persistida foram
  exercitados contra Next.js/Fastify/PostgreSQL reais; o teardown encerrou
  web, API, PostgreSQL, rede e portas.
- Prerequisites: `organizer-a`, `organizer-b`, `participant` e os handles
  `draft-owned-by-a`, `published-owned-by-a`, `published-owned-by-b` e
  `cancelled-owned-by-a` são materializados por seed idempotente; a seed só
  renova `startsAt` vencido e preserva mutações.
- Revisões: todas as correções Standards/Spec estão encerradas no
  `review-log-phase-4.md`; o último diff funcional/corretivo recebeu 0/0. O
  registro não substitui o evaluator final da feature completa.
- Rollback: reverter os commits desta branch remove catálogo/BFF/UI/seed
  fixtures e restaura o probe visual de F02; não há migration nova na fase 4.

## Verificação da fase 3

- Status: implementação dos steps 9–12 concluída e revisada; F03 permanece
  `implementing` porque BFF, UI, catálogo, jornadas browser e avaliação
  canônica pertencem às fases 4–5.
- Branch: `feature/F03-gestao-e-publicacao-de-eventos-fase-03`, baseada em
  `a02d716` (`master`, PR #12 mergeado).
- Steps entregues: publicação explícita, termos atuais imutáveis de compra,
  criação/listagem HTTP e detalhe/edição/publicação HTTP.
- Gates finais da fase: Prisma generate, lint, typecheck, arquitetura completa,
  build backend/web, audit, scan de segredos, preparation, delivery e artifacts
  verdes. Root 16/16 e web 19/19 verdes; backend executou 205 testes verdes e
  22 skipped antes de quatro suites Prisma bloquearem no host.
- Runtime: `npm run gates` chegou ao smoke/runtime, mas Docker não estava
  acessível pelo named pipe `dockerDesktopLinuxEngine`; a integração
  `event-api.spec.ts` também recebeu `ECONNREFUSED 127.0.0.1:4000`. Não há
  claim de execução PostgreSQL/HTTP real neste host.
- Correções do PR #13: os três comentários de revisão foram convertidos em
  regressões focadas. O preflight de mutação antecede Zod, IDs maiúsculos são
  normalizados antes das queries bloqueantes e termos inválidos não acessam o
  Prisma. A política está centralizada e foi reutilizada pelos próprios casos
  de uso; a revisão acumulada final ficou Standards 0 / Spec 0. A execução
  integrada continua bloqueada pelo mesmo runtime ausente.
- Revisões: os boundaries funcionais, corretivos e testes receberam revisor
  Standards/Spec separado e terminaram em 0/0. A revisão cumulativa do PR
  encontrou a ordem papel/ID e o cleanup antecipado; `173dbe7` corrigiu os
  dois pontos. O rastreamento está em `review-log-phase-3.md`; nenhuma
  revisão substitui o `evaluator`.
- Prerequisites: contas de F02 e configuração `.env.test` continuam
  disponíveis. Os eventos fixture/seed e as jornadas browser permanecem para
  fases posteriores; esta fase não os apresenta como conclusão canônica.
- Readiness parcial: SVC-TERMS-01/02/03, publicação e os boundaries privados
  HTTP têm seams públicos; vitrine, BFF, UI/E2E e catálogo continuam fora do
  diff desta fase.
- Desvio de estrutura: o step 10 usa `purchase-event-terms.queries.ts` e
  `PurchaseEventTermsPrismaQueries`, em vez da nomenclatura de gateway da
  spec, porque o boundary é leitura de banco e as regras Clean Architecture
  exigem uma porta Queries específica. O contrato observável foi preservado.
- Regressões: nenhuma observada nos testes executados; runtime integrado ainda
  não pôde ser exercitado por indisponibilidade do Docker.
- Rollback: reverter os commits da fase 3 remove publicação/termos/rotas sem
  migration ou mudança persistente de schema; nenhuma linha de seed F03 foi
  alterada.

## Verificação da fase 2

- Status: implementação da fase 2 pronta para revisão no PR; a validação
  runtime permanece bloqueada por Docker. F03 permanece `implementing` porque
  os boundaries de publicação, HTTP, BFF, UI e avaliação pertencem às fases
  3–5.
- Branch: `feature/F03-gestao-e-publicacao-de-eventos-fase-02`.
- Steps entregues: 5 listagem, 6 detalhe, 7 edição e 8 proteção transacional
  de capacidade. Os quatro commits receberam revisão isolada Standards 0 /
  Spec 0; qualquer observação de capacidade, snapshot ou HTTP foi explicitada
  como pertencente a um step posterior, nunca como conclusão antecipada.
- Documentação de fechamento revisada separadamente: `7dd944e` teve Standards
  0 / Spec 0; sua correção `6ba6e99` também fechou Standards 0 / Spec 0 após
  alinhar o branch e distinguir implementação pronta para revisão de runtime
  ainda bloqueado. O rastreamento completo por hash, pai e diff está em
  `review-log-phase-2.md`, incluindo os boundaries documentais `9e49c31` e o
  corretivo `96fb95b`.
- Gates estáticos: lint raiz, typecheck dos workspaces, arquitetura completa
  (dependências, estrutura, ciclos e exports), build backend/web, scan de
  segredos e `git diff --check` verdes. O build web foi repetido isoladamente
  após a colisão causada por dois `next build` paralelos.
- Testes: backend sem PostgreSQL 162/162, web 19/19 e workspace 2/2 verdes.
  Os focados acumulados cobrem listagem 3/3, detalhe/listagem 7/7, edição
  12/12 e capacidade 20/20 após o corretivo.
- Integração PostgreSQL: os testes reais para filtro por proprietário,
  detalhe neutro e snapshot obsoleto foram materializados, mas não foram
  executados neste host porque Docker/PostgreSQL não está disponível.
  `npm run gates` chegou a lint, typecheck, arquitetura, build, dependências,
  secrets, preparation, delivery e artifacts; parou somente no smoke/runtime
  ao não alcançar a API Docker. O bloqueio é registrado sem claim de runtime.
- Readiness parcial: SVC-OWNERSHIP-01/02, SVC-UPDATE-01 e
  SVC-CAPACITY-01/02 têm seams públicos implementados; HTTP, BFF, browser e
  fixtures/seed do contrato continuam deliberadamente nas fases posteriores.
- Regressões: nenhuma observada nas suítes executadas; os três testes Prisma
  adicionados e o smoke integrado ainda não permitem concluir ausência de
  regressão no PostgreSQL/runtime, devido ao bloqueio de ambiente.
- Rollback: enquanto a fase 2 não for aplicada fora do processo atual, reverter
  os quatro commits retorna aos boundaries da fase 1. Não há migration, seed,
  schema ou estado persistente novo nesta fase.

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
  específicos F03 somam 33/33 de linguagem, 10/10 de criação e 4/4 de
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
- Revisão cumulativa pré-PR: Standards 1 / Spec 2 detectaram os valores acima
  de `INTEGER` aceitos pelos VOs e a antecipação do mapper HTTP. O commit
  `41682bf` rejeita `INT32_MAX + 1` em capacidade/preço e restaura a fase 1 ao
  escopo estritamente de domínio/uso/persistência; a releitura fechou em
  Standards 0 / Spec 0.
- Revisão do PR #11: os comentários pediram o máximo `2147483647` nas
  mensagens públicas de capacidade/preço e corrigiram a contagem dos testes
  de linguagem. Os commits `0c4c6c5` e `0d87dba` atendem os três threads;
  a revisão isolada final ficou Standards 0 / Spec 0 e a suite de linguagem
  permanece em 33/33. A resolução remota permanece pendente até o push desta
  branch e o encerramento dos três threads no GitHub.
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
