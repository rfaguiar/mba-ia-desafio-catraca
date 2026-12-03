# F02 — Progresso de implementação

## Estado atual

- Status: implementando
- Branch: `feature/F02-identidade-sessao-e-autorizacao`
- Início: 2026-12-03T20:51:04Z
- Escopo: fase 1 — rastreabilidade e núcleo de identidade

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

- Status: concluído; Standards 0 / Spec 0.
- Commit: `feat(F02): modelar identidade confiável do usuário`.
- Gates: teste focado 6/6; typecheck, lint, arquitetura, build e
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

- Status: concluído; Standards 0 / Spec 0.
- Commit: `feat(F02): cadastrar participante sem promoção de papel`.
- Gates: teste focado 3/3; typecheck, lint, arquitetura, build e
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

- Status: concluído; Standards 0 / Spec 0.
- Commit: `feat(F02): implementar hash adaptativo de senha`.
- Gates: teste focado 2/2; typecheck, lint, arquitetura, build e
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

- Status: concluído; Standards 0 / Spec 0.
- Commit: `feat(F02): persistir identidade com Prisma`.
- Gates: integração PostgreSQL e fake 4/4; typecheck, lint,
  arquitetura, build e `git diff --check` verdes.
- Contrato: E2E-FOUNDATION-01, E2E-FOUNDATION-02 e
  E2E-FOUNDATION-03.
- Seams: round-trip, busca normalizada, conflito de e-mail único e
  delete; adapters Prisma/in-memory obedecem ao mesmo contrato.
- Desvio: o schema F01 já continha colunas/constraint necessárias;
  nenhuma migration duplicada foi criada nesta etapa.

## Verificação final da fase 1

- `npm run test:unit`: 16 testes root + 37 backend + 1 web verdes.
- `npm run test:integration`: sem arquivos no boundary raiz; a
  integração de repositório executou em PostgreSQL 16.
- `npm run gates`: lint, typecheck, arquitetura, build, audit,
  secrets, preparação, artefatos, runtime e 3 E2E verdes.
- Contrato: readiness parcial por execução deliberada somente da
  fase 1; itens de sessão, HTTP, BFF, UI e E2E F02 permanecem para
  as próximas fases.
- Regressões: nenhuma.
- Pre-existentes/soft-fails: nenhum.
