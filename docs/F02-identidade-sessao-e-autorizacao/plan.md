# Plano de Implementação: Identidade, sessão e autorização

**Pré-requisitos:**

- F01 planejado e depois implementado com monorepo npm, `apps/web`, `apps/backend`, Fastify, Prisma, PostgreSQL 16, seed, `.env.test`, `tests/fixtures/` e `tests/mocks/`.
- Docker Compose, Git e Node.js LTS disponíveis.
- Branch curta `feature/F02-identidade-sessao-e-autorizacao` criada a partir de `master`; nenhum commit direto em `master`.
- `spec.md` e `contract.md` de F02 lidos integralmente.
- Dependência F01 efetivamente concluída e mergeada antes da implementação.

## Protocolo obrigatório para cada step

**[P-SLICE]** Todo step é um commit boundary. Entregar em TDD red → green sem commit no estado red; preservar DDD/Clean Architecture; executar testes focados, integração quando a fronteira exigir, lint, typecheck, arquitetura, build/execução e exercício de runtime; aplicar `code-simplifier`; confirmar no máximo 500 linhas de código produtivo adicionadas ou modificadas; atualizar `docs/prd_progress.json` e `implementation-progress.md` com gates, itens/critérios tocados, commit e desvios; criar commit Conventional Commit verde com hooks; então abrir revisão isolada `code-review` sobre `HEAD^...HEAD` nos eixos Standards e Spec. Não iniciar o step seguinte enquanto houver achado; correção recebe commit novo e nova revisão. Detalhes técnicos e paths estão na spec.

### Fase 1: Rastreabilidade e núcleo de identidade

**1. Diário de implementação** - Criar `docs/F02-identidade-sessao-e-autorizacao/implementation-progress.md` com a tabela auditável de slices, commits, gates, critérios/itens, revisões e desvios. **Cumprir [P-SLICE].**

**2. Linguagem e identidade** - Entregar os VOs, o papel, a entidade de usuário e os erros públicos necessários ao domínio, mantendo F01 e o seed compatíveis. **Cumprir [P-SLICE].**

**3. Cadastro de participante** - Entregar o comportamento vertical de cadastro por caso de uso, incluindo unicidade de e-mail e impedimento de promoção de papel pelo cliente. **Cumprir [P-SLICE].**

**4. Hash adaptativo de senha** - Entregar a porta de hash, seu adapter e os testes que impedem armazenamento ou exposição de senha em texto puro. **Cumprir [P-SLICE].**

**5. Persistência de usuários** - Integrar entidade e repositório com Prisma/PostgreSQL sem vazar infraestrutura para as camadas internas. **Cumprir [P-SLICE].**

### Fase 2: Sessões opacas

**6. Modelo de sessão** - Entregar entidade, token opaco, erros e ciclo de vida de expiração/revogação conforme a spec. **Cumprir [P-SLICE].**

**7. Migração de sessões** - Evoluir o schema Prisma e a migração PostgreSQL com constraints e índices sem duplicar ou recriar usuários de F01. **Cumprir [P-SLICE].**

**8. Criação atômica de conta e sessão** - Garantir que cadastro bem-sucedido persista a identidade e a sessão como um único comportamento observável. **Cumprir [P-SLICE].**

**9. Resolução de sessão** - Entregar a resolução de identidade a partir do cookie opaco, cobrindo token desconhecido, expirado e revogado. **Cumprir [P-SLICE].**

**10. Autenticação e revogação** - Entregar login genérico, logout idempotente e invalidação da sessão corrente, preservando as contas da seed. **Cumprir [P-SLICE].**

### Fase 3: Boundary HTTP e BFF

**11. Rotas de identidade** - Expor cadastro, login, sessão e logout em Fastify com schemas Zod e respostas sanitizadas da spec. **Cumprir [P-SLICE].**

**12. Middleware de sessão** - Popular o principal confiável a partir da sessão e negar acesso protegido sem aceitar identidade do payload. **Cumprir [P-SLICE].**

**13. Cookies e origem** - Centralizar atributos do cookie e validar a origem das mutações same-origin sem expor token ao JavaScript. **Cumprir [P-SLICE].**

**14. BFF de autenticação** - Evoluir a camada same-origin para repassar cookie, `Origin`, status e corpo, mantendo a URL Fastify exclusiva ao servidor. **Cumprir [P-SLICE].**

**15. Erros HTTP sanitizados** - Integrar os casos de duplicidade, credenciais, sessão, origem e acesso ao tratamento HTTP central sem segredos ou stack. **Cumprir [P-SLICE].**

### Fase 4: Autorização e interfaces

**16. Política papel e proprietário** - Entregar a autorização reutilizável que exige organizador e propriedade, com resposta neutra para visitante, participante ou organizador alheio. **Cumprir [P-SLICE].**

**17. Preparation Pattern de autorização** - Produzir fixture e probe fechado por configuração para validar listagem própria e URL direta sem depender da implementação de eventos de F03. **Cumprir [P-SLICE].**

**18. Formulários de cadastro e login** - Entregar as páginas e Client Components mínimos, preservando somente campos não sensíveis e exibindo erros claros/genéricos. **Cumprir [P-SLICE].**

**19. Sessão, logout e redirecionamento web** - Entregar resolução server-side, destino local seguro, botão de logout e redirecionamentos coerentes para visitante/participante/organizador. **Cumprir [P-SLICE].**

**20. Área de organizador protegida** - Entregar o shell, listagem e página por URL protegidos pela política F02 e preparados para substituição dos dados por F03. **Cumprir [P-SLICE].**

### Fase 5: Verificação e integração

**21. E2E crítico** - Exercitar cadastro, reload autenticado, login genérico, logout, `HttpOnly`, BFF e acesso organizador/alheio com Playwright real. **Cumprir [P-SLICE].**

**22. Integração F01 → F02** - Validar migrações, seed e as três contas contra o harness de F01, sem configuração adicional, em um ambiente reinicializado. **Cumprir [P-SLICE].**

**23. Avaliação final e PR** - Executar os gates oficiais e o fluxo integrado; então obter avaliação canônica do contrato em contexto isolado, manter os relatórios imutáveis e abrir PR para `master` com evidências, progresso, riscos e revisão limpa. **Cumprir [P-SLICE].**

## Fechamento da feature

Os 23 steps permanecem seriais quando compartilham schema, composition root, BFF ou políticas. Cada step termina verde, revisado e com no máximo 500 linhas de código produtivo. A implementação só começa após F01 concluída; o `evaluator` final é separado do implementador, e qualquer correção volta como commit novo revisado antes de nova avaliação.

