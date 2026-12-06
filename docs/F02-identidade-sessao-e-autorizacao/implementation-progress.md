# F02 — Progresso de implementação

## Estado atual

- Status: concluída
- Branch: `feature/F02-fase-05-verificacao-integracao`
- Início: 2026-12-03T20:51:04Z
- Escopo: fase 5 — verificação e integração

## Slices auditáveis

### Step 1 — Diário de implementação

- Resultado: estrutura auditável criada.
- Commit inicial:
  `16a77493023fe024865c5ced4bd029b33ed810ab`.
- Gates: `git diff --check`, parse JSON e markdownlint; resultados
  e comandos por boundary estão em `review-log-step-1.md`.
- Critério: `plan.md` step 1 e P-SLICE.
- Revisão: achados e disposições estão em
  `review-log-step-1.md`; a correção mais recente é revisada antes
  de iniciar o step 2.
- Desvio: o projeto não define um validador Markdown oficial.

### Step 2 — Linguagem e identidade

- Status: concluído; review final em
  `346d50dd0b84d9e48e8c7274cff7092492139537`
  com Standards 0 / Spec 0 registrados em
  `review-log-phase-1.md`.
- Commit: `feat(F02): modelar identidade confiável do usuário`.
- Gates iniciais: teste focado 6/6; gate final do boundary: 10/10;
  typecheck, lint, arquitetura, build e
  `git diff --check` verdes.
- Contrato: API-REGISTER-01 e API-REGISTER-02.
- Itens: domínio normaliza e valida nome/e-mail, valida senha,
  fixa participante na criação, restaura papel persistido e impede
  serialização da entidade.
- Desvios: `role.ts` da spec foi nomeado `role.vo.ts`; a entidade
  usa `create`, exigidos pelo gate de arquitetura do repositório.
- Revisão Standards: remover DTO público do domínio e adicionar
  igualdade aos VOs.
- Revisão Spec: contar caracteres Unicode por code point nos limites
  de nome e senha e cobrir 2/120/121 e 8/128/129 por code point;
  correção aplicada e retestada (10 testes).

### Step 3 — Cadastro de participante

- Status: concluído; review final em
  `57d75974596d118e07ce0bda5e09ded6f5755894`
  com Standards 0 / Spec 0 registrados em
  `review-log-phase-1.md`.
- Commit: `feat(F02): cadastrar participante sem promoção de papel`.
- Gates iniciais: teste focado 3/3; gate final do boundary: 4/4;
  typecheck, lint, arquitetura, build e
  `git diff --check` verdes.
- Contrato: API-REGISTER-01, API-REGISTER-02 e API-REGISTER-04.
- Seams: duplicidade normalizada, papel ignorado e falha de hash sem
  persistência parcial.
- Desvio: a porta de hash foi introduzida neste step porque o caso
  de uso depende dela; o adapter Argon2 permanece no step 4.
- Revisão Spec: papel extra não promove o agregado; a resposta
  `422` de shape permanece no handler HTTP.
- Revisão Standards: senha validada antes do hash; shape saiu do
  use case e a tradução real de corrida única ficou no step 5.

### Step 4 — Hash adaptativo de senha

- Status: concluído; review final em
  `59b5987034f0f66d9c62754f14d6a8b99313a23a`
  com Standards 0 / Spec 0 registrados em
  `review-log-phase-1.md`.
- Commit: `feat(F02): implementar hash adaptativo de senha`.
- Gates iniciais: teste focado 2/2; gate final do boundary: 5/5;
  typecheck, lint, arquitetura, build e
  `git diff --check` verdes.
- Contrato: API-REGISTER-01, API-LOGIN-02 e E2E-SECURITY-01.
- Seams: hash Argon2id não contém plaintext, senha válida verifica,
  senha diferente ou hash malformado falha como credencial falsa e
  parâmetros são injetados.
- Revisão Standards/Spec: validar PHC Argon2id antes da chamada
  nativa, rejeitar variantes e converter somente hash malformado em
  `false`; base64 canônico, ranges e relação `m >= 8 * p` são
  verificados sem mascarar erros operacionais.

### Step 5 — Persistência de usuários

- Status: concluído; review final em
  `25c0131a82341aa1eabd351ec1a8e50817d187e5`
  com Standards 0 / Spec 0 registrados em
  `review-log-phase-1.md`.
- Commit: `feat(F02): persistir identidade com Prisma`.
- Gates: 3 testes Prisma + 1 teste in-memory; typecheck, lint,
  arquitetura, build e `git diff --check` verdes.
- Contrato: E2E-FOUNDATION-01, E2E-FOUNDATION-02 e
  E2E-FOUNDATION-03.
- Seams: round-trip, busca normalizada, conflito de e-mail único e
  delete; adapters Prisma/in-memory obedecem ao mesmo contrato.
- Desvio: o schema F01 já continha colunas/constraint necessárias;
  nenhuma migration duplicada foi criada nesta etapa.
- Correção PR #6: teste Prisma deriva a conexão de `config.databaseUrl`,
  cria banco exclusivo por execução, cria nele a tabela compatível,
  limpa somente IDs próprios e remove o banco ao final; execução
  concorrente usa namespaces PostgreSQL distintos.

### Step 6 — Modelo de sessão

- Status: concluído; revisão Standards/Spec obrigatória após o commit
  deste slice.
- Commit: `feat(F02): modelar ciclo de vida de sessões opacas`.
- Gates: teste comportamental em red por módulos ausentes, depois 7/7
  em green; typecheck e gates completos do backend no commit.
- Contrato: SVC-SESSION-01, SVC-SESSION-02, SVC-SESSION-03.
- Seams: ciclo absoluto de expiração, revogação idempotente,
  ausência de material secreto na serialização e token SHA-256
  derivado do valor opaco.
- Desvio: o relógio é recebido pelo boundary de criação/verificação
  para tornar expiração determinística sem introduzir uma porta extra.
