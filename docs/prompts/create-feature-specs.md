# Prompt: criação de SPEC, PLAN e CONTRACT por feature

Ative a skill local `spec-writer` e execute seu fluxo completo para o alvo definido em `TARGET`. Esta execução produz documentação de implementação; não implemente o produto, não altere o PRD e não edite diretamente um `contract.md` existente.

## Parâmetros

- `PRD_PATH`: `docs/PRD.md`
- `TARGET`: `<F<ID> | nome da feature | wave N>`
- `CREATE_ISSUES`: `no`
- `OUTPUT_LANGUAGE`: português do Brasil
- `BASE_FOLDER`: `docs`

Valores aceitos para `TARGET`:

- uma feature: `F01`, `Gestão e publicação de eventos` ou `docs/PRD.md F03`;
- uma wave única: `wave 5`;
- múltiplas features da mesma wave, quando explicitamente solicitado.

Não combine features de waves diferentes na mesma execução. O `spec-writer` deve rejeitar batches cross-wave. Se for necessário especificar todas as features do produto, processe uma wave por vez e respeite a ordem F01 → F02 → F03 → F04 → Wave 5.

## Objetivo e saídas obrigatórias

Para cada feature alvo, gere e valide como uma unidade indivisível:

1. `docs/<feature-id>-<nome-em-kebab-case>/spec.md`;
2. `docs/<feature-id>-<nome-em-kebab-case>/plan.md`;
3. `docs/<feature-id>-<nome-em-kebab-case>/contract.md`.

Não salve dois arquivos se o terceiro falhar nas validações. Em particular, se houver qualquer critério de aceite em escopo sem item correspondente no `Coverage Manifest`, aborte a gravação dos três artefatos daquela feature.

Não crie issues durante a execução, pois `CREATE_ISSUES=no`. Essa configuração não altera as regras dos documentos, apenas desativa a etapa opcional de criação de issue.

## Skills obrigatórias

### Orquestração e formato dos artefatos

Carregue explicitamente:

- `spec-writer` em `.agents/skills/spec-writer/SKILL.md`;
- os templates `.agents/skills/spec-writer/references/feature-template.md` e `.agents/skills/spec-writer/references/contract-template.md`.

Use a skill como autoridade para:

- descoberta do projeto em duas camadas;
- modo single-feature e batch por wave;
- classificação de complexidade;
- estrutura do `spec.md` e do `plan.md`;
- estrutura e restrições do `contract.md`;
- filtro de critérios fora de escopo e dependências;
- hard coverage gate;
- validação anterior à gravação.

### Skills por tipo de decisão

Além do `spec-writer`, carregue somente as skills pertinentes aos componentes da feature e use-as explicitamente nas decisões e validações descritas no `spec.md`:

