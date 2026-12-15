# F05 — Progresso de implementação

## Estado atual

- Status: fase 5 concluída; steps 18–21 encerrados
- Branch: `feature/F05-experiencia-do-participante-fase-05`
- Início: 2026-12-08T17:07:00Z
- Escopo: fase 5 — Verificação integrada e PR
- Baseline: `d430235` (`master`, PR #25 mergeado)
- Dependências: F02, F03 e F04 concluídas na baseline

## Slices auditáveis

| Step | Boundary | Status | Commit | Gates | Contrato/critério | Revisão | Desvios |
|---|---|---|---|---|---|---|---|
| 1 | Diário de implementação | concluído | `d94b870`; correções `2cc56af`, `d362240`, `564c789`, `41fdc55`, `3d0cead`, `2aac1a5`, `acfb6e6`, `9a842ad`, `09bc6f2`, `be167e3`, `e217e9c`, `945ac69`, `68108a2`, `be52a19`, `bf03550`, `1e323c9`, `501a748`, `62bb9db`, `7d69db7`, `11f57fe`, `970b743`, `4588428`, `ad2fc2e`, `0efd44c`, `b4ea3d2`, `33e3f60`, `2eb8442`, `707de04`, `060e99c`, `77873f8`, `b235776`, `a2ed952`, `0c7645f`, `07e1599`, `2e7f852`, `f703722`, `5bb61cb`, `ec30886`, `e00548a`, `4846d40`, `0d98b7a`, `1bbc065`, `eab3793`, `8b72f1d`, `a8633d0`, `70c2ca5`, `9e3aecf`, `ef8a744`, `6efc3f7`, `ddcea0f`, `464d6e3`, `b252efe`, `6a80b9a`, `29f128c`, `02b5e81`, `184fb56`, `e2f7ef9`, `6a346ed` e `89f1790` | red pelo validator ausente e fixture com placeholder; testes focados 20/20, backend 356/356 e web 56/56 em duas execuções verdes; integrações 44/44 em duas execuções; lint, typecheck, arquitetura, build e `git diff --check` verdes; scan de segredos e JSON verde; `code-simplifier` sem alteração; gates repetíveis abaixo de limites de produto | `plan.md` step 1; P-SLICE; sem AC observável próprio | achados intermediários registrados; revisão histórica Standards 0 / Spec 0; correção do PR 0/0 após as quatro ressalvas da Copilot | execução usa branch curta da fase; validador, fixture e comandos de teste são produtivos com scope próprio; arquivos e integrações temporizadas são seriais com timeout operacional, sem alterar asserts |
| 2 | Projeção de ingresso próprio | concluído | `c8372ac`; correção `afcff93` | red pelo DTO/porta ausentes; testes focados 3/3 verdes; lint, typecheck, dependências, estrutura, ciclos, exports, build e `git diff --check` verdes; `code-simplifier` sem alteração; 84/500 linhas produtivas | base de API-MY-TICKETS-01/API-MY-TICKETS-02; DTO sem `participantId`, e-mail, cartão, job ou metadado interno de evento | revisão inicial Standards 2 / Spec 1; re-revisão `afcff93`: Standards 0 / Spec 0 | a porta de listagem evolui a query F04; o leitor de detalhe recebe apenas `getById` via `Pick` |
| 3 | Caso de uso de listagem | concluído | `1e9c09c`; correção `3f5f4d3` | red pelo use case ausente e, na correção, pela fixture fora de ordem; 6/6 focados verdes; lint, typecheck, arquitetura, build e `git diff --check` verdes; `code-simplifier` sem alteração; 49/500 linhas produtivas | API-MY-TICKETS-01/02/03 na autorização pelo principal, papel participante, ordem e DTO sanitizado | revisão inicial Standards 4 / Spec 1; re-revisão `3f5f4d3`: Standards 0 / Spec 0 | a autenticação 401 pertence ao HTTP da fase 2; o use case recebe principal confiável |
| 4 | Query PostgreSQL de posse | concluído | `5d3a4f0`; correções de query/teste `cdbcbc9`, `09bc6f2` e `be167e3` | red por `listByParticipant` ausente; integração real 1/1 e unitários focados 4/4 verdes; `npm run gates` verde com 39/39 integrações e 26/26 E2E; `code-simplifier` sem alteração; 42/500 linhas produtivas | API-MY-TICKETS-01/02 e R09/R13 no filtro de posse, canal web, join, ordem, índice e FKs | revisão histórica do diff `e1d31bf...e217e9c` em dois contextos isolados: Standards 0 / Spec 0; HEAD posterior aguarda revisão externa do PR | a query consome `ix_tickets_participant_created` e os vínculos entregues por F04 sem migration adicional; `09bc6f2`/`be167e3` são transversais ao gate do step 1 |
| 5 | Listagem Fastify | concluído | `299a527`; correção `088f4dd` | red pelo handler ausente; 16/16 testes HTTP verdes; `npm run gates` verde com 39/39 integrações e 26/26 E2E; lint, typecheck, arquitetura, build e `git diff --check` verdes; `code-simplifier` sem alteração; 47/500 linhas produtivas | API-MY-TICKETS-01/03: `401` sem sessão, `403` para papel indevido, `200` sanitizado e coleção vazia sem identidade do cliente | revisão inicial Standards 1 / Spec 1; re-revisão Standards 0 / Spec 0 | autenticação permanece exclusivamente no middleware; o handler pressupõe o principal injetado pela rota protegida |
| 6 | Isolamento de conta | concluído | `c92ed53`; correções `50148a0` e `0aedfe0` | integração real red pela reaplicação consumida do corpo; 3/3 focados verdes e 44/44 integrações; `npm run gates` verde com 26/26 E2E; lint, typecheck, arquitetura, build, scan e `git diff --check` verdes; `code-simplifier` sem alteração; 0/500 linhas produtivas | API-MY-TICKETS-01/02/03 e R13: A recebe todos os próprios em ordem, B não recebe A, parceiro não aparece e visitante/organizador não observam ingressos | revisão da correção de histórico Standards 1 / Spec 0; re-revisão Standards 0 / Spec 0 | o teste filtra os IDs do fixture para provar ordem relativa sem assumir que a conta não possui histórico legítimo anterior |
| 7 | BFF de Meus ingressos | concluído | `830f432`; correção `02bcb87` | red pelo cliente ausente; 8/8 unitários do cliente, 19/19 testes web focados e 2/2 BFF reais verdes; `npm run gates` verde com 44/44 integrações e 26/26 E2E; lint, typecheck, arquitetura, build, scan e `git diff --check` verdes; `code-simplifier` sem alteração; 95/500 linhas produtivas | API-MY-TICKETS-01/03 na origem web: cookie opaco, `401`, `200`, corpo/lista conhecida, forma sanitizada e ausência de URL/token interno | revisão inicial Standards 1 / Spec 0; correção Copilot Standards 0 / Spec 0 | o Route Handler genérico já provia o repasse seguro; a integração cria e limpa ingresso próprio conhecido, impedindo sucesso por lista sempre vazia |
| 8 | BFF de compra | concluído | `b676792`; correção `dbbf2d7` | red ao aceitar `202 confirmed`; 25/25 testes web focados e integração BFF 1/1 verdes; `npm run gates` verde com 44/44 integrações e 26/26 E2E; lint, typecheck, arquitetura, build, scan e `git diff --check` verdes; `code-simplifier` sem alteração; 13/500 linhas produtivas | API-PURCHASE-01/02/03: somente cartão no payload, identidade pela sessão, exatamente `202 pending`, `409 sold_out`, `404 event_not_available`, status/corpo opacos e sem URL interna | Standards 0; Spec 1 por rastreabilidade; correção Copilot Standards 0 / Spec 0 | o cliente reutiliza F04, rejeita `200`/`201`, estados diferentes de `pending` ou `checkedIn=true`, sem recriar autorização, reserva ou sold out |
| 9 | Cartões de evento publicados | concluído | `45abed0`; correções `70272f0`; auditorias `cd1cad7`, `8f90eec`, `4605430`, `fe69ff0`, `284bc49`, `b30ebcd`, `ae02722`, `7f38405`, `c657060` e `e003b60` | red pela resposta com `ownerEmail`/`occupiedSeats`; adapter focado 3/3 verde; lint, typecheck, dependências, estrutura, ciclos, exports, build via runtime, browser e `git diff --check` verdes; scan de segredos vazio; `code-simplifier` sem alteração; 34/500 linhas produtivas | API-CATALOG-01/UI-STORE-01: somente projeção pública com nome, início, local, preço e disponibilidade; metadados internos e `participantId` descartados antes do cliente | revisão inicial Standards 1 / Spec 0; cobertura audit-only corrigida e testada em `c657060`; re-revisão final Standards 0 / Spec 0 | a validação estreita também rejeita snapshots públicos com shape inválido como `502 invalid_backend_response` |
| 10 | Jornada de visitante | concluído | `e921186`; correções `96d2206`, `a35e2d4` e `0554b1e`; auditorias `deb4d0b`, `5eb29fa` e `5d42011` | red pelo helper `authenticationPath` ausente; 11/11 testes web e 1/1 E2E da jornada verdes; lint, typecheck, build via runtime, browser, scan de segredos e `git diff --check` verdes; `code-simplifier` sem alteração; 22/500 linhas produtivas | UI-STORE-02/E2E-VISITOR-01: CTA entra em login/cadastro, mantém destino de fragmento, retorna ao evento após autenticação, não envia compra e exclui draft/cancelado antes/depois | revisão inicial Standards 1 / Spec 0; re-revisão e isolamento de estado Standards 0 / Spec 0 | o destino é local e o E2E cadastra/limpa conta própria para não depender da conta seed |
| 11 | Compra pendente | concluído | `24a83c6`; correções `1493e02`, `9da74ce`, `adf9785`, `eaadcd9`, `d2bc6ae`, `0554b1e`, `244bbda`, `70272f0`, `7f68fd5` e `c2d8d80`; auditorias `e465ffc`, `03a4ed7`, `3610520`, `67db056` e `5a1ad83` | red por rótulo minúsculo e resposta perdida sem consulta; 56/56 testes web e 12/12 E2E de compra verdes; lint, typecheck, build via runtime, browser, scan de segredos e `git diff --check` verdes; `code-simplifier` sem alteração; 72/500 linhas produtivas | UI-PURCHASE-01/02 e UI-NETWORK-01: bloqueio durante envio; `202 pending` mostra **Pendente**, evento, código e preço pago, limpa o campo e omite o cartão completo/`participantId`; cartão inválido mostra **Cartão inválido**, deixa o campo vazio e nenhum ingresso; `401` e `404` têm navegação segura; recuperação usa somente a coleção autorizada; consulta opcional não bloqueia POST; resposta perdida não fabrica estado e instrui exatamente **Consulte ou recarregue Meus ingressos.** | revisões intermediárias com correções de recuperação; revisão final Standards 0 / Spec 0 | sem idempotency key em F04, a consulta pós-falha informa existência sem associar candidato ou depender de relógio/snapshot concorrente |
| 12 | Evento esgotado | concluído | `4b6527d`; correções `8ae5d90`, `0554b1e`, `244bbda`, `70272f0` e `c2d8d80`; auditorias `e4f7209` e `5d42011` | red porque o estado não tinha live region estável e o teste simulava 409; 56/56 testes web e 12/12 E2E de compra verdes; lint, typecheck, build via runtime, browser, scan de segredos e `git diff --check` verdes; `code-simplifier` sem alteração; 76/500 linhas produtivas | UI-STORE-03/UI-PURCHASE-03/E2E-SOLD-OUT-01: snapshot zerado e `409 sold_out` real convergem para o texto exato **Ingressos esgotados**, live region persistente e sem CTA; ingresso histórico recuperado pela coleção pode coexistir, mas nunca recebe **Tentar outro cartão** em sold out e a tentativa 409 não cria ingresso adicional | revisão inicial Standards 2 / Spec 2; re-revisão Standards 0 / Spec 0 | a corrida altera coerentemente a reserva ativa e `occupied_seats` depois do snapshot; o POST atravessa BFF e backend reais |
| 13 | Página autenticada | concluído | `ae1bdf5`; correções `2edb9dc`, `6f608e6` e auditoria `70253ed` | red pelo adapter server ausente; 15/15 testes focados, 59/59 testes web, lint, typecheck, build, `git diff --check`, E2E da rota protegida/estado vazio e browser real verdes | UI-TICKETS-02/UI-TICKETS-03: visitante retorna ao login, participante acessa `/my-tickets`, lista vazia não fabrica ingressos e sessão expirada redireciona sem renderizar coleção | revisão final Standards 0 / Spec 0 após correções de rastreabilidade e isolamento do E2E | o dado inicial vem do backend via cookie somente no servidor; `loading.tsx` e `error.tsx` mantêm o estado visual sem inferir ingressos |
| 14 | Cards e rótulos de ingresso | concluído | `481a28e`; correção `556eaf4`; auditoria `9175e3c` | red pelo presenter ausente; 6/6 presenter, 65/65 testes web, 2/2 E2E, lint, typecheck, build, browser, secret scan e `git diff --check` verdes | UI-TICKETS-01/UI-TICKETS-03: cards mostram evento, início, local, status legível, preço histórico, data de compra e código de todos os ingressos próprios | revisão final Standards 0 / Spec 0 após centralização do presenter e do audit | o adapter mantém status desconhecido estável e todo horário é renderizado em UTC |
| 15 | Código copiável | concluído | `970e88f`; correções `65035e0`, `8c03ea4` e auditoria `c24a0da` | red pelo botão ausente no E2E; 2/2 componentes, 67/67 testes web, cópia por teclado, clipboard integral, feedback e falha com seleção manual exercitados no browser | UI-COPY-01/E2E-COPY-01: botão acessível copia o código, mantém o texto visível e direciona o teclado ao fallback selecionado quando a API falha | revisão final Standards 0 / Spec 0 após fallback focado, teste de componente e audit | a leitura manual usa input readonly selecionável, sem URL, storage ou transformação do código |
| 16 | Reload de status | concluído | `36612b1`; correção `a239ec6`; auditoria `bbef2ab` | prova inicial passou com fixture sintética; revisão exigiu fluxo real, então compra com final `0001`, observa worker persistido e recarrega `/my-tickets` com isolamento | API-RELOAD-01/UI-TICKETS-03/E2E-RELOAD-01: snapshot inicial pendente é substituído por confirmado após worker, mantendo `ticketId`/código e ocultando ingresso alheio | revisão final Standards 0 / Spec 0 após uso do fluxo real do worker | o teste não altera status diretamente e depende da decisão real do job de F04 |
| 17 | Falha sem estado fabricado | concluído | `a884f70`; auditorias `bad92e7`, `2126ad0` e `aa2b5e0`; correção PR #25 `a7a8eed` | red pela saída de navegação ausente; 67/67 testes web, 3/3 E2E de erros e navegação SPA, lint, typecheck, build via runtime, scan e `git diff --check` verdes | UI-NETWORK-01/UI-PURCHASE-03/E2E-NETWORK-01: resposta perdida, sold out conhecido e corrida `409` não criam status ou ingresso local; cartão limpo; retry recarrega a página; navegação ida/volta reconsulta snapshot | revisão final Standards 0 / Spec 0; correções dos 3 comentários Copilot sem achados adicionais | a reconciliação permanece consulta-only; a ação “Abrir Meus ingressos” observa a fonte persistida sem reemitir compra e asserts de isolamento localizam cards por ID |
| 18 | Jornadas cross-stack de vitrine | concluído | `dbae892`; auditoria `929e4fe` e correções `e11a24d`, `4d69bc9`, `c4ce19b`, `72d6cd2`, `ad9ca7c`, `d1941ca` | 4/4 Playwright focados verdes com browser, BFF, Fastify, PostgreSQL e worker reais; `validate-f05-progress.mjs`, `git diff --check` e teste do diário verdes | E2E-VISITOR-01, E2E-PARTICIPANT-01, E2E-PARTICIPANT-02 e E2E-SOLD-OUT-01: catálogo publicável, login seguro, `202 pending` com cartão `0001` e sold out | revisão final de `d1941ca`: Standards 0 / Spec 0; auditoria fechada em `929e4fe`; correções anteriores em `e11a24d`, `4d69bc9`, `c4ce19b`, `72d6cd2` e `ad9ca7c`; reload e rede observados incidentalmente serão aceitos no step 19 | sem alteração de produção; a execução focada restringe-se aos quatro seams públicos do step 18; o validador ganhou scopes auditáveis para 18–21 |
| 19 | Jornadas cross-stack de ingressos | concluído | `0219389`; auditoria `f7a55d3`; correções `d90bd78`, `7de6d60`, `974c301`, `cf2d620`, `02f6408`, `c3d3229`, `2dbe250`, `e4416ca` | 6/6 Playwright focados verdes com browser, BFF, Fastify, PostgreSQL e worker reais; Node 24.20.0, Playwright 1.57.0, `validate-f05-progress.mjs`, `git diff --check` e teste do diário verdes | UI-TICKETS-01/02/03, UI-COPY-01, UI-NETWORK-01 e E2E-RELOAD-01, E2E-ISOLATION-01, E2E-COPY-01, E2E-NETWORK-01: vazio protegido, detalhes próprios, clipboard/fallback, confirmação persistida iniciando no snapshot `pending` e concluindo até 5 s, reload no mínimo após 5 s, isolamento e falha sem estado fabricado | revisão final de `f7a55d3`: Standards 0 / Spec 0; as correções anteriores fecharam timing/ledger e o timestamp foi corrigido no audit. A sugestão de aceitar status após 5 s foi recusada por violar contrato | sem status alterado diretamente; a resposta perdida já havia persistido a compra, mas a UI não inferiu seu resultado; confirmação posterior ao limite continua falhando |
| 20 | Simplificação, gates e avaliação | concluído | `e0991aa`; correções `8101d37`, `ff49cfd`, `ae21acd`, `7405faa`, `6b36ce6`, `7de030e`, `868bfb4`, `1209bd8`, `1efeff3`, `92a236a`, `136477c`, `ac88a41`, `abbebdc`, `5ffd337`, `3907bb0`, `6b9b435`, `f70cdc2`, `be04fb9`, `3d6f87b`, `b5e6a1d`, `606cbdc`, `e1c6a13`, `65f4600`; auditorias `e383419`, `5f05f92`, `0b75954`, `119bd0a`, `00421af`, `329e830` | code-simplifier sem alteração; `npm run gates` final verde com Prisma, lint, typecheck, arquitetura, build, dependências, secrets, runtime, 48/48 integrações e 38/38 E2E; evaluator canônico `clean` | Persistent state, Configuration e todos os itens/ACs do Coverage Manifest; fixtures A/B, job `0001`, recompra com ingresso restaurado, sold out e scan integral de logs PII | revisão final de `f70cdc2`: Standards 0 / Spec 0; `e383419` fechou os artefatos, `5f05f92`–`6b9b435` endureceram integridade, `3d6f87b` preserva bytes e `65f4600` protege stop/start do worker com revisão 0/0 | relatório `eval-report-2026-12-09T16-29-45Z.md`: clean, 28 PASS, 0 FAIL/BLOCKED e 8/8 ACs verificadas |
| 21 | PR de integração | concluído | `a361fc2`, `878e100`, `f0e2ffd`, `a43027f`, `be04fb9`, `3d6f87b`, `b5e6a1d`, `606cbdc`, `e1c6a13`, `65f4600`, `dc7d9c6`, `793700b`, `1265ffe`, `647ea38` | PR #26 publicado; revisão Copilot solicitada uma única vez; CI `gates` final verde; checksum portável e stop/start do worker corrigidos | plan step 21; PR para `master`; comentários lidos, corrigidos e threads resolvidos na mesma branch | preparação e correções CI/lifecycle Standards 0 / Spec 0; `647ea38` encerra a evidência final dos dois comentários resolvidos | review threads encerrados sem nova solicitação; PR permanece aberto aguardando integração humana |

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
- O step 7 usa somente `/api/me/tickets` na origem web e copia para tipos
  públicos estritos, descartando qualquer campo privado anexado pelo upstream.
- O step 8 consome a resposta canônica de F04 e prova no BFF os status
  `202`, `409` e `404` sem expor Fastify, cartão, token ou identidade interna.
- O step 9 remove campos internos anexados pelo upstream antes de o snapshot
  chegar à página; o navegador confirmou os eventos públicos, preço, local,
  disponibilidade e ausência dos rótulos de draft/cancelado.
- O step 10 usa o fragmento estável do card na URL local de retorno e o E2E
  prova que login/cadastro não emitem `POST .../purchases`.
- O step 11 não antecipa a consulta de reconciliação ao envio da compra. Quando
  a resposta é perdida, uma consulta explícita informa apenas a existência de
  ingressos registrados sem inventar associação, status, código ou vínculo.
- O step 12 prova sold out pelo snapshot e por uma reserva concorrente coerente:
  a resposta real é `409 {"error":"sold_out"}`, o cartão desaparece e a live
  region mantém somente a mensagem exata.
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
- Nenhum conhecido ao iniciar a fase 3.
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

## Verificação da fase 3

- Step 9 implementado com teste vermelho pela projeção anexada, seguido por
  teste verde, browser real e build do runtime.
- Steps 9–12 encerrados com revisão isolada; a fase está pronta para abertura
  do PR.
- `npm run gates` final verde: Prisma, lint, typecheck, arquitetura,
  build, auditoria, preparação/entrega/artefatos, dependências e scan de
  segredos; runtime real; 44/44 integrações e 35/35 E2E em execução
  ininterrupta com a configuração determinística final.

## Verificação da fase 4

- Step 13 entrega `/my-tickets` como Server Component dinâmico, protegido pelo
principal resolvido de F02. O visitante retorna ao login e a coleção só é
carregada por sessão de participante no servidor.
- O estado vazio, loading e erro não inferem posse ou status; todos mantêm a
próxima observação ancorada em uma nova leitura da coleção autorizada.

## Verificação da fase 5

- Step 18: a suíte focada `participant-storefront` + `ticket-purchase`
  terminou 4/4 verde em 12,6 s. O navegador observou catálogo público,
  retorno seguro após login, compra com cartão final `0001`, confirmação
  `pending` e resposta `409 sold_out`. Reload, worker, rede e isolamento também
  aparecem nos arquivos de regressão, mas são incidentais e terão aceite
  canônico no step 19.
- Step 19: a suíte focada `participant-tickets` + cenários de
  `ticket-purchase` terminou 6/6 verde em 19,0 s. O navegador observou login
  e estado vazio, detalhes próprios, cópia integral/fallback, worker real
  persistindo `confirmed` dentro de 5 s desde `pending`, reload após o prazo sem troca de código/ID,
  isolamento entre contas e falha de rede sem estado local fabricado.
- Step 20: após simplificação e correções dos prerequisitos, os gates oficiais
  encerraram verdes com 48/48 integrações e 38/38 E2E. A avaliação canônica
  final marcou 28/28 itens e 8/8 ACs como verificados. As revisões finais
  Standards/Spec 0/0 dos steps 18, 19 e 20 estão vinculadas respectivamente a
  `d1941ca`, `f7a55d3` e `f70cdc2`.

## Reavaliação de identidade do avaliador (2026-12-15)

- Motivo: a correção do desafio apontou que os relatórios anteriores não
  registravam ferramenta e modelo do avaliador. Os relatórios antigos foram
  preservados sem edição.
- Novo relatório: [`eval-report-2026-12-15T16-47-15Z.md`](eval-report-2026-12-15T16-47-15Z.md), contexto
  independente (Claude Code, subagente com a skill `evaluator`, modelo
  `claude-opus-5-5`), commit avaliado `baae642`.
- Veredito: `clean`, 28/28 itens PASS e 8/8 ACs verificados.
  Inclui baseline visual de todos os itens UI/E2E (30 screenshots).
- Revisão do PR #38 reprovou `eval-report-2026-12-15T16-47-15Z.md`: ele
  registrava o número completo do cartão de teste, contrariando o PRD
  ("o número completo do cartão não aparece em ... relatórios"). Como nunca
  chegou à `master`, foi removido da árvore sem edição e permanece no
  histórico do Git no commit `83908f8`.
- Reavaliação: [`eval-report-2026-12-15T17-15-44Z.md`](eval-report-2026-12-15T17-15-44Z.md),
  mesmo avaliador independente (Claude Code, `claude-opus-5-5`), commit
  avaliado `83908f8`, `clean` com 28/28 itens e 8/8 ACs. Cartão mascarado
  (`4000********0001`); busca por sequências de 13 a 19 dígitos no relatório
  retornou zero ocorrências. É o relatório de referência de F05.