- Correção de revisão
  `1a508f8dd2df60d2206ffe5e64652e15551d8035`: sessão não pode estar
  ativa antes da criação; revogação prévia à criação é rejeitada e os
  estados ausente, expirado e revogado têm erros de sessão neutros
  `401`. Gates: 10 testes focados, lint, typecheck, arquitetura,
  build e `git diff --check` verdes. Releitura Spec: 0 achados;
  releitura Standards: metadados desta correção incompletos na primeira
  tentativa. O commit documental
  `4b8c440` recebeu Standards 1 / Spec 0 e foi corrigido pelo boundary
  documental atual; este boundary deve receber revisão limpa antes do
  step 7.

### Step 7 — Migração de sessões

- Status: concluído; revisão Standards/Spec obrigatória após o commit.
- Commit: `feat(F02): persistir sessões opacas com Prisma`.
- Gates: red por adapter ausente; 4 testes de integração Prisma/PostgreSQL
  verdes, migração aplicada em banco local e gates completos do backend.
- Contrato: SVC-SESSION-01, SVC-SESSION-02 e SVC-SESSION-03.
- Seams: round-trip por hash, revogação persistida, cascade do usuário,
  constraints e índices do SQL real; nenhuma coluna de token bruto.
- Desvio: o índice parcial de expiração é declarado na migração real
  e representado pelo índice Prisma equivalente para manter o client
  sem drift funcional. Revisão detectou que o Prisma não representa
  índices parciais; a declaração foi removida do schema e o SQL real
  passou a ser validado pela definição `WHERE`.

### Step 8 — Criação atômica de conta e sessão

- Status: concluído; revisão Standards/Spec obrigatória após o commit.
- Commit: `feat(F02): criar conta e sessão em transação única`.
- Gates: red pelo caso de uso sem sessão; 8 testes focados verdes,
  incluindo commit e rollback no PostgreSQL real; gates completos.
- Contrato: API-REGISTER-01, API-REGISTER-04 e E2E-FOUNDATION-01.
- Seams: cadastro devolve token opaco ao boundary, persiste usuário e
  sessão dentro do mesmo `UnitOfWork`, reverte ambos em falha e mantém
  apenas hash no estado persistido.
- Desvio: o TTL passou a configuração validada
  `SESSION_TTL_SECONDS`, com default de 604800 segundos e `.env.test`
  explícito.

### Step 9 — Resolução de sessão

- Status: concluído; revisão Standards/Spec obrigatória após o commit.
- Commit: `feat(F02): resolver principal por sessão opaca`.
- Gates: red pelo caso de uso ausente; 5 testes focados verdes e
  gates completos.
- Contrato: SVC-SESSION-01, SVC-SESSION-02 e SVC-SESSION-03.
- Seams: token é derivado em hash antes do lookup, sessão ativa resolve
  principal público, e token desconhecido/expirado/revogado/órfão
  devolve ausência sem segunda revogação ou dados sensíveis.
- Desvio: `IdentityPrincipal` ficou em `domain/authorization`; o gate
  arquitetural exige `identity-principal.vo.ts` em vez de
  `identity.principal.ts` descrito na spec. Correção de revisão:
  o VO recebe somente dados públicos estreitos, sem importar a entidade
  `User`, e expõe `value`/`equals`.

### Step 10 — Autenticação e revogação

- Status: concluído; revisão Standards/Spec obrigatória após o commit.
- Commit: `feat(F02): autenticar e revogar sessões opacas`.
- Gates: red pelos casos de uso ausentes; 16 testes focados verdes,
  incluindo Argon2 dummy, rotação, revogação condicional e PostgreSQL.
- Contrato: API-LOGIN-01, API-LOGIN-02, API-LOGOUT-01,
  SVC-SESSION-01, SVC-SESSION-02 e SVC-SESSION-03.
- Seams: e-mail inexistente e senha incorreta têm erro público idêntico
  e custo Argon2 comparável; login rotaciona sessão anterior na
  transação; logout desconhecido/repetido não produz segundo efeito.
- Desvio: o adapter de senha recebeu `verifyDummy` para manter o hash
  fictício adaptativo dentro da porta, sem segredo/configuração
  adicional no caso de uso. O gate estrutural exigiu
  `revoke-session.dto.ts` além do arquivo de caso de uso listado.
- Correção de revisão: `Argon2PasswordGateway.create` pré-calcula o hash
  dummy antes do aceite de requisições; `verifyDummy` executa somente
  uma comparação e o teste impede hash lazy no cold path.

### Step 11 — Rotas de identidade

- Status: concluído; revisão Standards/Spec obrigatória após o commit.
- Commit: `feat(F02): expor boundary HTTP de identidade`.
- Gates: 4 testes Fastify `inject()` verdes; suíte backend 74/74,
  lint, typecheck, arquitetura, build e `git diff --check` verdes.
- Contrato: API-REGISTER-01, API-REGISTER-02, API-REGISTER-03,
  API-LOGIN-01, API-LOGIN-02, API-SESSION-01, API-SESSION-02 e
  API-LOGOUT-01 no boundary HTTP.
- Seams: status, corpo público, cookie opaco, revogação idempotente,
  rejeição de papel cliente e erro Zod sanitizado.
- Desvio: o helper de cookie já foi introduzido neste step para evitar
  duplicação entre quatro handlers; a parametrização e a defesa de
  origem serão endurecidas nos steps 12–13.
- Revisão: a ser executada em contexto separado sobre `HEAD^...HEAD`.
- Revisão inicial: Standards 0; Spec pediu prova HTTP explícita para
  sessão ausente/inválida. Origem inválida permaneceu no step 13, como
  delimitado pelo plano, e os arquivos de progresso confirmados no diff.
  Correção aplicada com teste parametrizado de `401 unauthenticated`,
  sem perfil; boundary documental ainda aguarda revisão final 0/0.
- Releitura cumulativa: Standards 0; Spec confirmou a sessão inválida
  e pediu cobertura explícita dos atributos do cookie, shape inválido
  sem persistência, equivalência de credenciais e logout idempotente
  com sessão posterior negada. Os testes do boundary foram ampliados
  para esses quatro contratos; nova revisão final permanece pendente.