| Situação na feature | Skills a ativar | Uso obrigatório |
|---|---|---|
| Planejamento e execução de qualquer slice comportamental | `tdd` | Definir seams públicos, escrever primeiro um teste que falha, implementar somente o necessário para ficar verde e não acoplar testes a internos. A falha red não pode ser commitada; todo commit deve estar verde. |
| Qualquer artefato de backend, domínio, caso de uso, repositório, query, handler, gateway, erro ou composition root | `clean-arch` | Preservar dependência `domain` ← `usecase` ← `infra`, CQRS leve, entidades ricas, DI, autorização no caso de uso, validação de forma no handler e paths canônicos. |
| Modelagem do domínio, linguagem ubíqua, agregados, entidades e VOs | `clean-arch` | Aplicar DDD tático existente no projeto; não criar uma skill DDD paralela nem introduzir camadas estratégicas não exigidas pelo PRD. |
| Rotas Fastify, middleware, autenticação, serialização, erros HTTP ou API de parceiros | `fastify-best-practices` | Definir organização de plugins/rotas, ciclo de request, schemas, hooks, tratamento de erros e testes com `inject()`, sem substituir as regras de arquitetura. |
| Schema Prisma, migrações, conexão, transações, seed ou consultas | `prisma-orm-setup` | Preservar compatibilidade da versão detectada; em projeto novo, exigir versão explicitamente resolvida e documentada, sem assumir Prisma recente apenas por preferência. |
| Schema, índices, concorrência, locks, transações, filas em PostgreSQL ou consultas agregadas | `supabase-postgres-best-practices` | Validar modelagem, índices, integridade, acesso transacional e estratégia de locking/atualização condicional. A skill é aplicável a PostgreSQL, mesmo sem Supabase hospedado. |
| Páginas, componentes, data fetching, server/client boundaries ou route handlers em Next.js/React | `next-best-practices` | Separar Server/Client Components corretamente, escolher Route Handler ou Server Action de acordo com a responsabilidade e respeitar as convenções do App Router. |
| Componentes React/Next.js com fluxo de dados, navegação, listas, formulários ou estado visível | `vercel-react-best-practices` | Evitar waterfalls e estado derivado duplicado; limitar cliente/bundle e serialização ao necessário sem introduzir otimização especulativa. |
| Dockerfiles, Compose, serviços, dependências de inicialização, health checks, up/down ou isolamento | `docker-containerization` | Especificar orquestração local reproduzível, health checks, rede, volumes, ordem de prontidão e encerramento sem mover deploy para o escopo. |
| Fluxos críticos de browser, UI, autenticação, compra, check-in ou cancelamento | `e2e-testing-patterns` | Especificar poucos cenários Playwright independentes, estáveis, centrados no comportamento e alinhados aos contratos. |
| Tipos públicos, DTOs, contratos de API ou composição TypeScript complexa | `typescript-advanced-types` | Usar somente quando houver necessidade real de type safety compartilhada; não recomendar tipos sofisticados sem benefício observável. |
| Qualquer código recentemente implementado antes da revisão | `code-simplifier` | Remover complexidade, duplicação e abstrações sem propósito preservando exatamente o comportamento; não transformar simplificação em refatoração ampla. |
| Todo commit concluído | `code-review` | Acionar uma revisão isolada com eixos Standards e Spec usando `HEAD^...HEAD`; aguardar o resultado antes de iniciar a próxima subetapa. |
| Branches, commits, PRs, merges e histórico | `git-workflow-and-versioning` | Manter branches curtas, commits atômicos pequenos, mensagens explicativas, hooks ativos e integração rastreável em `master`. |
| Compatibilidade do triple com o ciclo de entrega | `implement-feature` e `evaluator` | Ler suas expectativas como contratos de consumo, mas não executá-las. O `spec.md` deve guiar estrutura; o `plan.md`, fases; e o `contract.md`, comportamento verificável e prerequisites autoráveis/exercitáveis. |

Não inclua no resultado uma skill técnica irrelevante apenas por ela existir no projeto. `tdd`, `clean-arch`, `code-simplifier`, `code-review` e `git-workflow-and-versioning` são transversais e obrigatórias em todas as features implementáveis. Quando uma decisão pertencer a mais de uma skill, a precedência é: PRD → convenções já observadas no código → `clean-arch` para estrutura → skill da tecnologia → boas práticas gerais documentadas como assumption.

## Matriz mínima de skills por feature

Use esta matriz como piso; acrescente outra skill apenas quando a descoberta do codebase justificar:

| Feature | Skills técnicas obrigatórias além de `spec-writer` |
|---|---|
| F01 Fundação da plataforma e harness | `clean-arch`, `fastify-best-practices`, `prisma-orm-setup`, `supabase-postgres-best-practices`, `docker-containerization`, `tdd`, `e2e-testing-patterns` |
| F02 Identidade, sessão e autorização | `clean-arch`, `fastify-best-practices`, `prisma-orm-setup`, `supabase-postgres-best-practices`, `next-best-practices`, `e2e-testing-patterns` |
| F03 Gestão e publicação de eventos | `clean-arch`, `fastify-best-practices`, `prisma-orm-setup`, `supabase-postgres-best-practices`, `next-best-practices`, `vercel-react-best-practices`, `tdd`, `e2e-testing-patterns` |
| F04 Compra, vagas e processamento do gateway | `clean-arch`, `fastify-best-practices`, `prisma-orm-setup`, `supabase-postgres-best-practices`, `tdd`, `e2e-testing-patterns`, `typescript-advanced-types` quando necessário para transições/DTOs |
| F05 Experiência do participante | `next-best-practices`, `vercel-react-best-practices`, `fastify-best-practices`, `tdd`, `e2e-testing-patterns` |
| F06 API de parceiros | `clean-arch`, `fastify-best-practices`, `prisma-orm-setup`, `supabase-postgres-best-practices`, `tdd`, `typescript-advanced-types` |
| F07 Check-in e painel operacional | `clean-arch`, `fastify-best-practices`, `prisma-orm-setup`, `supabase-postgres-best-practices`, `next-best-practices`, `vercel-react-best-practices`, `tdd`, `e2e-testing-patterns` |
| F08 Cancelamento e estorno | `clean-arch`, `fastify-best-practices`, `prisma-orm-setup`, `supabase-postgres-best-practices`, `next-best-practices`, `vercel-react-best-practices`, `tdd`, `e2e-testing-patterns` |

