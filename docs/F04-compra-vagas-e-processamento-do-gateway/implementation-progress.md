# F04 — Progresso de implementação

## Estado atual

- Status: avaliação limpa; PR da fase 5 pendente
- Branch: `feature/F04-compra-vagas-e-processamento-do-gateway-fase-05`
- Início: 2026-12-07T12:22:59Z
- Escopo: feature completa — steps 1–23; fase 5 — verificação integrada e integração
- Baseline: `d9e0da8` (`master`, PR #20 mergeado)
- Dependências: F01, F02 e F03 concluídas na baseline

## Slices auditáveis

| Step | Boundary | Status | Commit | Gates | Contrato/critério | Revisão | Desvios |
|---|---|---|---|---|---|---|---|
| 1 | Diário de implementação | concluído | `164f24a`; correções `434b31e` e `5d99ad3` | JSON parseado; Markdown inspecionado; `git diff --check` e scan de segredos verdes | `plan.md` step 1; P-SLICE; sem AC observável próprio | final Standards 0 / Spec 0 | desvio aprovado: a branch literal do plano está ocupada por outro worktree; esta execução usa sufixo de fase |
| 2 | Linguagem de ingresso | concluído | `948b8cd`; correção `6db88be` | red por módulos/VO faltantes; 45/45 focados verdes; lint, typecheck, arquitetura, build e `git diff --check` verdes; 403/500 linhas produtivas cumulativas | base de SVC-RESERVE-01, SVC-VALIDATION-01, SVC-HISTORY-01 e erros públicos de reserva; linguagem de status/canal dos demais itens | final Standards 0 / Spec 0 em `6db88be` | preço histórico pertence ao domínio de ticket; contato existe somente no canal partner; web não inventa contato por corpo |
| 3 | Contextos de reserva | concluído | `b8842f0` | red no typecheck por boundary ausente; 2/2 focados e 47/47 ticket verdes; lint, typecheck, arquitetura, build e `git diff --check` verdes; 23/500 linhas produtivas | SVC-RESERVE-01; identidade web e contato partner sem duplicar o boundary comum | Standards 0 / Spec 0 | `reserve-ticket.input.ts` é admitido pelo gate estrutural como contrato de domínio discriminado |
| 4 | Sanitização de cartão | concluído | `477859c` | red por VO ausente; 8/8 focados verdes; lint, typecheck, arquitetura, build e `git diff --check` verdes; 28/500 linhas produtivas | SVC-VALIDATION-01 e SVC-PRIVACY-01 no boundary sensível | Standards 0 / Spec 0 | somente o sufixo tem getter; o número completo usa campo privado ECMAScript e serialização falha explicitamente |
| 5 | Saída de ingresso | concluído | `b1a5c85`; correções `ed100af` e `cb5843f` | red por DTO/query/use case ausentes e regressão com campos extras; 3/3 focados e 58/58 ticket verdes; lint, typecheck, arquitetura, build e `git diff --check` verdes; 75/500 linhas produtivas cumulativas | API-WEB-01 e API-OBSERVE-01 no shape sanitizado; SVC-HISTORY-01 no snapshot de preço; preparação F05/F06/F07 | final Standards 0 / Spec 0 | query retorna snapshot serializável; a entidade e a resposta só copiam campos permitidos, nunca propriedades extras |
| PR16-1 | Correção ortográfica da revisão | concluído | `907e1f4` | Markdown inspecionado; `git diff --check` e scan de segredos verdes | registro documental de SVC-RESERVE-01; thread `discussion_r4826481249` | revisão pós-commit de `907e1f4` em dois contextos isolados: Standards 0 / Spec 0 antes desta auditoria | troca isolada de `discrimado` por `discriminado`, sem alteração de comportamento |
| 6 | Migração de ingressos | concluído | `cf58788`; correções `5c00bdc` e `7cb791a` | red por tabela/colunas inexistentes; 2/2 integração PostgreSQL verdes após migração; Prisma generate/validate, lint, typecheck, arquitetura, build e `git diff --check` verdes | estrutura persistente de SVC-RESERVE-01 e SVC-HISTORY-01 | primeira revisão: Standards 2 / Spec 1; correções revisadas com Standards 0 / Spec 0 | `buyer_email` permanece nulo na web para preservar a identidade exclusiva já fechada na fase 1; parceiro continua sendo o único contexto com contato persistido |
| 7 | Evolução dos jobs | concluído | `1d1eb8f`; correção `b76f2d7`; auditorias `7722220`, `224f46b`; provas `3f65097`, `e1e0bb9` | `1d1eb8f`: red; depois `vitest` 3/3, lint, typecheck, arquitetura e build verdes; `b76f2d7`/`3f65097`/`e1e0bb9`: `vitest` 4/4, lint, typecheck, dependências/estrutura/ciclos/exports, build e `git diff --check` verdes | vínculo único e recuperável de SVC-RESERVE-01, WRK-RECOVERY-01 e WRK-PARALLELISM-01 | primeira revisão: Standards 3 / Spec 0; cadeia corrigida até re-revisão final Standards 0 / Spec 0 | jobs genéricos podem existir sem vínculo ou compartilhar ticket com um único job de pagamento; o índice integral da FK cobre ambos sem scan global |
| 8 | Reserva transacional | concluído | `7f74f49`; correção `e933c2a`; auditoria `3bffc2a` | red pelo use case/repositorio ausentes; 2/2 unitários e 1/1 integração PostgreSQL verdes com ticket+job, lock, reconciliação, snapshot e rollback; lint, typecheck, arquitetura, build e `git diff --check` verdes | SVC-RESERVE-01, SVC-VALIDATION-01, SVC-PRIVACY-01 e SVC-HISTORY-01 | primeira revisão: Standards 2 / Spec 1; cadeia revisada até Standards 0 / Spec 0 | a serialização usa o estado persistido `published`; `cancelled_at` de texto antigo não existe em F03 |
| 9 | Conflito sold out | concluído | `b5193b2`; auditoria `562ad93` | red por `ReservationConflictError`; depois 2/2 testes de reserva, lint, typecheck, dependências/estrutura/ciclos/exports, build e `git diff --check` verdes; nenhum ticket/job parcial e ocupação preservada | SVC-RESERVE-02, API-WEB-03, API-PROBE-03 e E2E-PURCHASE-02 no boundary comum | primeira revisão: Standards 1 documental / Spec 0; re-revisão final Standards 0 / Spec 0 | `sold_out` aparece somente quando contagem e contador reconciliados atingem capacidade |
| 10 | Persistência de histórico | concluído | `8403d1e`; correção `3bfc95a` | red por `findById`/mapper inexistentes; 3/3 integrações, lint, typecheck, arquitetura, build e `git diff --check` verdes, provando preço antigo imutável, novo snapshot e códigos distintos | SVC-HISTORY-01, API-OBSERVE-01 e E2E-HISTORY-01 | primeira revisão: Standards 2 / Spec 0; re-revisão final Standards 0 / Spec 0 | o repository reidrata o agregado sem acoplar a leitura ao preço atual do evento |
| 11 | Concorrência de vagas | concluído | `7404d0e`; correção `f2bf0f1` | 1/1 primeira execução e 3/3 repetições verdes; duas rodadas com 30 reservas, 5 aceites `pending`, 25 `SoldOutError`, códigos distintos, 5 tickets/jobs e ocupação 5; lint, typecheck e `git diff --check` verdes | SVC-RESERVE-02 | primeira revisão: Standards 2 / Spec 1; re-revisão de `f2bf0f1`: Spec 0 e achado documental corrigido em commit seguinte | teste usa dois eventos novos no banco real; probe/HTTP/E2E concorrente permanece nas fases seguintes |
| 12 | Integração do gateway | concluído | `a44b54c`; correção `1d2672d` | red no typecheck pelo boundary F04 ausente; 6/6 focados, lint, typecheck, arquitetura, build, fixture JSON e `git diff --check` verdes | base técnica de WRK-GATEWAY-01 a WRK-GATEWAY-05 e WRK-PRIVACY-01; aplicação aos tickets permanece nos steps 14–15 | re-revisão: Standards 0 / Spec 0 após correção documental e da fixture | o gateway F01 permanece estruturalmente compatível; o contrato do sufixo mantém `string` porque payload e limites externos da spec o fixam como quatro dígitos serializáveis |
| 13 | Claim paralelo persistido | concluído | `dd5f65d` | red no typecheck pelo worker sem processador substituível/paralelismo; 1/1 worker e 4/4 integração PostgreSQL, lint, typecheck, arquitetura, build e `git diff --check` verdes | WRK-PARALLELISM-01 e WRK-RECOVERY-01 na infraestrutura de claim/worker | Standards 0 / Spec 0 | o consumidor F04 ainda não é composto no runtime; a transição atômica dos steps 14–15 precede essa composição para evitar conclusão sem efeito |
| 14 | Aprovação idempotente | concluído | `745657a`; correção `eb9e411` | red pelo caso de uso de decisão ausente; 5/5 focados e 3/3 integração PostgreSQL, lint, typecheck, arquitetura, build e `git diff --check` verdes | WRK-IDEMPOTENCE-01 e WRK-IDEMPOTENCE-03 para aprovações/estados terminais | re-revisão: Standards 0 / Spec 0 | o boundary desta etapa aceita somente a decisão de aprovação; a recusa será acrescentada no step 15 com liberação atômica |
| 15 | Recusa e liberação | concluído | `0eb6dbb`; correção `17c0255` | red pelo tipo de decisão sem `declined`; 7/7 focados e 4/4 integração PostgreSQL, lint, typecheck, arquitetura, build e `git diff --check` verdes | WRK-IDEMPOTENCE-02, WRK-IDEMPOTENCE-03 e SVC-RESERVE-03 | re-revisão: Standards 0 / Spec 0 | a transação recusa o ticket e decrementa a ocupação sob a mesma unidade; inconsistência sem vaga lança erro para rollback/retry |
| 16 | Recuperação de falhas | concluído | `25fad79`; correção `e060f53` | red no caso de uso F04 e na sanitização do erro do worker; 9/9 focados e 30/30 integrações, lint, typecheck, arquitetura, build e `git diff --check` verdes | WRK-RECOVERY-01, WRK-PRIVACY-01 e idempotência após reexecução | re-revisão: Standards 0 / Spec 0 | o main agora compõe workers F01 e F04 separados; a fila real aplica a decisão antes de completar e falhas reprogramam sem alterar ticket |
| 17 | Timings do desafio | concluído | `e49e176`; correções `ef3f00c` e `9ac50dc` | red com 4 loops porque o quinto curto terminou em 6359 ms; após paralelismo 8 e deadline desde `job.createdAt`, 15/15 focados e 3/3 runtime verdes | WRK-GATEWAY-01 a WRK-GATEWAY-05, WRK-PARALLELISM-01 | re-revisão final: Standards 0 / Spec 0 | `0003/0004` permanecem longos enquanto `0001/0002/outro` terminam dentro de 2–5 s; a espera desconta fila e reserva 1,5 s para poll/persistência |
| PR19 | Correções da revisão da fase 3 | concluído | `5203745`; correção `4ba8bbb` | red no timestamp ausente do job e no conflito da ocupação in-memory; 11/11 focados, 8/8 integrações direcionadas e gates finais verdes | WRK-GATEWAY-01 a WRK-GATEWAY-05, WRK-IDEMPOTENCE-02 e SVC-RESERVE-03 | revisão final: Standards 0 / Spec 0 | job recebe `createdAt` do ticket após o lock; ocupação in-memory é compartilhada por evento e libera vaga somente na primeira recusa |
| 18 | Compra web HTTP | concluído | `be90048`; correções `bf70860`, `46df4c7` e `9f0669d` | red pelo handler/rota F04 ausentes; 8/8 focados, 2/2 integrações HTTP/PostgreSQL e 3/3 com fixture concorrente verdes; `npm run gates` reexecutado após `9f0669d` com 34/34 integrações e 22/22 E2E; `git diff --check` verde; `code-simplifier` sem alteração; 127/500 linhas produtivas tocadas | API-WEB-01 a API-WEB-05; SVC-RESERVE-01 no boundary web | re-revisão global isolada de `be90048^...9f0669d`: Standards 0 / Spec 0 | a identidade do participante é extraída do principal confiável; campos adicionais de identidade no corpo são ignorados; integração real prova ticket+job antes de `202` e ausência de estado parcial |
| 19 | BFF same-origin | concluído | `61ecaff`; correção `63bc912` | red pelo cliente `ticket-api` ausente; 15/15 focados verdes; `npm run gates` reexecutado após a correção com 35/35 integrações e 22/22 E2E; `git diff --check` e scan de segredos verdes; `code-simplifier` sem alteração; 112/500 linhas produtivas | E2E-FOUNDATION-01 e API-WEB-01 a API-WEB-04 no boundary web/BFF | re-revisão de `61ecaff^...63bc912`: Standards 0 / Spec 0 | cliente envia somente pela origem web e devolve DTO mínimo; falhas JSON e HTTP usam `TicketApiError`; proxy preserva cookie/status/corpo sem ecoar detalhe interno |
| 20 | Probe de preparação | concluído | `c22e575`; correção `4cd495f` | red por handlers/rotas do probe ausentes; 20/20 focados verdes; `npm run gates` reexecutado após a correção com 37/37 integrações e 22/22 E2E; `git diff --check` e scan de segredos verdes; `code-simplifier` sem alteração; dentro do limite de 500 linhas produtivas | API-PROBE-01 a API-PROBE-05 e API-OBSERVE-01; preparação F06 | re-revisão de `c22e575^...4cd495f`: Standards 0 / Spec 0 | probe parceiro e observação existem somente fora de produção pela flag; duas rodadas de 30 POSTs produzem 5/25 e canal partner não cria usuário |
| 21 | Compra na vitrine | concluído | `6ff254d`; correções `4d5517b` e `695423c` | red por formulário/CTA ausentes; 45/45 unitários web e 3/3 Playwright verdes; `npm run gates` reexecutado após a segunda correção com 37/37 integrações e 25/25 E2E; `git diff --check` e scan de segredos verdes; `code-simplifier` aplicado; 489/500 linhas produtivas tocadas | UI-PURCHASE-01 a UI-PURCHASE-03 e E2E-PURCHASE-01/E2E-PURCHASE-02; atualização F03→F04 na vitrine | re-revisão de `6ff254d^...695423c`: Standards 0 / Spec 0 | recuperação usa endpoint web autenticado, bloqueia compra enquanto restaura, mantém bloqueio após falha transiente com retry e rejeita ticket de outro evento; storage não transforma sucesso em falha |
| 22 | Observabilidade sem PII | concluído | `db5bf4d`; correção `107b261` | red por política de redação ausente; serialização Pino real cobre raiz, payload e `job.payload`; integração inspeciona ticket, job, resposta e logs Docker; `npm run gates` reexecutado com 38/38 integrações e 25/25 E2E; `git diff --check` e scan de segredos verdes; `code-simplifier` sem alteração; dentro do limite de 500 linhas produtivas | SVC-PRIVACY-01, WRK-PRIVACY-01, API-WEB-01, UI-PURCHASE-03 e E2E-PRIVACY-01 | re-revisão de `db5bf4d^...107b261`: Standards 0 / Spec 0 | Pino redige cartão/sufixo em raiz, request, payload e job; workers mantêm somente IDs/estado e a prova integrada procura o número completo em todas as observações persistidas |
| PR20 | Correções da revisão da fase 4 | concluído | `aa8201b` | `npm run gates` reexecutado com 38/38 integrações e 26/26 E2E; teste de `409` passou isoladamente; testes do BFF são idempotentes; retry após `declined` passou no Playwright; trace desabilitado no arquivo que manipula cartão | E2E-PRIVACY-01, API-WEB-03, UI-PURCHASE-01 e fluxo de recusa/reload | re-revisão isolada de `aa8201b^...aa8201b`: Standards 0 / Spec 0 | tests `trace: off`; retry de cartão recusado preserva o resumo e libera nova compra; fixtures ficam independentes entre casos |
| 23 | Avaliação e PR | avaliação concluída; PR aberto | `7000e9c`; `3e149b9`; `b78f971`; `0bfc53b`; `541ece7`; `68496a4`; `8b610ad`; `c3ae974`; `2382707`; `79bf51d`; `1237bfb`; `d478f74`; `adc247f`; `b953441` | red da integração de seed com handles ausentes; green em 7/7 integrações focadas; evaluator inicial: 16 PASS, 0 FAIL, 24 BLOCKED; evaluator final: 40/40 itens PASS e 13/13 ACs verified; gates oficiais finais: 38/38 integrações e 26/26 E2E; lint, typecheck, arquitetura, build e `git diff --check` verdes; ativação confirmou 5/5 jobs elegíveis e recentes em schema isolado | todos os prerequisites persistentes de F04 e Coverage Manifest completo | revisão inicial: Standards 3 / Spec 2; re-revisões corrigidas até a prova serializada e repetida antes/depois da seed; PR #21 recebeu 2 comentários do Copilot, ambos corrigidos, revisados e resolvidos, sem nova solicitação de revisão | seed padrão preserva compras; reset explícito restaura fixtures; jobs ficam dormentes até `prisma:seed:f04-payment-jobs`, que ativa os cinco timestamps no mesmo instante |

## Evidências de validação

- O diário cobre slices, commits, gates, IDs de contrato/critério, revisão e
  desvios. O step 1 ainda não possui AC observável próprio; sua rastreabilidade
  é o próprio `plan.md`.
- O estado de F04 em `docs/prd_progress.json` percorreu `pending`,
  `implementing` e `done`; as demais features permaneceram inalteradas.
- O step 6 materializa somente `tickets` e suas constraints de
  identidade/estado/preço; a evolução dos jobs permanece no step 7.
- O step 7 adiciona ao job opcionalmente vinculado o lease, o timestamp de
  conclusão do gateway e a unicidade por ticket somente para pagamentos.
- O step 8 fecha o boundary de serviço no PostgreSQL: lock do evento, contagem
  reconciliada, incremento, ingresso e job no mesmo commit.
- A prontidão intermediária foi preliminar até a avaliação canônica final; o
  relatório limpo do step 23 substitui esse sinal e encerra a cobertura do
  contrato.
- Step 12 explicita a porta F04 no domínio de ticket e materializa a tabela
  sanitizada dos cinco finais, sem cartões completos.
- Step 13 mantém claims `SKIP LOCKED`, transporta o `ticketId`, cria loops
  concorrentes configuráveis e preserva lease/retry; um job longo não bloqueia
  o loop que reivindica o seguinte.
- Step 14 condiciona a confirmação a `pending` tanto no domínio/in-memory
  quanto no `UPDATE ... WHERE status='pending'` Prisma; reexecuções concorrentes
  produzem um único efeito e não alteram ocupação ou estados terminais.
- Step 15 aplica a recusa no agregado, transiciona o ticket e libera exatamente
  uma vaga na mesma transação; duas recusas concorrentes têm somente uma
  vencedora e uma nova reserva volta a ser aceita.
- Step 16 valida `kind`, `ticketId` e payload de apenas quatro dígitos antes do
  gateway, aplica a decisão, registra `gateway_completed_at` no completion,
  redige cartões de erros e recupera jobs por lease/backoff sem tocar no ticket
  quando o gateway falha.
- Step 17 cria os cinco jobs no runtime padrão e mede a diferença entre
  `created_at` e `gateway_completed_at`: dois longos ficam em 30–40 s, três
  curtos em 2–5 s, e um curto termina antes dos longos sem bloquear a fila.
- Step 18 registra a compra em `POST /api/events/:eventId/purchases`,
  autoriza somente participantes, exige origem permitida e cartão de 16
  dígitos, encaminha apenas o ID do principal da sessão e preserva os erros
  estáveis `invalid_request`, `event_not_available` e `sold_out`.
- A correção de revisão do step 18 faz a autorização seguir o contrato
  assíncrono dos casos de uso e comprova pelo serviço real que `202` já deixou
  ticket, job e ocupação duráveis, enquanto `409`/`404` não criam estado parcial.
- Step 19 cria o cliente sanitizado de compra e prova o proxy BFF real com
  sessão HttpOnly, resposta `202`, conflito `409`, ticket/job persistidos e sem
  URL do backend ou cartão na resposta observável.
- A correção arquitetural final publica no domínio o snapshot do principal e
  remove da autorização de compra a dependência de DTO do caso de uso de sessão.
- Step 20 fecha por configuração os endpoints de compra parceiro e observação
  de ingresso: parceiro recebe contato sem identidade, shape inválido precede
  evento, sold out é 409, evento indisponível é 404 e o resumo não expõe PII,
  sufixo ou job.
- Step 21 integra a compra ao card público: participantes recebem formulário,
  status `pendente/confirmado`, código e preço; falha de cartão limpa o campo;
  sem vaga a ação some e aparece exatamente **Ingressos esgotados**. A recarga
  recupera somente o ticket ID do `localStorage`, nunca o cartão.
- A correção da revisão adiciona `GET /api/tickets/:ticketId` autenticado, filtra
  por participante no PostgreSQL, chaveia storage por conta/evento, bloqueia
  submissão durante a restauração e mantém a compra bem-sucedida se storage não
  estiver disponível; o Playwright libera a requisição por sinal explícito.
- Step 22 fixa a redação de `cardNumber`/`cardSuffix` nos serializadores Fastify
  e comprova que o cartão completo não aparece em ticket, payload do job,
  resposta BFF ou logs Docker após uma compra real.
- Correções do PR #20: o E2E que recebe cartão desabilita tracing para não
  persistir o PAN em artefatos de falha; um ticket `declined` oferece
  explicitamente `Tentar outro cartão`; e os cenários HTTP/BFF preparam e
  limpam fixtures próprios, permitindo execução isolada por nome.
- A primeira avaliação canônica de F04 (`eval-report-2026-12-08T13-51-41Z`)
  permaneceu sem falhas comportamentais, mas bloqueou 24/40 itens porque os
  handles persistentes do contrato não eram produzidos pela seed.
- A correção do step 23 materializa IDs determinísticos para os 12 handles
  ausentes, seus oito tickets e jobs; uma segunda execução da seed remove
  compras descartáveis dos eventos F04 e restaura a ocupação declarada.
- Jobs pendentes de seed usam `availableAt` futuro para não serem consumidos
  entre o startup e o preflight. O comando
  `npm run prisma:seed:f04-payment-jobs --workspace @catraca/backend` reexecuta
  a seed em modo ativo, restaurando `createdAt` e `availableAt` no mesmo instante
  antes de o worker iniciar os cinco exercícios temporais.
- Correção do PR #21 `discussion_r4843611180`: a seed padrão passou a preservar
  compras e ocupação dos eventos F04 em volume existente. A limpeza fica restrita
  aos comandos opt-in `prisma:reset:f04-fixtures` e
  `prisma:seed:f04-payment-jobs`; a integração prova preservação no startup e
  reconciliação somente no reset explícito.
- Correção do PR #21 `discussion_r4843873422`: jobs dormentes usam
  `availableAt=9999-12-31`, inclusive ao reaplicar a seed sobre volume existente;
  somente o comando explícito de ativação os traz para `now()`, sem vencimento
  automático em 24 horas. A ativação é provada em schema PostgreSQL efêmero,
  para os cinco jobs, com `PrismaPg({ schema })`, cleanup independente e
  timestamps iguais entre ticket, job e `availableAt`.
- A avaliação canônica final `eval-report-2026-12-08T15-21-13Z.md` terminou
  `clean`, com 40/40 itens PASS, 13/13 critérios verificados e teardown limpo.
  `prd_progress.json` foi movido para `done` somente por esse contexto
  independente.

## Verificação da fase 4 (steps 18–22)

- Status: fase 4 integrada no PR #20; a avaliação integrada do step 23 concluiu
  a feature F04 com status `done`. Resta somente abrir e revisar o PR da fase 5.
- Gates finais: `npm run gates` verde com lint, typecheck, arquitetura, build,
  audit, segredos, preparation/delivery/artifacts, smoke/runtime, 38/38
  integrações e 26/26 E2E, com teardown limpo.
- Os boundaries HTTP, BFF, probes e vitrine foram exercitados com PostgreSQL,
  worker, Fastify, Next.js e Playwright reais; a compra chega como `pending` e
  a observação autenticada recupera o estado pós-gateway por reload.
- PII: número completo de cartão e sufixo são redigidos do logging; ticket, job,
  respostas, HTML/DOM e logs integrados foram inspecionados sem o cartão completo.

## Bloqueios e soft-fails

- A suíte backend completa executou 230 testes verdes e 23 skipped, mas quatro
  suites Prisma não alcançaram setup porque PostgreSQL não está acessível em
  `127.0.0.1:5433`. O teste focado do domínio passou integralmente; o bloqueio é
  ambiental e anterior ao comportamento deste slice.

## Pendências

- Não há pendência de revisão nos steps 1–5 da fase 1.
- A fase 3 terminou com revisão Standards 0 / Spec 0 em todos os steps e sem
  achado pendente.

## Verificação da fase 1

- Status: fase concluída preliminarmente e pronta para PR; a feature F04
  permanece `implementing` porque fases 2–5 ainda não foram executadas.
- Gates oficiais: `npm run gates` verde em 2026-12-07, com Prisma, lint,
  typecheck, dependências/estrutura/ciclos/exports, build, audit, secret scan,
  preparation/delivery/artifacts, smoke/runtime, 12/12 integrações e 22/22 E2E.
- Runtime: o harness completo subiu PostgreSQL, Fastify e Next.js, executou as
  suítes cross-stack e encerrou containers, rede e portas sem resíduos.
- Revisões: todos os dez commits e correções dos cinco steps foram revisados
  isoladamente; as cadeias funcionais e documentais finais estão Standards
  0 / Spec 0.
- Prontidão: a linguagem, os contextos, a privacidade do cartão e a saída
  sanitizada estão prontas para consumo pelas fases posteriores. Esta evidência
  é preliminar e não substitui o evaluator canônico da feature completa.
- As fases 2–5 da feature F04 ainda não foram iniciadas; não devem ser
  confundidas com os steps 2–5 concluídos nesta fase 1.
- A fase 2 foi iniciada após o merge do PR #16, começando pelo step 6.

## Verificação da fase 2 (steps 6–11)

- Status: fase 2 concluída preliminarmente e pronta para PR; as fases 3–5
  permanecem pendentes.
- `npm run gates` verde após o step 11: Prisma, lint, typecheck backend/web,
  dependências/estrutura/ciclos/exports, build, audit, secret scan,
  preparation/delivery/artifacts, smoke/runtime, 23/23 integrações e 22/22 E2E.
- PostgreSQL comprovou migrações de ingressos/jobs, vínculo único, lease e
  recuperação, reserva transacional, sold out sem estado parcial e snapshot
  histórico após alteração do preço do evento.
- Revisões: todos os commits funcionais dos steps 6–10 terminaram com
  Standards 0 / Spec 0 após as correções registradas; o diário contém hashes,
  gates, itens, correções e desvios.
- Revisão global: o boundary de reserva foi separado do `TicketRepository`
  canônico (`findById`/`save`/`delete`) e ganhou contraparte in-memory
  substituível, sem importar infra diretamente no teste do use case. A revisão
  global posterior a `793d7ac` terminou com Standards 0 / Spec 0.
- Re-revisão arquitetural final: disponibilidade, reconciliação,
  sold-out e a sequência ticket/job passaram para o use case sob
  `UnitOfWork`; adapters Prisma/in-memory expõem somente capacidades
  transacionais estreitas. O commit `86e551b` foi re-revisado com Standards 0 /
  Spec 0.
- Bloqueio do revisor do PR #17 corrigido: `claimNext` usa
  `lease_expires_at`, recupera jobs legados por `locked_at`, renova o lease no
  claim e limpa-o em complete/fail. `0628061` foi revisado com Standards 0 /
  Spec 0; a integração PostgreSQL passa 2/2.
- Após o step 11, `npm run gates` foi repetido integralmente: Prisma,
  lint/typecheck/architecture/build/audit/secrets, 23/23 integrações e 22/22
  E2E verdes, com teardown limpo.

## Verificação preliminar da fase 3 (steps 12–17)

- Status: fase 3 concluída preliminarmente com revisão e gates finais verdes;
  aguarda somente o PR desta fase. As fases 4–5 permanecem pendentes.
- Gateway F04 recebe somente o sufixo, produz os cinco resultados oficiais e
  rejeita material com 16 dígitos ou payload adicional.
- Worker persistido usa claims `SKIP LOCKED`, lease e paralelismo 8; aprovações
  e recusas são condicionais e idempotentes, e a recusa libera vaga na mesma
  transação.
- Falhas inesperadas mantêm ticket `pending`, incrementam tentativa, limpam
  lease e reprogramam com erro sanitizado; lease expirado é retomado.
- Gates finais em 2026-12-07: Prisma, lint, typecheck, arquitetura, build,
  audit, segredos, preparation/delivery/artifacts, 32/32 integrações e 22/22
  E2E verdes, com teardown limpo.
- Runtime real comprovou `0001/0002/outro` em 2–5 s e `0003/0004` em 30–40 s,
  além da conclusão curta enquanto jobs longos continuam em processamento.

## Correções da revisão do PR #19

- Thread `r4833016910`: o job recebe explicitamente o `createdAt` do ticket e
  usa o mesmo marco em `available_at`; a integração segura o lock do evento por
  1,25 s e comprova que ambos os marcos começam somente depois da espera.
- Thread `r4833016978`: ticket e reserva compartilham um mapa de ocupação
  in-memory por evento; a primeira recusa libera uma vaga, reexecuções não
  liberam de novo e o mesmo repositório suporta eventos independentes.
- Commits da correção: `5203745` e `4ba8bbb`; revisões isoladas posteriores aos
  respectivos HEADs terminaram Standards 0 / Spec 0.
- O `updated_at` da entrada F04 foi renovado porque houve correção auditável;
  o `status` permanece `implementing`, pois as fases 4–5 ainda não foram
  entregues.

## Correções da revisão do PR #17

- Thread `r4829163790`: o worker legado continua responsável somente por jobs
  diferentes de `process_payment`; o consumidor de pagamentos é selecionado
  explicitamente e pode usar o mesmo claim/lease sem atravessar a fila legada.
- Thread `r4829163912`: a reserva in-memory compartilha o armazenamento real
  dos tickets e conta somente `pending`/`confirmed`, preservando a detecção de
  divergência entre contador e persistência.
- Thread `r4829164000`: fixtures de recuperação usam jobs `process_payment`,
  selecionados apenas pelo consumidor de teste; o worker legado não disputa
  essas linhas, e o cenário passou 3/3 execuções consecutivas com o stack ativo.
- A sugestão de selecionar `process_payment` no worker já composto em
  `main.ts` foi recusada como correção desta revisão: isso restauraria o
  consumo precoce descrito em `r4829163790`. O consumidor real de pagamentos
  será composto na fase 3; até lá os jobs permanecem pendentes e recuperáveis.
- Prontidão: SVC-RESERVE-01, SVC-RESERVE-02 e SVC-RESERVE-04,
  SVC-VALIDATION-01, SVC-PRIVACY-01 e
  SVC-HISTORY-01 estão preparados no boundary persistido. A verificação
  concorrente 5/25 foi exercitada no step 11; HTTP, worker/UI e a feature
  completa pertencem às fases seguintes e ao evaluator final.

## Reavaliação de identidade do avaliador (2026-12-15)

- Motivo: a correção do desafio apontou que os relatórios anteriores não
  registravam ferramenta e modelo do avaliador. Os relatórios antigos foram
  preservados sem edição.
- Novo relatório: [`eval-report-2026-12-15T16-47-35Z.md`](eval-report-2026-12-15T16-47-35Z.md), contexto
  independente (Claude Code, subagente com a skill `evaluator`, modelo
  `claude-opus-5-5`), commit avaliado `baae642`.
- Veredito: `clean`, 40/40 itens PASS e 13/13 ACs verificados.
  A rajada R07 (duas rodadas, 30 compras, lotação 5) deu 5 `202` e 25 `409
  sold_out` por API, BFF e caso de uso.