- Revisão Standards final detectou duplicação de nome/TTL do cookie.
  O transporte agora recebe ambos de configuração pelo composition
  root; testes usam as opções explicitamente e aguardam nova releitura.
- Releitura seguinte: Spec pediu que a matriz HTTP nomeasse
  separadamente token desconhecido, sessão expirada e revogada. As três
  entradas agora exercitam o mesmo resultado neutro do use case e
  aguardam revisão final 0/0.

### Step 12 — Middleware de sessão

- Status: concluído; revisão Standards/Spec obrigatória após o commit.
- Commit: `feat(F02): autenticar requisições por sessão`.
- Gates: red pelo módulo ausente; 13 testes focados verdes, suíte
  backend 84/84, lint, typecheck, arquitetura, build e
  `git diff --check` verdes.
- Contrato: API-SESSION-01, API-SESSION-02 e SVC-SESSION-01/02/03.
- Seams: rota protegida resolve somente o cookie, popula principal no
  request server-side e interrompe a chamada antes do handler.
- Desvio: a rota marcou `requiresAuthentication`, mantendo o middleware
  desacoplado de Fastify e reutilizável por recursos protegidos futuros.
- Revisão: a ser executada em contexto isolado sobre `HEAD^...HEAD`.
- Revisão inicial: Standards e Spec encontraram o middleware opcional
  permitia rota protegida mal configurada até a primeira requisição.
  O bootstrap agora falha imediatamente se houver rota autenticada sem
  dependência; o fluxo autenticado continua devolvendo `401` para
  cookie ausente ou inválido.
- Revisão final acumulada: Standards 0; Spec sem achado funcional,
  com esta correção documental das evidências antes do step 13.

### Step 13 — Cookies e origem

- Status: concluído; revisão Standards/Spec obrigatória após o commit.
- Commit: `feat(F02): proteger origem e cookie de sessão`.
- Gates: red pelo middleware ausente; 17 testes focados verdes; suíte
  backend 93/93, lint, typecheck, arquitetura, build e
  `git diff --check` verdes.
- Contrato: API-ORIGIN-01, API-REGISTER-01, API-LOGIN-01,
  API-SESSION-01 e API-LOGOUT-01.
- Seams: origem permitida, ausente, host/scheme/porta divergentes;
  handler da mutação não é chamado e nenhum cookie é emitido em 403.
- Decisão: `Secure` deriva da origem web HTTPS; o ambiente local HTTP
  mantém os demais atributos sem marcar o cookie indisponível.
- Revisão: a ser executada em contexto isolado sobre `HEAD^...HEAD`.
- Revisão inicial: Standards pediu centralizar atributos comuns entre
  criação e expiração; Spec pediu provar registro e logout, além de
  login, sem mutação sob origem externa. O helper foi deduplicado e os
  três endpoints agora compartilham a evidência de 403 pré-handler.

### Step 14 — BFF de autenticação

- Status: concluído; revisão Standards/Spec obrigatória após o commit.
- Commit: `feat(F02): encapsular autenticação no BFF`.
- Gates: red por redirecionamento interno vazado; 3 testes BFF verdes,
  suíte web 4/4, lint, typecheck, build, `git diff --check` e harness
  completo verdes.
- Contrato: API-SESSION-01, E2E-SESSION-01 e E2E-SECURITY-01 no boundary
  servidor same-origin.
- Seams: cookie e `Origin` encaminhados somente entre browser/web/
  backend, status/corpo/`Set-Cookie` preservados, headers de identidade
  do cliente descartados e redirect interno reduzido a URL local.
- Desvio: a fachada catch-all existente foi mantida; o endurecimento
  ficou na sanitização de redirect e na prova explícita da allowlist.
- Revisão: a ser executada em contexto isolado sobre `HEAD^...HEAD`.
- Revisão inicial: Standards 0; Spec pediu runtime real. O Compose passou
  a fornecer `WEB_BASE_URL` ao backend; `POST /api/auth/register` via
  origem web retornou 201 com `Set-Cookie` e `GET /api/auth/session`
  retornou 200 com o mesmo principal. A inspeção browser permanece no
  step 21, sem apresentar este smoke como E2E.
- Revisão final Standards detectou redirect externo ainda permitido.
  O BFF agora aceita somente redirects para origem web ou backend
  interno, reescreve ambos para caminho local e devolve 502 sanitizado
  para destino externo.
- Revisão acumulada identificou `//host` protocol-relative dentro da
  origem local. O caminho reescrito agora deve começar por uma única
  barra; o bypass recebe 502 e ganhou teste de regressão.

### Step 15 — Erros HTTP sanitizados

- Status: concluído; revisão Standards/Spec obrigatória após o commit.
- Commit: `test(F02): provar sanitização dos erros HTTP`.
- Gates: 12 testes de mapeamento verdes; suíte backend 100/100, lint,
  typecheck, arquitetura, build e `git diff --check` verdes.
- Contrato: API-REGISTER-03/04, API-LOGIN-02, API-SESSION-02,
  API-LOGOUT-01, API-ORIGIN-01 e comportamento `internal_error`.
- Seams: status/código estável, campos Zod, ausência da mensagem interna,
  token, senha, detalhes de persistência e stack no corpo.
- Desvio: o tratamento produtivo foi introduzido junto do boundary nos
  steps 11/13; este step fecha a matriz regressiva central sem duplicar
  implementação de erros.
- Revisão: a ser executada em contexto isolado sobre `HEAD^...HEAD`.
- Revisão inicial: Standards 0; Spec pediu prova explícita da ausência
  de token, senha, detalhes, stack e SQL no JSON serializado. O teste
  de 500 agora afirma cada marcador além da igualdade do corpo.

### Step 16 — Política papel e proprietário

- Status: concluído após correção de evidência; revisão final
  Standards/Spec do boundary deve encerrar em 0/0.
- Commit: `69d12e3920dca0054b190d5f470f1188ba13715b`
  (`feat(F02): aplicar política de proprietário`), filho de
  `0e39f7de1b537f74df64195bfeaad77f45717d35`.