Para todas as features, considere também `implement-feature` e `evaluator` na etapa de validação de formato, sem tratá-los como geradores destes documentos. O `plan.md` deve ser executável sob o protocolo obrigatório do `AGENTS.md` e dos guias relevantes; quando isso conflitar com a divisão padrão da skill, prevalece o protocolo mais rigoroso de commits pequenos, revisão isolada e rastreabilidade.

## Leitura obrigatória antes de especificar

Leia integralmente ou no nível necessário para fundamentar decisões:

1. `docs/PRD.md`;
2. `AGENTS.md` e `.github/copilot-instructions.md`;
3. `spec-writer`, seus templates e as skills selecionadas pela matriz;
4. os manifests, scripts, configurações, ADRs e código existentes que permitam identificar:
   - runtime, linguagem, framework e layout;
   - persistência, ORM, migrações, seed e configuração de testes;
   - autenticação, autorização e transporte de sessão;
   - estilo de API, validação, serialização e erro;
   - testes unitários, integração, E2E e fixtures;
   - convenções de nomes, paths e arquitetura;
   - comandos de lint, typecheck, arquitetura e gates.

Siga o carregamento preguiçoso indicado no `AGENTS.md`: leia `docs/agent-guides/implementation.md` ao projetar slices, `docs/agent-guides/git-review-evaluation.md` ao definir commits/revisão/avaliação e `docs/agent-guides/parallelism.md` quando o alvo for uma wave ou permitir workstreams independentes. Replique no `plan.md` somente as invariantes aplicáveis; não copie os três guias para dentro do triple.

Se houver conflito entre código existente e PRD, o PRD continua sendo a fonte de verdade funcional; documente a divergência e escolha uma correção no spec. Não silencie incompatibilidades.

## Execução por feature

### 1. Resolver escopo e dependências

Extraia da seção 6:

- `Consumes`;
- `Provides`;
- `Core Scope`;
- `Full Scope additions`;
- `Capabilities`;
- `Experience`;
- `Error Handling`.

Extraia da seção 8:

- dependências transitivas;
- prioridade;
- wave;
- status de foundation.

Extraia da seção 9:

- critérios de aceite da feature;
- critérios de integração que esta feature possui, sem transferir comportamentos pertencentes a consumidores ou siblings.

Confira o estado real do repositório. Para batch mode, siga as regras do `spec-writer`: foundation sequencial quando não implementada, dependência externa ausente aborta somente a feature afetada e features já especificadas permanecem intactas.

### 2. Descobrir padrões

Não produza decisões genéricas sem exploração. A descoberta deve cobrir, no mínimo:

- TypeScript/Node.js e monorepo npm;
- Next.js/React e fronteira server/client;
- Fastify, Zod e formato de erro HTTP;
- Prisma, PostgreSQL, transações e migrações;
- sessão, cookie `HttpOnly`, papel e propriedade;
- worker/jobs, gateway simulado e processamento idempotente;
- Docker Compose, health checks, seed e teardown;
- Vitest e Playwright;
- estrutura `domain/usecase/infra`;
- convenção real de seed, fixtures, configuração de testes e mocks.

Expanda além dessa lista quando o projeto fornecer convenções úteis. Se o codebase ainda estiver vazio, registre assumptions explícitas; não invente paths como se já fossem convenções observadas.

### 3. Resolver decisões

Em modo single-feature, execute a entrevista da skill, uma pergunta por vez, com recomendação. Não pergunte algo já resolvido pelo PRD ou observado no código.

Em batch mode, aplique a política auto-accept:

- `Core Scope` apenas quando houver divisão Core/Full;
- padrões existentes mais frequentes ou mais recentes;
- default da indústria para lacunas técnicas não respondidas;
- toda decisão automática documentada em `Assumptions/Decisions`;
- todos os gates detectados incluídos e listados;
- nenhuma issue criada se `CREATE_ISSUES=no`.

## Regras específicas por documento

### `spec.md`

Use as sete seções do template, escalando profundidade pela complexidade real.

O spec deve:

- mapear `Consumes` e `Provides` para contratos e fronteiras;
- listar paths completos dos componentes afetados;
- refletir `domain/`, `usecase/` e `infra/` onde houver backend;
- definir arquivos, entidades/VOs, interfaces, use cases, handlers, adapters, queries e composição sem inserir código;
- fornecer contratos de API completos com exemplos de request/response e erros;
- definir modelo de dados com tipos, constraints, indexes e migration impact quando aplicável;
- tratar concorrência e atomicidade em F04, F07 e F08 com uma estratégia PostgreSQL verificável;
- manter preço pago histórico, estado do evento, estado do ingresso e `checkedIn` como conceitos distintos;
- definir tests específicos por arquivo/função/fluxo, incluindo concorrência, idempotência e limites temporais;
- registrar assumptions e traceability de cada bloco do PRD;
- manter em `spec.md` apenas a orientação de testes, sem tabela AC ↔ testes.

