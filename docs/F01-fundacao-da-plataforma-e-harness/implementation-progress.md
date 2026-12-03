# Progresso de implementação: F01

Registro auditável dos slices executáveis da feature. Cada commit permanece verde; conforme
o protocolo específico da F01, a revisão Standards/Spec ocorre uma única vez, globalmente,
ao final dos critérios.

| Step | Slice | Commit / assunto | Gates e evidências | Critérios / itens | Revisão | Desvios |
|---:|---|---|---|---|---|---|
| 1 | Diário de implementação | `docs(F01): iniciar diário auditável da fundação` | Markdown validado; `git diff --check` | Governança de todos os critérios F01 | correção auditável aplicada | Nenhum |
| 2 | Workspace raiz | `feat(F01): estabelecer workspace npm reproduzível` | Red/green do contrato do workspace; lockfile e workspaces validados | CLI-LIFECYCLE-01, CLI-PREREQUISITES-01 | correção auditável aplicada | Node fixado em 24.20.0; comandos `up/down/gates` serão publicados apenas nos slices executáveis correspondentes |
| 3 | Qualidade compartilhada | `build(F01): instalar gates compartilhados e testes` | `npm ci`, 5 testes raiz + 1 teste por workspace, 1 teste Playwright, lint, typecheck, builds idempotentes e audit verdes | CLI-GATES-01 | correção auditável aplicada | ESLint, TypeScript, Vitest e Playwright fixados; testes e artefatos são validados independentemente por workspace |
| 4 | Inspeções de arquitetura | `chore(F01): integrar gates de arquitetura` | 12 testes raiz, fixtures negativas/positivas, dep-cruise, fitness function, madge, knip, lint, typecheck e builds verdes | CLI-ARCHITECTURE-01 | correção auditável aplicada | Gates exercitam violações reais; allowlist externa do domínio e nomes F01 estão cobertos |
| 5 | Estrutura Clean Architecture | `feat(F01): estruturar domínio e portas da fundação` | 8 testes de domínio, 14 módulos de produção analisados, arquitetura/lint/typecheck/build verdes | CLI-ARCHITECTURE-01 | correção auditável aplicada | Hierarquia tipada e códigos públicos lowercase; acesso a `process` validado contra aliases/globais |
| 6 | Servidor Fastify | `feat(F01): expor health do servidor Fastify` | Build local e smoke manual com `inject()`: `200` pronto e `503 service_not_ready`; gates globais adiados ao fechamento | API-HEALTH-01, API-HEALTH-02, CLI-ARCHITECTURE-01 | revisão global pendente | Composition root recebe a porta de saúde por injeção até o adapter Prisma do Step 7 |
| 7 | Prisma e migração inicial | `feat(F01): conectar fundação ao PostgreSQL` | Schema `prisma validate`/geração, build local e smoke de readiness com PostgreSQL indisponível; gates globais adiados ao fechamento | API-HEALTH-01, API-HEALTH-02, CLI-ARCHITECTURE-01 | revisão global pendente | Prisma 7.10.1 estável por decisão explícita; o registry não publicava a linha 8 estável exigida pela spec |
| 8 | Seed idempotente | `feat(F01): prover contas locais da fundação` | Smoke local Argon2id com hash/verificação; upsert transacional e parâmetros documentados; gates globais adiados ao fechamento | CLI-LIFECYCLE-02, E2E-RESTART-02 | revisão global pendente | Senha pública de desenvolvimento `Catraca123!`, hash regenerado a cada seed sem duplicar contas |
| 9 | Jobs persistentes | `feat(F01): implementar claim recuperável de jobs` | Smoke manual do adapter: claim, mapeamento, conclusão e reprogramação; seed materializa o job de preparação | SVC-WORKER-01, SVC-WORKER-02 | revisão global pendente | Locks de processing expiram após 5 minutos; `SKIP LOCKED` preserva concorrência sem fila externa |
| 10 | Gateway simulado | `feat(F01): implementar decisões do gateway local` | Smoke manual dos cinco finais com metadados temporais e fixture declarativa | SVC-GATEWAY-01, SVC-GATEWAY-02, SVC-GATEWAY-03, SVC-GATEWAY-04, SVC-GATEWAY-05 | revisão global pendente | Atrasos reduzidos só são permitidos quando `NODE_ENV=test` |
| 11 | Worker no backend | `feat(F01): executar jobs no ciclo do backend` | Smoke manual: claim único, conclusão, retry observável e shutdown aguardado; health passa a ler estado real do worker | SVC-WORKER-01, SVC-WORKER-02, API-HEALTH-01, API-HEALTH-02 | revisão global pendente | Polling de 1s e retry de 5s permanecem no processo, sem Redis ou serviço externo |
| 12 | Workspace web | `feat(F01): publicar origem web de prontidão` | Browser local verificou a página server-rendered, texto de prontidão e card sem clipping; imagem standalone preparada | E2E-BFF-01 (preparação) | revisão global pendente | Sem componentes client-side ou comportamento de produto futuro |
| 13 | BFF same-origin | `feat(F01): encaminhar chamadas pelo BFF` | Browser real chamou apenas `127.0.0.1:3000/api`; cookie `HttpOnly` chegou ao backend e permaneceu invisível a `document.cookie` | E2E-BFF-01 | revisão global pendente | Destino e host permitido existem somente no ambiente servidor do web |
| 14 | Docker Compose | `feat(F01): orquestrar runtime local isolado` | Compose validado, duas imagens construídas e stack real observado healthy; health API e página web responderam antes do teardown | CLI-LIFECYCLE-01, CLI-LIFECYCLE-03, E2E-RESTART-01 | revisão global pendente | Nome, rede, volume e labels usam o namespace exclusivo `catraca-f01` |
| 15 | Comando de subida | `feat(F01): entregar subida completa e idempotente` | `npm run up` executado duas vezes: migração, seed e três health checks verdes sem duplicar estado | CLI-LIFECYCLE-01, CLI-LIFECYCLE-02, CLI-PREREQUISITES-01, E2E-RESTART-01 | revisão global pendente | A instalação roda apenas quando Prisma não está disponível localmente; ports externos são diagnosticados |
| 16 | Comando de derrubada | `feat(F01): encerrar somente o runtime da fundação` | `npm run down` removeu containers/rede, tolerou liberação assíncrona dos sockets e confirmou as três portas livres | CLI-LIFECYCLE-03, E2E-RESTART-01 | revisão global pendente | Volume PostgreSQL preservado para `up/down/up` sem perder credenciais |
| 17 | Comando de gates | `feat(F01): centralizar verificações globais finais` | Agregador implementado para qualidade, builds, arquitetura, dependências, segredos, artefatos, E2E e teardown; execução conscientemente adiada à revisão global | CLI-GATES-01, CLI-ARCHITECTURE-01 | revisão global pendente | Unitários/integração não são exigidos nem invocados pelo agregador da F01 |
| 18 | Preparação dependente | `feat(F01): declarar seams para features consumidoras` | Endpoint manual e validador exercitados: capacidades F02/F03/F04/F06 presentes; consumidor inválido retorna `400 invalid_consumer` | CLI-PREPARATION-01, CLI-PREPARATION-02, CLI-PREPARATION-03, CLI-PREPARATION-04 | revisão global pendente | Endpoint só compõe rotas em desenvolvimento/teste; nenhum comportamento de produto futuro |
| 19 | Documentação operacional | `docs(F01): publicar operação e mapa da fundação` | README cobre comandos, URLs, três credenciais, chave local, mapa, decisões e entrega; AGENTS aponta ao mesmo índice | CLI-DOCS-01, CLI-DOCS-02 | revisão global pendente | Link da listagem de PRs permanece permanente; o PR concreto será registrado no fechamento |
| 20 | Validadores de artefatos | `feat(F01): rastrear triples estado e avaliações` | Validador manual passou pelas oito features, manifests, fixture de avaliação independente, estado e histórico Git de relatórios | CLI-ARTIFACTS-01, CLI-ARTIFACTS-02, CLI-EVALUATION-01, CLI-EVALUATION-02, CLI-EVALUATION-03, CLI-EVALUATION-04, CLI-STATE-01, CLI-STATE-02 | revisão global pendente | Estado real não fabrica relatórios para features pendentes; a fixture prova o contrato completo |
| 21 | Evidência de entrega | `ci(F01): integrar gates e evidência de wave` | CI executa `npm run gates` com histórico completo; validador manual passou links, convenção de branch, commits e fixture temporal da wave | CLI-INTEGRATED-01, MANUAL-REPOSITORY-01, MANUAL-REPOSITORY-02, MANUAL-WAVE-01 | revisão global pendente | Evidência real da PR/wave permanece sujeita à inspeção manual do GitHub no fechamento |
| — | Protocolo da F01 | `docs(F01): adotar revisão global de critérios` | Markdown, referências cruzadas e `git diff --check` | Processo de validação e revisão da F01 | revisão global pendente | Exceção autorizada: sem TDD, unitários/integração ou revisão por commit |

## Estado da execução

- Status: implementação em andamento.
- Branch: `feature/F01-fundacao-da-plataforma-e-harness`.
- Próximo slice: E2E de fundação.
- Avaliação canônica: não executada; será realizada na revisão global final da F01.

## Correções de revisão

| Commit | Achado | Correção |
|---|---|---|
| `7db72c5` | Branch e timestamps do estado divergiam do ciclo real | Branch alinhada à spec e horários registrados entre início da tarefa e criação do commit |