- Contrato: SVC-ACCESS-01, SVC-ACCESS-02 e SVC-ACCESS-03.
- Seams: proprietário organizador autorizado; organizador alheio,
  participante e visitante recusados com erro `forbidden` neutro.
- Itens: política de domínio reutilizável, erro de acesso sem detalhes
  e caso de uso que recebe somente principal público e `ownerId`
  proveniente de fonte confiável.
- Gates: teste focado em vermelho pelo módulo ausente e 4/4 em verde;
  `npm run gates` verde, incluindo lint, typecheck, arquitetura, build,
  dependências, segredos, smoke/runtime e 3/3 E2E; `git diff --check`
  e a inspeção de padrões sensíveis verdes.
- Revisão inicial: Standards 1, Spec 0. Standards exigiu hash, pai e
  evidência explícita dos gates; a correção documental deste boundary
  registra os dados antes da releitura final.
- Desvio: o principal público é convertido para `IdentityPrincipal` no
  caso de uso, preservando a mesma fronteira tipada já usada no HTTP.
  O gate estrutural exige o sufixo `.gateway.ts`, portanto a política
  descrita como `event-ownership.authorizer.ts` foi nomeada
  `event-ownership.gateway.ts`.

### Step 17 — Preparation Pattern de autorização

- Status: concluído; revisão final Standards 0 / Spec 0.
- Commit: `db02717e3e0c3610b04af7eed7e84a30f0b93bb1`
  (`feat(F02): expor probe fechado de autorização`), filho de
  `87d519e96e87bd7b73568c247ff740ff58502ea2`.
- Correção: `90be1f63b9cc668e3a14770f695e8108d3da31d1`
  (`fix(F02): usar IDs confiáveis no probe de autorização`).
- Contrato: API-RESOURCE-01, API-RESOURCE-02, API-RESOURCE-03,
  API-RESOURCE-04 e API-RESOURCE-05.
- Seams: listagem contém somente o recurso próprio; URL alheia e
  inexistente devolvem a mesma resposta `404 not_found`; participante
  recebe `403 forbidden`; visitante recebe `401 unauthenticated`.
- Itens: fixture F02 A/B, policy reutilizada pelo boundary, rotas
  protegidas, configuração fail-closed em produção e fixture montada
  somente pelo Compose de teste/desenvolvimento. Listagem, propriedade
  e mascaramento de `404` vivem no caso de uso de leitura; o handler
  apenas adapta HTTP.
- TDD: integração em vermelho pelo handler ausente; 4/4 HTTP verdes
  e 7/7 de configuração verdes.
- Gates: `npm run gates` verde, incluindo lint, typecheck, arquitetura,
  build, dependências, segredos, smoke/runtime e 3/3 E2E.
- Runtime real: organizador A fez login, listou somente
  `f02-resource-a` e recebeu `404 not_found` para o recurso B.
- `git diff --check` e o scan de padrões sensíveis ficaram verdes.
- Decisão: o fixture associa o recurso ao e-mail normalizado da seed;
  o composition root resolve esse e-mail para o UUID persistido antes
  de construir o probe, de modo que a autorização compara os IDs reais.
- Desvio de empacotamento: o fixture não entra na imagem final; o
  Compose de teste/desenvolvimento o monta somente como leitura.
- Revisão inicial: Standards 0, Spec 2. Spec exigiu autorização por
  UUID persistido e impediu copiar o fixture para a imagem final.
  A correção resolve os e-mails do fixture para IDs confiáveis no
  composition root, não altera o principal e troca a cópia Docker por
  bind mount de leitura no Compose. Testes 4/4, lint, typecheck,
  arquitetura, build, runtime e `npm run gates` foram repetidos verdes.
- Releitura final: Standards 1, Spec 0. Standards identificou decisão
  de propriedade ainda presente no handler. A correção extraiu o
  caso de uso `ReadF02AuthorizationResourcesUseCase`; 4/4 integração,
  lint, typecheck, arquitetura, build e runtime real foram repetidos
  verdes antes do novo boundary documental.
- Correção estrutural:
  `e477fce29e4311436d30b4d371b57dd353a3edbf`
  (`fix(F02): centralizar autorização do probe no caso de uso`).
- Revisão final acumulada: Standards 0 / Spec 0 sobre os commits do
  boundary; comandos, rondas e evidência estão em
  `review-log-phase-4.md`; nenhum achado pendente.

### Step 18 — Formulários de cadastro e login

- Status: concluído; revisão final Standards 0 / Spec 0.
- Commit: `93c30a54c966416c8dc1a8891dcd5670a61318e7`
  (`feat(F02): criar formulários de identidade`).
- Contrato: UI-REGISTER-01, UI-REGISTER-02, UI-LOGIN-01,
  UI-LOGIN-02 e UI-LOGIN-03.
- Seams: envio same-origin pelo BFF; erro de cadastro mantém nome/e-mail
  e limpa senha; login inválido mantém e-mail, limpa senha e usa
  exatamente **E-mail ou senha inválidos** para qualquer identidade.
- Itens: páginas `/register` e `/login`, Client Components mínimos,
  estilos acessíveis, navegação local segura e testes Playwright.
- TDD: 2/2 E2E vermelhos pela ausência dos formulários; depois 2/2
  verdes. A correção adicionou dois fluxos de sucesso e fechou 4/4.
  Suíte web 9/9.
- Gates: `npm run gates` verde, incluindo lint, typecheck, arquitetura,
  build, dependências, segredos, runtime e 7/7 E2E.
- `git diff --check` e o scan de padrões sensíveis ficaram verdes.
- Revisão inicial: Standards 1 pediu deduplicar o ciclo de submissão;
  Spec 2 pediu confirmação da sessão e provas de sucesso/segurança.
  A correção criou `useAuthSubmission`, resolveu a sessão server-side
  na home e provou cadastro/reload, `HttpOnly`, storage sem senha e
  login com identidade persistida.