Não coloque a associação entre critérios de aceite e testes no `spec.md`. Essa associação pertence somente ao `Coverage Manifest` do `contract.md`.

### `plan.md`

Produza de 1 a 5 fases conforme a complexidade, com passos numerados de 1 a 3 frases. Cada passo deve ser um slice vertical commitável e, quando necessário, a fase ou a própria feature deve ser decomposta em subtarefas adicionais no `spec.md`; nenhum commit pode exceder o limite de revisão. Uma fase pode agrupar steps, mas o boundary de commit é o step, não a conclusão da fase:

- cada passo descreve O QUE fazer;
- cada passo referencia o spec para o COMO;
- cada slice entrega um comportamento observável e termina em commit verde;
- cada slice respeita TDD red → green localmente, sem commit no estado red;
- cada slice inclui testes de unidade e, quando a superfície exigir integração real, um teste de integração próprio que possa ser commitado separadamente;
- cada slice limita a alteração a no máximo 500 linhas de código produtivo adicionado ou modificado, excluindo testes, documentos, migrações geradas, lockfiles e artefatos gerados;
- cada slice nomeia gates e evidências mínimas: testes focados, testes de integração quando aplicável, lint, typecheck, build/execução e exercício de runtime;
- cada slice exige atualização de `docs/prd_progress.json` e do registro de execução da feature;
- cada slice termina com commit convencional e revisão isolada `code-review` dos dois eixos Standards/Spec;
- achados acionáveis da revisão são corrigidos pelo desenvolvedor em um commit novo, sem amend, seguido por nova revisão até que reste zero pendência;
- não crie fase exclusiva de testes;
- não replique detalhes de schema, colunas, métodos ou algoritmos;
- não inclua estimativa de tempo;
- não coloque código.

Organize o plano em slices verticais e respeite as dependências da seção 8. O plano de uma feature deve ser executável por `implement-feature`, com uma fase capaz de produzir um incremento validável e cada step funcionando como commit boundary. Quando uma fase ou step razoável ultrapassar 500 linhas de código produtivo, divida-o em mais fases ou subtarefas antes de salvar o triple.

Inclua na primeira fase a criação de `docs/<feature-id>-<nome-em-kebab-case>/implementation-progress.md`, com tabela auditável contendo slice, commit/assunto, gates executados, critérios/itens atendidos, resultado da revisão e eventuais desvios. Esse arquivo é o diário operacional da feature; não substitui `docs/prd_progress.json`, relatórios do `evaluator` nem o histórico Git.

### `contract.md`

Gere o contrato diretamente dos critérios de aceite, capacidades, experiência e erros do PRD, não como tradução interna do spec.

Ordem obrigatória:

1. título e linha italicizada de regeneração;
2. `## Prerequisites`;
3. `## Quality gates`, quando detectados;
4. `## Coverage Manifest`;
5. superfícies aplicáveis na ordem Service, HTTP API, CLI, UI, Worker, Event e E2E.

Regras obrigatórias:

- use os cinco subtítulos fixos de prerequisites e omita os vazios;
- nunca conflite `Persistent state` com `Static inputs`;
- todo handle referenciado em item precisa ser declarado;
- não deixe prerequisites órfãos;
- apenas prerequisites satisfazíveis pela feature ou por sua closure de dependências;
- aplique o Preparation Pattern quando um teste precisar de infraestrutura de sibling fora da closure;
- `Service` só existe com consumidor externo real;
- itens são comportamentais, nunca por classe, método, VO, arquivo ou teste interno;
- IDs seguem `<SURFACE>-<CAPABILITY>-<NN>`, sem prefixo de feature;
- `when` contém uma ação atômica;
- `then` contém observações atômicas, verificáveis pela surface e limitadas;
- o manifest usa o texto integral/verbatim dos critérios em escopo da seção 9;
- critérios cross-feature são filtrados silenciosamente do manifest quando sua verificação pertence a outra feature;
- 100% dos critérios em escopo precisam ter pelo menos um item;
- números e mensagens do PRD devem ser preservados literalmente, incluindo `5` vagas, `30` compras, `5/25`, `2–5s`, `30–40s`, `10s`, códigos HTTP e textos de UI.

O contrato deve ser consumível sem conhecimento de ferramenta ou agente, e deve ser diretamente exercitável pelo `evaluator`.

## Invariantes específicas da Catraca