- Correção:
  `fce0e3d292a8b75c1936973d2e7758c751159b9c`
  (`fix(F02): confirmar sessão após autenticação`).
- Revisão final acumulada: Standards 0 / Spec 0 sobre
  `68a0b952d05cf548884d0b2e40670301efd7acad...fce0e3d292a8b75c1936973d2e7758c751159b9c`;
  nenhum achado pendente.

### Step 19 — Sessão, logout e redirecionamento web

- Status: concluído; revisão final Standards 0 / Spec 0.
- Commit: `7bd859a1d4fe7116c6bd018cf5bc20c3ee138ee8`
  (`feat(F02): completar sessão web e logout`).
- Contrato: UI-LOGOUT-01, E2E-SESSION-02 e proteção de destino local
  em UI-REGISTER-01/UI-LOGIN-01.
- Seams: sessão resolvida server-side; botão **Sair** chama o BFF,
  espera `204`, navega para `/login`; reabrir `/` não restaura identidade;
  destino `//attacker.example` cai no fallback local.
- TDD: E2E vermelho porque o botão ausentava; depois 5/5 no arquivo de
  identidade. `safeLocalDestination` recebe 8/8 casos unitários.
- Gates: suíte web 17/17; `npm run gates` verde, incluindo lint,
  typecheck, arquitetura, build, dependências, segredos e 8/8 E2E.
- `git diff --check` e o scan de padrões sensíveis ficaram verdes.
- Revisão inicial: Standards 0, Spec 1. O teste de logout reabria `/`,
  uma página pública. A correção criou um boundary mínimo `/organizer`
  e prova redirecionamento para `/login?next=%2Forganizer` depois da
  revogação; lint, typecheck, build e `npm run gates` 8/8 passaram.
- Correção: `b1d242d4bb7c7c3ca9c30d02a29d88960fc3171a`
  (`fix(F02): provar logout em rota protegida`).
- Revisão final acumulada: Standards 0 / Spec 0 sobre
  `ab38aad51ec350b461994ebecdc16af19c57c610...b1d242d4bb7c7c3ca9c30d02a29d88960fc3171a`;
  nenhum achado pendente.

### Step 20 — Área de organizador protegida

- Status: concluído; revisão final Standards 0 / Spec 0.
- Commit: `4ad7d377922f3f2d9a0c639cf0c2683f9bccf1f0`
  (`feat(F02): proteger área do organizador`).
- Contrato: UI-ACCESS-01, UI-ACCESS-02, UI-ACCESS-03, UI-ACCESS-04,
  E2E-ACCESS-01 e E2E-ACCESS-02.
- Seams: organizador A vê só o recurso A; URL de B recebe página neutra;
  participante recebe acesso negado; visitante vai ao login; os dados
  continuam vindo somente do fixture/probe F02.
- Itens: guard e shell reutilizáveis, consulta server-side com cookie,
  listagem própria, detalhe próprio e `404` visual neutro.
- TDD: 4/4 E2E vermelhos pelo shell sem listagem; depois 5/5 verdes,
  incluindo participante em URL de detalhe.
- Gates: `npm run gates` verde, incluindo lint, typecheck, arquitetura,
  build, dependências, segredos, runtime e 13/13 E2E.
- `git diff --check` e o scan de padrões sensíveis ficaram verdes.
- Revisão final acumulada: Standards 0 / Spec 0 no diff
  `9fa6e65ab08d7495e543ad0614e5918fb7a843c1...4ad7d377922f3f2d9a0c639cf0c2683f9bccf1f0`.
- Correção da revisão integral: Spec 1 detectou que participante em
  URL de detalhe recebia página de acesso negado. A rota agora
  redireciona para login; o teste E2E específico ficou verde.
- Correção final:
  `b18f088d47bf01b0abe61995da28cbc62f4e21bb`
  (`fix(F02): redirecionar participante em detalhe protegido`), sobre
  `8521041f8843cf924eb1b98a578bcc07488c757e`.
- Releitura integral posterior à correção: código Standards 0 / Spec 0;
  o único finding documental exigiu pin no log, atendido no boundary
  auditável desta entrada.

## Verificação final da fase 4

- Status: fase concluída; F02 permanece `implementando` até os steps
  21–23 da fase 5.
- Branch: `feature/F02-fase-04-autorizacao-interfaces`.
- Steps: 16 política de propriedade; 17 fixture/probe HTTP; 18
  formulários; 19 sessão/logout/redirecionamento; 20 área protegida.
- Revisões: todos os behavior boundaries e correções da fase estão
  fechados com Standards 0 / Spec 0; histórico reproduzível em
  `review-log-phase-4.md`.
- Gates oficiais: `npm run gates` verde, incluindo lint, typecheck,
  arquitetura, build, dependências, segredos, runtime integrado e
  13/13 E2E Playwright.
- Suítes completas finais: root 16/16, backend 115/115, web 17/17 e
  integração raiz 4/4; `git diff master...HEAD --check` verde.
- Prerequisites: fixture A/B produzido e validado; `F02_AUTHZ_PROBE_ENABLED`
  existe apenas em teste/desenvolvimento; contas da seed continuam
  sendo fonte persistente dos papéis.
- Contrato: UI/autorização e os itens API do probe estão prontos para
  avaliação de fronteira. A feature completa continua parcial até a
  fase 5 e o evaluator canônico isolado.
- Regressões: nenhuma nos gates e E2Es executados.
- PR: será aberto contra `master` ao encerrar esta fase, com os commits
  auditáveis da branch.

### Correções da revisão do PR #9

- Threads analisadas:
  `r4807163578`, `r4807163608` e `r4807163630`.
- `r4807163578`: respostas HTTP `401` ou `422` do login agora usam
  **E-mail ou senha inválidos**, sem confundir validação de credencial com
  indisponibilidade operacional.
- `r4807163608`: listagem do probe desabilitado (`404`) produz estado
  explícito **Área do organizador temporariamente indisponível**, sem
  derrubar a renderização nem habilitar fixture em produção.
- `r4807163630`: parser de destino local captura URL inválida e retorna
  fallback seguro.
- TDD: regressões unitárias 10/10; E2E específico da senha curta e da URL
  malformada verdes.
- Commit:
  `4509c3f29407e38cfa99af702e88a63352534b82`
  (`fix(F02): tratar erros defensivamente nas interfaces`), filho de
  `862ff2041385b5b35ffa44e3bd3da5eb4fc2d35e`.
- Gates finais: web 19/19, Playwright 15/15 e `npm run gates` verdes.
- Revisão pós-correção: Standards 0 / Spec 0.
- Estado: commit revisado; falta push e resolução dos três threads.

## Verificação final da fase 3

- Status: fase concluída; F02 permanece `implementando` até as fases 4 e 5.
- Branch: `feature/F02-fase-03-boundary-http-bff`.
- Steps e boundaries:
  - Step 11: `84f2b49`, correções `b518575`, `e7cdde8`, `0eb47ab`,
    prova final `6aea987`.
  - Step 12: `22d817f`, correção `ad47c84`, evidência `0e3ccf4`.
  - Step 13: `8221f06`, correção `bfb4c3a`.
  - Step 14: `b7f07e0`, correções `e2a1a6d`, `1fc2bef`, `7583874`.
  - Step 15: `38304c2`, correção `eef3dad`.
- Revisões: todos os boundaries finais foram revisados em contextos
  separados com Standards 0 / Spec 0 antes do próximo step; a matriz
  reproduzível está em `review-log-phase-3.md`.
- Gates oficiais: `npm run gates` verde, incluindo Prisma, lint,
  typecheck, arquitetura, build, audit, secrets, preparação, artefatos,
  runtime integrado e 3 E2E da fundação.
- Testes completos: 16/16 raiz, 100/100 backend e 6/6 web; integração
  raiz não possui arquivos e terminou com exit 0.
- Runtime real: após migração/seed, cadastro via
  `http://127.0.0.1:3000/api/auth/register` retornou 201 com cookie
  `HttpOnly`, e `/api/auth/session` via BFF retornou 200 para o mesmo
  principal. O Compose foi encerrado pelo gate e deixou as portas livres.
- Contrato: os itens API de identidade, middleware, origem e erros da
  fase 3 estão prontos para o boundary; UI/autorização, probe, fixture
  e browser E2E permanecem deliberadamente nos steps 16–21.
- Prerequisites produzidos nesta fase: `WEB_BASE_URL`,
  `SESSION_COOKIE_NAME`, TTL e parâmetros de hash em configuração de
  teste; cookie/Origem/BFF são determinísticos. As contas da seed já
  existiam e o fixture de autorização continua responsabilidade do
  step 17.
- Segurança: `git diff master...HEAD --check`, secret scan e auditoria
  de dependências verdes; token/senha/hash/stack/SQL não entram em
  corpo, headers expostos ou logs.
- Regressões: nenhuma observada nos testes e gates executados.
- Readiness: parcial para F02, completa somente para a fase 3; o
  veredito canônico continua com o `evaluator` isolado após a step 23.

### Correções da revisão do PR #8

- Status: correção em execução na mesma branch do PR.
- Commit: `68d0d09` (`fix(F02): atender revisão de segurança do PR 8`).
- Contrato: preserva API-REGISTER, API-LOGIN, API-SESSION,
  API-LOGOUT e API-ORIGIN da fase 3, endurecendo o boundary sem
  antecipar as fases seguintes.
- Findings corrigidos:
  - Compose publica o Fastify apenas em `127.0.0.1:4000`;
  - `WEB_BASE_URL` aceita HTTPS ou HTTP limitado a loopback;
  - `unrecognized_keys` usa mensagem fixa sem refletir nomes do payload;
  - perfil autenticado responde `Cache-Control: no-store`;
  - schemas de nome e senha contam pontos de código como o domínio;
  - e-mail é aparado antes da validação em cadastro e login;
  - redirect relativo é resolvido contra a URL efetivamente buscada;
  - redirect não HTTP(S), externo e com caminho `//host` é recusado.
- TDD: 35 testes focados backend e 8 web ficaram vermelhos pelos casos
  reportados e passaram após as correções; lint e typecheck verdes.
- Revisão dos comentários: contextos `standards-pr8-fixes` e
  `spec-pr8-fixes` concluíram com 0 achados acionáveis; os 9 itens foram
  confirmados corrigidos e dentro dos steps 11–15.

## Verificação final da fase 2

- Status: fase concluída; a feature F02 permanece `implementando` até
  as fases 3–5.
- Commits dos steps:
  - Step 6: `396c71b`, correção `1a508f8`, auditoria `4b8c440`,
    disposition `4f6313d`.
  - Step 7: `8720f79`, correção `7924dc3`.
  - Step 8: `7282771`.
  - Step 9: `a32a0c4`, correção `18e2875`.
  - Step 10: `75726f5`, correção `39f0907`.
- Revisões: cada commit de comportamento e suas correções receberam
  contexto isolado Standards/Spec; achados e correções estão
  persistidos em
  `review-log-phase-2.md`, com os boundaries finais em 0/0.
- Testes: backend completo verde com 20 arquivos e 68 testes. O comando
  raiz `npm run test:integration` terminou com zero sem arquivos na
  pasta raiz; a integração F02 real está co-localizada no backend.
- Gates oficiais: `npm run gates` passou Prisma, lint, typecheck,
  arquitetura, build, audit, segredos, preparação, entrega, artefatos,
  runtime, migração/seed e 3 E2E da fundação.
- Migração: `prisma migrate deploy` aplicou
  `20261204131000_identity_sessions`; testes isolados recriaram o SQL
  real e verificaram constraints, FK, índices e predicado parcial.
- Contrato: SVC-SESSION-01/02/03 têm seams verdes. Os efeitos internos
  de API-REGISTER-01/LOGIN-01/LOGIN-02/LOGOUT-01 estão prontos, mas a
  observação HTTP, BFF, cookie e UI continua deliberadamente pendente
  nas fases 3–5.