Todos os documentos devem refletir, quando no escopo da feature:

- PostgreSQL é a fonte única de verdade;
- a lotação nunca é excedida;
- compra web e compra de parceiro usam a mesma operação de reserva e domínio;
- uma compra nasce `pending`, ocupa vaga e responde antes do gateway terminar;
- somente `pending` aceita aprovação, recusa ou transição tardia;
- recusa libera vaga de forma idempotente;
- cancelamento é terminal e impede nova reserva, edição, republicação, venda e check-in;
- gateway tardio não altera `cancelled` ou `refunded`;
- checkout/cancelamento/reembolso não modifica o preço histórico pago;
- acesso de organizador é limitado por papel e propriedade sem vazar dados;
- API de parceiros valida autenticação antes de corpo, recurso ou vaga;
- catálogo, painel, check-in e cancelamento observam o mesmo estado persistido;
- nenhuma atualização em tempo real é exigida; recarga pode observar o estado mais recente.

## Validação antes de salvar

Execute os checklists completos do `spec-writer` e, adicionalmente, confirme:

- [ ] os três caminhos existem apenas após todas as validações;
- [ ] a feature, wave e dependências correspondem ao PRD;
- [ ] as decisões das skills foram incorporadas sem criar conflitos arquiteturais;
- [ ] não há AC ↔ teste no `spec.md`;
- [ ] não há código de implementação no `spec.md` nem detalhe interno no `plan.md`;
- [ ] `contract.md` começa com prerequisites, gates e manifest na ordem exigida;
- [ ] cada item do manifest referencia um ID existente;
- [ ] nenhum item depende de feature fora da closure;
- [ ] todos os critérios em escopo da feature têm cobertura;
- [ ] errors HTTP, tempos, mensagens e limites numéricos correspondem exatamente à seção 9;
- [ ] os prerequisites permitem criação pela `implement-feature` e execução pela `evaluator`;
- [ ] nenhum segredo, credencial real ou token aparece nos documentos;
- [ ] os arquivos foram relidos após a gravação.
- [ ] o plano explicita slices menores ou iguais a 500 linhas de código produtivo;
- [ ] cada slice declara TDD, gates, execução, progresso, critérios atendidos, commit e revisão isolada;
- [ ] nenhum plano sugere commit red, amend para esconder correções ou avanço sem aguardar revisão;
- [ ] o fluxo de branches aponta exclusivamente para `feature/*`, `fix/*`, `merge/*` e integração final em `master`;
- [ ] o triple preserva a separação entre desenvolvedor, `code-review` e `evaluator`.

## Protocolo obrigatório para implementação futura

O prompt de criação dos specs não executa código, mas deve projetar o trabalho para cumprir o protocolo abaixo:

1. criar uma branch curta a partir de `master`: `feature/Fxx-<nome>` ou `fix/Fxx-<nome>`;
2. iniciar a feature em `docs/prd_progress.json` e executar cada slice por TDD, DDD tático e Clean Architecture;
3. rodar testes focados, lint, typecheck, build/compilação, exercício de runtime e integração quando a subetapa produzir fronteira externa;
4. executar `code-simplifier` sobre o escopo recém-modificado;
5. atualizar `docs/prd_progress.json` e `implementation-progress.md`, incluindo critérios/itens tocados;
6. confirmar o limite de 500 linhas de código produtivo;
7. fazer commit atômico com Conventional Commits e hooks ativos;
8. o agente desenvolvedor aciona um subagente novo de `code-review`, fixa `HEAD^...HEAD`, fornece `spec.md`, `contract.md`, `AGENTS.md` e aguarda Standards + Spec;
9. o subagente apenas revisa; o agente desenvolvedor corrige cada achado em commit novo e repete o ciclo até Standards = 0 e Spec = 0 pendências;
10. o agente só avança à próxima subetapa após revisão limpa;
11. ao término da feature, `evaluator` verifica o contrato em contexto isolado e persiste o relatório; depois a feature segue por PR para `master`, sem push/commit direto na branch protegida.

Qualquer bloqueio real, falha de gate ou ausência de ambiente deve ser registrado explicitamente como bloqueado. É proibido marcar sucesso por substituto, aceitar fallback em produção ou contornar gate com `--no-verify`, `skip`, segredo, mock produtivo ou alteração do teste para acomodar a implementação.

## Resultado final esperado

Relate de forma compacta:

- feature e nível de complexidade;
- caminhos dos três artefatos;
- número de fases do plano;
- número de itens do contrato por surface;
- total de critérios cobertos no formato `N/N`;
- assumptions relevantes ou bloqueios objetivos;
- nenhuma explicação promocional, apenas o status verificável.