- Segurança: `git diff --check master...HEAD` e scan de segredos
  passaram; banco persiste somente `token_hash` e sessões são
  revogadas condicionalmente.
- Regressões: nenhuma observada.
- Pré-requisitos desta fase: seed de F01 ainda existente e
  `SESSION_TTL_SECONDS=604800` produzido em `.env.test` e
  `.env.example`. O fixture/probe de autorização pertence ao step 17.
- Rollback do PR: preferir correção forward e, se ainda não deployado,
  reverter somente os commits da fase. Com o schema já aplicado,
  parar a instância F02 atualmente deployada antes do rollback,
  respaldar o banco, remover apenas as sessões e o registro da
  migration:

  ```sql
  BEGIN;
  DROP TABLE IF EXISTS "sessions";
  DELETE FROM "_prisma_migrations"
  WHERE migration_name = '20261204131000_identity_sessions';
  COMMIT;
  ```

  Esse rollback é destrutivo para sessões ativas, preserva os usuários
  e demais dados de F01 e exige reenviar o app compatível com o schema
  anterior e somente depois iniciá-lo. Nenhuma migration prévia de F01
  é recriada ou alterada.

## Correções dos comentários do PR #7

- `4801243692`: a relação Prisma declara
  `onUpdate: NoAction`, alinhada à FK da migration. O teste PostgreSQL
  verifica o `confupdtype` `a` (`NO ACTION`) para evitar drift futuro.
- `4801243756`: `SessionPrismaRepository.revoke` carrega a sessão e
  chama `Session.revoke` antes do `UPDATE`, rejeitando timestamp
  anterior à criação ou inválido; a condição `revoked_at IS NULL`
  preserva a idempotência concorrente.
- Defesa persistente: a migration ganhou
  `ck_sessions_revocation_after_creation`, impedindo que outro caller
  grave revogação anterior à criação fora do caso de uso; um teste raw
  comprova que PostgreSQL rejeita a escrita inválida.
- Gates desta correção: teste Prisma 6/6 em PostgreSQL real, geração
  Prisma, typecheck, lint, arquitetura, build e `git diff --check`.
- Revisões dos comentários: correção inicial `5c7206c`; Standards
  encontrou falta de prova comportamental da constraint, resolvida no
  commit de teste `4ef3e83`; a revalidação final terminou Standards 0 /
  Spec 0.

## Verificação final da fase 1

- Pré-requisitos: Node 24.20.0, npm, Git, Docker/Compose e portas
  3000, 4000 e 5433 livres.
- Instalação reproduzível: `npm ci`.
- Início do banco:
  `docker compose -f docker-compose.yml up -d --wait postgres`.
- URL local:
  `postgresql://catraca:catraca@127.0.0.1:5433/catraca?schema=public`.
- Migração e seed:

  ```powershell
  $env:DATABASE_URL='postgresql://catraca:catraca@127.0.0.1:5433/catraca?schema=public'
  $env:SEED_PASSWORD='Catraca123!'
  npm run prisma:generate --workspace @catraca/backend
  npm run prisma:migrate:deploy --workspace @catraca/backend
  npm run prisma:seed --workspace @catraca/backend
  ```

- Com o banco saudável, `npm run test:unit` passou com 16 testes
  root, 37 backend e 1 web. Os 3 testes Prisma ficam no padrão
  co-localizado backend e exigem esse serviço.
- Com o mesmo ambiente, `npm run test:integration` saiu 0, mas não
  encontrou arquivos na pasta raiz `tests/integration`.
- `npm run gates` passou antes do closeout documental: lint,
  typecheck, arquitetura, build, audit, secrets, preparação,
  artefatos, runtime e 3 E2E. A primeira linha documental posterior
  não altera o runtime.
- Contrato: readiness parcial por execução deliberada somente da
  fase 1; itens de sessão, HTTP, BFF, UI e E2E F02 permanecem para
  as próximas fases.
- Regressões na execução verde: nenhuma.
- Reexecução de reviewer sem PostgreSQL/harness: bloqueada por
  infraestrutura; essa limitação não foi apresentada como resultado
  verde.
- Reexecução do comando agregado `npm run test:unit`: exit 1. O teste
  raiz `lint gate rejects aliased process access in inner layers`
  excedeu o timeout configurado de 5s; devido ao `&&`, os workspaces
  não foram executados por esse comando.
- Validações separadas posteriores, com o PostgreSQL migrado:
  `npm run test --workspace @catraca/backend` passou 37/37 (exit 0);
  `npm run lint`, `npm run typecheck`, `npm run architecture`,
  `npm run build`, `npm audit --audit-level=high` e
  `git diff --check origin/master...HEAD` passaram com exit 0.

### Step 21 — E2E crítico

- Status: concluído; aguardando revisão Standards/Spec isolada do
  boundary desta fase.
- Commit: `test(F02): comprovar fluxo integrado de identidade`.
- Gates: fluxo integrado 1/1 e autorização 5/5 em Playwright real;
  suite completa 16/16;
  raiz 16/16, backend 115/115, web 19/19 e integração 4/4;
  `npm run gates`, lint, typecheck, arquitetura, builds, auditoria,
  scan de segredos e `git diff --check` verdes.
- Contrato: E2E-SIGNUP-01, E2E-FOUNDATION-01/02/03,
  E2E-SESSION-01/02 e E2E-SECURITY-01, com os fluxos de acesso já
  cobertos por `authorization-flow.e2e.spec.ts`.
- Seams: browser + BFF same-origin, cookie `HttpOnly`, reload,
  PostgreSQL/Prisma, sessão persistida e revogação, identidade no
  HTML, ausência em storage, logs runtime e as três contas da seed.
- Runtime: o harness aplicou duas migrações, repetiu a seed, serviu
  backend/web, executou o browser e encerrou containers, rede e portas
  sem remover o volume.
- Desvios: a resposta do cadastro navega imediatamente, por isso a
  inspeção no browser usa `/api/auth/session`; o corpo e o cookie do
  login são observados pelo request BFF associado ao browser. Os
  demais contratos HTTP continuam cobertos pelos testes de integração
  e API existentes.
- Revisão inicial: Standards 2 / Spec 3. A correção consolidou o
  fluxo numa única prova independente, revogou e reproduziu cada token
  exato, incluiu respostas/cookies/hashes de cadastro e login na
  inspeção e verificou nome, ID e proprietário de B ausentes.
- Segunda revisão: Standards 0 / Spec 3. A correção final voltou o
  login válido e os dois erros genéricos à interface real, capturou
  respostas de cadastro/login/sessão antes da navegação, e reabriu a
  área protegida após cada logout para provar o redirecionamento.
- Revisão final: Standards 0 / Spec 1. A captura agora precisa
  comprovar as rotas de cadastro, login e sessão, e o scan do estado
  público compara todos os textos, tokens e hashes aprendidos do banco.

### Step 22 — Integração F01 → F02

- Status: concluído; aguardando revisão Standards/Spec isolada do
  boundary desta fase.
- Commit: `test(F02): provar integração da fundação com identidade`.
- Gates: integração raiz 5/5; `npm run gates` exit 0 com 16/16
  Playwright, restart `down/up` da fundação, migração/seed idempotente,
  lint, typecheck, arquitetura, builds, auditoria e scan de segredos.
- Contrato: E2E-FOUNDATION-01/02/03, API-LOGIN-01, API-SESSION-01 e
  API-LOGOUT-01.
- Seams: `_prisma_migrations`, três contas da seed, hash Argon2id,
  login Fastify, sessão ativa, logout e replay 401.
- Runtime: o teste usa somente `.env.test` e as URLs do harness, sem
  fixture ou configuração adicional; todas as sessões de prova são
  revogadas pelas próprias rotas ao final.
- Evidência da revisão anterior: `review-log-phase-5.md` fixa o
  resultado final Standards 0 / Spec 0 do step 21.
- Revisão inicial do step 22: Standards 3 / Spec 0. O gate oficial
  agora executa `test:integration` com o runtime ativo; o teardown
  revoga cookies mesmo em falha e a migração valida inclusão das duas
  entradas F01/F02 sem bloquear migrations futuras.

### Step 23 — Avaliação final e PR

- Revisão final do step 22: Standards 0 / Spec 0 no commit
  `9dc69a3`.
- Gates finais: `npm run gates` exit 0 com lint, typecheck,
  arquitetura, build, auditoria, secrets, artefatos, integração 5/5,
  ciclo integrado e Playwright 16/16.
- Avaliação canônica isolada:
  `eval-report-2026-12-05T23-25-00Z.md`, status `clean`, 40/40 itens
  PASS, 8/8 ACs verified, sem FAIL/BLOCKED/MANUAL/SKIPPED. O relatório
  fixa o commit `a3102b7b26c370bce9105b4f6003d1f65f97c723`, a
  ferramenta `GitHub Copilot evaluator` e o modelo `GitHub Copilot`.
- Evidência visual: 19 screenshots UI/E2E em
  `eval-screenshots-2026-12-05T23-25-00Z/`.
- Estado: `docs/prd_progress.json` move F02 para `done`, com
  `completed_at` e `report_path` preenchidos pelo evaluator.
- Risco conhecido: esta fase não adiciona entidades ou comportamentos
  de F03; o probe F02 permanece limitado a teste/desenvolvimento.
- Rollback: integrar o PR por merge commit; em reversão anterior a
  deploy, reverter os commits de verificação. O código de schema e
  runtime da feature veio das fases anteriores; não recriar nem remover
  migrações a partir desta fase.
- Revisão inicial de step 23: Standards 1 / Spec 1 porque a primeira
  avaliação não trazia commit/ferramenta/modelo. O relatório anterior
  permaneceu imutável; a segunda execução fixou commit/ferramenta, mas
  ainda não nomeava o modelo.
- Correção final de step 23: Standards 1 / Spec 1 na reexecução com
  proveniência incompleta. Uma terceira execução isolada adotou a
  convenção auditável usada em F01, registrando `GitHub Copilot`.

## Correções da revisão do PR #10

- Threads: `r4814060222`, `r4814060243`, `r4814060250` e
  `r4814060268`.
- `r4814060222`: a listagem usa o HTML completo, cobrindo IDs de links
  e payloads serializados, além de nome e proprietário alheios.
- `r4814060243`: a jornada revalida o conjunto completo de origens
  depois dos logins e logouts, rejeitando qualquer chamada cross-origin.
- `r4814060250`: a consulta da sessão exige `200` e o perfil exato
  antes de aceitar o corpo como evidência ativa; o `id` também deve
  coincidir com o UUID da conta persistida.
- `r4814060268`: o teardown tenta todos os logouts, sempre desconecta o
  Prisma e só então propaga um `AggregateError` com as falhas.
- Gates: focused E2E 6/6, integração 5/5 e `npm run gates` verdes;
  lint, typecheck, arquitetura, builds, audit, secrets, artefatos e
  Playwright 16/16 verdes.
- Commit principal:
  `990f60c96d50fff8724fe06bc16f7210edca1886`.
- Revisão inicial pós-correção: Standards 0 / Spec 1; o ID ainda
  precisava coincidir com o usuário persistido.
- Correção da revisão:
  `fe7eadaa7ceb1577e3b23e84c05ea7e0b2728fc7`.
- Revisão final pós-correção: Standards 0 / Spec 0.
- Threads `r4814060222`, `r4814060243`, `r4814060250` e
  `r4814060268` resolvidos como `addressed` no PR #10 após o push do
  commit `1b3eb44b84add573657a190bdbd8b513d98d4f88`.
- Revalidação remota: 4/4 review threads resolvidos; três estavam
  `outdated` pelo novo diff e todos preservam a correção aplicada.
- Evidência de revisão pós-commit fixada em `review-log-phase-5.md`
  com parent, HEAD, comando do diff e contextos Standards/Spec.
- Saídas efetivas das revisões, URLs/IDs dos threads, resolvedor e
  check remoto persistidos em
  `review-evidence-pr10-2026-12-06.json`.
