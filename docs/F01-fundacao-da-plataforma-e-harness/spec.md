# Especificação Técnica: Fundação da plataforma e harness

## 1. Visão Geral Técnica

### O que

F01 estabelece o baseline executável do monorepo Catraca: workspaces `apps/web` e `apps/backend`, TypeScript estrito, frontend Next.js/React, API Fastify, Prisma com PostgreSQL 16, gateway de pagamento simulado, worker persistente no processo do backend, testes Vitest/Playwright e Docker Compose. A feature também entrega o harness de ciclo de vida (`up`, `down` e `gates`), seed idempotente, health checks, configuração de testes, documentação operacional e estrutura de artefatos que as features seguintes consumirão.

### Por quê

A fundação precisa remover dependência de estado local, configuração manual e decisões divergentes entre agentes. Em um clone limpo, o mesmo conjunto de comandos deve instalar dependências, construir ou iniciar serviços, aplicar migrações, carregar a seed e somente então declarar o ambiente pronto. O backend nasce com fronteiras `domain`, `usecase` e `infra`, composição centralizada, acesso a ambiente isolado em `config/` e contratos públicos que suportam BFF e API de parceiros sem acoplar features futuras a detalhes de Prisma ou Fastify.

### Escopo

**Incluído:**

- Monorepo npm com `apps/backend` e `apps/web`.
- Configuração compartilhada de TypeScript, ESLint, Vitest, Playwright, lint, typecheck, build, arquitetura e gates.
- Docker Compose com PostgreSQL 16, backend e web; health checks, rede e volume persistente.
- Prisma, migração inicial, conexão PostgreSQL, seed idempotente de dois organizadores e um participante.
- Estrutura Clean Architecture no backend, composition root, servidor Fastify, endpoint de saúde e tratamento HTTP central.
- BFF same-origin em Next.js, encaminhando corpo, cabeçalhos, status e cookie `HttpOnly` ao Fastify sem CORS entre produtos.
- Porta de gateway simulado, configuração dos cinco finais de cartão e worker persistido no processo do backend, sem Redis ou serviço externo.
- Comandos `npm run up`, `npm run down` e `npm run gates`, com falha explícita, logs e saída não zero.
- Configuração `.env.test`, `tests/fixtures` e `tests/mocks`, sem chaves externas.
- `README`, `AGENTS.md`, mapa de artefatos, estado `docs/prd_progress.json`, pasta de relatórios e protocolo de avaliação imutável.
- Preparações verificáveis para consumo de F02, F03, F04 e F06, sem implementar essas features.
- Validação do protocolo de entrega: branches `feature/*`, commits ≤ 500 linhas produtivas, revisão Standards/Spec e avaliação independente.

**Fora do escopo:**

- Regras de cadastro, sessão e autorização de F02.
- Entidades e fluxos de evento de F03.
- Reserva real, ingresso e execução de compra de F04.
- API de parceiros, telas do participante, check-in e cancelamento.
- Deploy em nuvem, Kubernetes, observabilidade distribuída, atualização em tempo real e segredos de produção.

### Complexidade e rastreabilidade

F01 é **complexa** por estabelecer várias camadas, processos, persistência, testes e integração, embora não exponha a superfície completa do produto. A definição funcional vem de `docs/PRD.md` §§ 6 e 9, especialmente `F01. Fundação da plataforma e harness`; os critérios de integração atribuídos a F01 são exercitáveis por meio do Preparation Pattern. Os blocos `Provides`, `Capabilities`, `Experience` e `Error Handling` informam, respectivamente, limites públicos, estrutura técnica, experiência operacional e respostas de falha.

## 2. Impacto de Arquitetura

### Diagrama de contexto

```mermaid
flowchart LR
    U["Usuário ou browser"] --> W["apps/web (Next.js)"]
    W --> BFF["BFF same-origin / Route Handlers"]
    BFF --> BE["apps/backend (Fastify)"]
    P["Cliente parceiro futuro"] --> BE
    BE --> CR["main.ts - composition root"]
    CR --> UC["usecase/"]
    UC --> DM["domain/"]
    CR --> INF["infra/"]
    INF --> PG[("PostgreSQL 16")]
    INF --> GW["Gateway simulado local"]
    INF --> WK["Worker persistente no processo"]
    WK --> PG
    H["npm run up/down/gates"] --> DC["Docker Compose"]
    DC --> PG
    DC --> BE
    DC --> W
```

### Fronteiras e fluxo de dependências

O navegador usa somente a origem web. As Route Handlers de `apps/web` funcionam como BFF de servidor: recebem a requisição same-origin, validam seu próprio contrato externo, encaminham corpo e cabeçalhos permitidos para a URL interna do Fastify e devolvem status, corpo e `Set-Cookie` sem disponibilizar tokens ao JavaScript cliente. A Fastify permanece diretamente acessível para integrações de parceiro.

No backend, `domain/` não importa frameworks, banco ou I/O; `usecase/` importa somente contratos de `domain/`; `infra/` adapta HTTP, Prisma, gateway e worker; `src/main.ts` é o composition root. O banco é a única fonte persistida: jobs do worker, dados de seed e integrações futuras são transacionais e recuperáveis após reinício. Docker Compose orquestra a rede interna, mas os comandos de saúde são observáveis tanto pelo host quanto pelo processo de inicialização.

### Componentes afetados

| Área | Componente | Impacto |
|---|---|---|
| Raiz | Workspace e scripts | Coordena build, testes, ciclo de vida e gates |
| Web | App Router e BFF | Origem única para browser e encaminhamento de sessão |
| Backend | Fastify e Clean Architecture | Composition root, saúde, erro HTTP e plugins |
| Persistência | Prisma e PostgreSQL | Migrações, seed, conexão e transações |
| Assíncrono | Gateway e worker | Simulação local e jobs persistentes recuperáveis |
| Harness | Docker e Node | Subida, parada, prontidão, diagnóstico e limpeza |
| Verificação | Vitest, Playwright e scripts | Unitário, integração, E2E, arquitetura e infraestrutura |
| Governança | Documentos e estado | Rastreabilidade de specs, contratos, relatórios e waves |

## 3. Decisões Técnicas e Assumptions

| Decisão | Abordagem escolhida | Alternativa considerada | Trade-off aceito |
|---|---|---|---|
| Monorepo | npm workspaces com `apps/web` e `apps/backend` | Repositórios separados ou pnpm/yarn | npm mantém a exigência de Node/npm; depende menos de ferramentas |
| Runtime | Node.js LTS ativo, versão exata fixada no manifesto e CI | Última versão major | Menor surpresa para Linux/macOS e avaliador |
| Frontend | Next.js App Router + React | SPA independente | BFF em uma única origem e SSR; mais cuidado em limites Server/Client |
| Backend | Fastify com plugins e adapters de `infra/` | Express ou rotas diretas | Menos conveniência popular, maior schema/performance previsíveis |
| Validação | Zod nos handlers e configuração; tipos nos contratos | Validação ad hoc | Duplicação declarativa controlada por adaptadores |
| Arquitetura | DDD tático + Clean Architecture estrita | Camadas anêmicas ou módulos por framework | Mais arquivos na fundação, dependências verificáveis |
| ORM | Prisma 8, release publicado e fixado durante F01 | Prisma 6/7 ou SQL puro | Exige resolução prévia da release e do suporte PostgreSQL |
| Banco | PostgreSQL 16 em Docker e `DATABASE_URL` única | SQLite local | Reproduz o alvo real; requer Docker |
| Assíncrono | Jobs PostgreSQL, claim seguro no worker do backend | Redis/BullMQ | Menos serviços, mas F01 deve expor retomada e observabilidade local |
| Gateway | Adapter local simulado e configurável | API real ou mock global | Determinismo sem chave; produção nunca recebe o mock por acidente |
| Containers | Um `docker-compose.yml` com serviços e health checks | Scripts de processos locais | Docker é requisito e garante isolamento/repetição |
| Comandos | `npm run up/down/gates` chamando scripts Node | Make ou binários específicos | Funciona em shell Linux/macOS e não requer pacote global |
| BFF | Route Handlers de servidor sem `NEXT_PUBLIC_*` para URL interna | Proxy externo/Nginx | Menos infraestrutura; exige repasse cuidadoso de cookies |
| Seed | `prisma/seed.ts` com upsert por e-mail normalizado | SQL solto | Idempotência sem duplicação e mesma configuração Prisma |
| Testes | Vitest, Fastify `inject()`, testes Prisma reais e Playwright crítico | Apenas unitários | Maior custo inicial, melhor confiança no harness |
| Avaliação | Contrato exercitável por contexto separado; relatório imutável | Autoavaliação do implementador | Mais disciplina de artefatos e estado |

### Assumptions autoaceitas para este bootstrap

1. Como o código de produto está greenfield, os templates locais de `clean-arch` definem paths, sufixos e gates; diferenças necessárias para o monorepo serão limitadas a `apps/backend` e `apps/web`.
2. A release de Prisma será a versão 8 estável mais recente publicada no início da implementação, fixada em `package.json` e `package-lock.json`; o triple não fixa um número ainda não verificado.
3. Node.js LTS significa a release LTS ativa suportada por Next.js/Prisma naquele momento, documentada no `package.json` e na seção de pré-requisitos.
4. Credenciais da seed são públicas de desenvolvimento, não segredos: `organizer-a@catraca.local`, `organizer-b@catraca.local` e `participant@catraca.local`, com senha local documentada. Nunca serão usadas como credenciais externas.
5. A chave de parceiro é um valor local de desenvolvimento documentado, não uma credencial real.
6. `tests/fixtures/` é a convenção de fixtures; `tests/mocks/` é a convenção de mocks; `.env.test` é a configuração de teste; `apps/backend/prisma/seed.ts` é a convenção de estado persistente.
7. Sem scripts/manifests de produto existentes, `## Quality gates` é omitido do contrato inicial. Isso é uma exceção documental, não uma ausência no produto: a spec e o plano exigem criar `npm run gates` e registrá-lo nos contratos futuros.
8. O worker roda no processo do backend sem Redis. Jobs ainda não ligados a compras podem ser exercitados por um seam de preparação definido por F01.
9. Os critérios de F01 que dependem de artefatos futuros usam o Preparation Pattern: F01 entrega validadores, fixtures e manifests testáveis; os contratos posteriores mantêm seus comportamentos próprios.
10. A branch padrão é `master`; toda implementação ocorre em `feature/F01-fundacao-da-plataforma-e-harness` ou `fix/*` e integra por PR.
11. Cada step do plano é um commit boundary e deve permanecer verde. O limite de 500 linhas conta somente código produtivo, excluindo testes, documentação, migrations geradas, lockfiles e artefatos gerados.

## 4. Visão de Componentes

### Raiz e harness

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `package.json` | Novo | Workspace e comandos públicos | Workspaces; comandos up/down/gates; lint/typecheck/build/test |
| `package-lock.json` | Novo, gerado | Determinismo | Fixar árvore npm e versões resolvidas |
| `.gitignore` | Novo | Higiene | Excluir ambientes, dependências, saídas e logs locais |
| `.env.example` | Novo | Configuração documentada | URLs, portas, banco e identificadores locais sem segredo |
| `.env.test` | Novo | Configuração de testes | Banco efêmero, timeouts, atrasos curtos e URLs |
| `docker-compose.yml` | Novo | Orquestração local | PostgreSQL, backend e web; health checks, rede e volume |
| `scripts/harness.mjs` | Novo | Entrada única do ciclo de vida | Resolver `up`, `down`, `gates`; diagnóstico e códigos de saída |
| `scripts/up.mjs` | Novo | Subida reproduzível | Pré-checar ferramentas/portas, compor, migrar, seed e aguardar saúde |
| `scripts/down.mjs` | Novo | Teardown integral | Parar recursos do projeto e confirmar que portas ficaram indisponíveis |
| `scripts/gates.mjs` | Novo | Gate agregador | Executar lint, typecheck, arquitetura, unitário, integração, E2E e build |
| `scripts/check-artifacts.mjs` | Novo | Integridade documental | Validar triple, manifests, estado, relatórios e mapa |
| `scripts/check-git-delivery.mjs` | Novo | Entrega Git/GitHub | Validar imutabilidade, estado da branch e links de PR quando disponíveis |
| `scripts/check-preparation.mjs` | Novo | Preparation Pattern | Exercitar seams mínimos dos contratos de F02/F03/F04/F06 sem produto completo |
| `scripts/check-architecture.ts` | Novo | Fronteiras | Impedir imports/regras incompatíveis no backend |
| `.github/workflows/ci.yml` | Novo | Reprodutibilidade em CI | Instalar, subir dependências necessárias e rodar gates |
| `README.md` | Novo | Manual operacional | Pré-requisitos, comandos, URLs, credenciais, mapa, decisões e PRs |
| `AGENTS.md` | Modificado | Índice de agentes | Comandos, mapa, regras, limites e protocolo de entrega |

### Web

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/web/package.json` | Novo | Workspace web | Next.js, React, scripts de dev/build/lint/typecheck |
| `apps/web/next.config.ts` | Novo | Configuração Next.js | Limitar saída do servidor e habilitar execução no container |
| `apps/web/tsconfig.json` | Novo | TypeScript web | Strict mode, aliases e resolução App Router |
| `apps/web/app/layout.tsx` | Novo | Layout raiz | Metadados e shell básico observável |
| `apps/web/app/page.tsx` | Novo | Página inicial de readiness | Sinalizar produto web pronto sem implementar vitrine |
| `apps/web/app/api/[...path]/route.ts` | Novo | BFF same-origin | Encaminhar métodos ao Fastify e preservar cookie/status/corpo |
| `apps/web/lib/backend.ts` | Novo | Cliente interno de servidor | Resolver URL interna sem exposição pública |
| `apps/web/Dockerfile` | Novo | Imagem web | Build e execução Next.js não root |
| `apps/web/.env.example` | Novo | Configuração web | URL interna, URL pública e porta |
| `apps/web/tests/e2e/harness.spec.ts` | Novo | E2E de fundação | Confirmar origem única, readiness e ausência de CORS dependente |

### Backend e arquitetura

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/backend/package.json` | Novo | Workspace backend | Fastify, Prisma, Vitest e scripts do workspace |
| `apps/backend/tsconfig.json` | Novo | TypeScript backend | Strict, aliases, Node ESM e saída |
| `apps/backend/eslint.config.mjs` | Novo | Regras backend | Quality, no `process.env` fora de config e restrições Clean Architecture |
| `apps/backend/.dependency-cruiser.cjs` | Novo | Direção de dependências | Impedir infra/usecase em `domain` e reversões |
| `apps/backend/knip.json` | Novo | Código órfão | Detectar exports e arquivos não usados |
| `apps/backend/Dockerfile` | Novo | Imagem backend | Multi-stage, usuário não root, migração iniciada pelo harness |
| `apps/backend/.env.example` | Novo | Configuração backend | Porta, nível de log e `DATABASE_URL` local |
| `apps/backend/src/config/env.ts` | Novo | Único leitor de ambiente | Validar configuração tipada e defaults de teste |
| `apps/backend/src/domain/_shared/errors.ts` | Novo | Erros compartilhados | Hierarquia de erros de aplicação e HTTP |
| `apps/backend/src/domain/_shared/id.vo.ts` | Novo | Identificadores | VO base para IDs de domínio |
| `apps/backend/src/domain/_shared/unit-of-work.ts` | Novo | Transação | Contrato opt-in para trabalhos atômicos |
| `apps/backend/src/domain/health/database-health.gateway.ts` | Novo | Porta de saúde | Abstrair leitura real do banco |
| `apps/backend/src/domain/foundation/job.repository.ts` | Novo | Persistência de jobs | Contrato de claim, conclusão e retry de jobs |
| `apps/backend/src/domain/foundation/payment-gateway.gateway.ts` | Novo | Porta de gateway | Contrato de decisão assíncrona sem transportar cartão persistido |
| `apps/backend/src/usecase/health/get-health.usecase.ts` | Novo | Saúde lógica | Verificar dependências internas via porta |
| `apps/backend/src/usecase/health/get-health.dto.ts` | Novo | DTO de saúde | Forma serializável da resposta |
| `apps/backend/src/usecase/foundation/process-payment-job.usecase.ts` | Novo | Seam preparatório | Orquestrar um job de teste sem conhecer evento/ingresso |
| `apps/backend/src/infra/http/fastify-server.ts` | Novo | Servidor Fastify | Plugins, erro central e rotas |
| `apps/backend/src/infra/http/index.ts` | Novo | Construtor de rotas | Único barrel permitido de composição HTTP |
| `apps/backend/src/infra/http/error-handler.ts` | Novo | Mapeamento de erros | Erros conhecidos, sem stack trace ao cliente |
| `apps/backend/src/infra/http/types.ts` | Novo | Tipos HTTP | Contratos framework-agnósticos de request/response |
| `apps/backend/src/infra/http/health/get-health.handler.ts` | Novo | Health handler | Validar shape, chamar caso de uso e mapear resposta |
| `apps/backend/src/infra/http/health/health.routes.ts` | Novo | Rota de saúde | Registrar `GET /health` |
| `apps/backend/src/infra/gateway/prisma-database-health.gateway.ts` | Novo | Saúde Prisma | Consultar PostgreSQL sem vazar ORM |
| `apps/backend/src/infra/gateway/simulated-payment.gateway.ts` | Novo | Gateway local | Produzir aprovação/recusa e atraso pelos finais especificados |
| `apps/backend/src/infra/repository/foundation/job.prisma.repository.ts` | Novo | Jobs persistentes | Claim seguro, transação e recuperação de jobs |
| `apps/backend/src/infra/worker/payment-job.worker.ts` | Novo | Worker em processo | Polling com shutdown limpo e paralelismo limitado |
| `apps/backend/src/main.ts` | Novo | Composition root | Instanciar adaptadores, worker, servidor e encerrar recursos |

### Banco, seed, fixtures e testes

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/backend/prisma/schema.prisma` | Novo | Schema inicial | Usuário fundacional, job persistente e enum de execução |
| `apps/backend/prisma/migrations/<timestamp>_foundation/migration.sql` | Novo, gerado | Migração inicial | Criar constraints e índices da base |
| `apps/backend/prisma/seed.ts` | Novo | Estado de desenvolvimento | Upsert de dois organizadores e um participante |
| `tests/fixtures/foundation/preparation-manifest.json` | Novo | Fixture de preparação | Declarar contratos mínimos simulados de F02/F03/F04/F06 |
| `tests/fixtures/foundation/artifact-report.json` | Novo | Fixture de harness | Representar triples, relatórios e estado completos |
| `tests/mocks/payment-gateway.mock.ts` | Novo | Gateway determinístico | Reduzir tempo sem alterar o adapter de produção |
| `tests/integration/harness-lifecycle.spec.ts` | Novo | Integração do harness | Subir, migrar, seed, health e reiniciar |
| `tests/integration/foundation-database.spec.ts` | Novo | Integração Prisma | Migração, transação e seed idempotente |
| `tests/integration/fastify-health.spec.ts` | Novo | Integração Fastify | Exercitar servidor via `inject()` |
| `tests/integration/bff-cookie-forwarding.spec.ts` | Novo | Integração BFF | Corpo/status/cookies permitidos e nenhuma exposição cliente |
| `tests/unit/check-artifacts.spec.ts` | Novo | Unitário do validador | Distinguir trees completos, órfãos e relatórios inválidos |
| `tests/unit/check-preparation.spec.ts` | Novo | Unitário de preparação | Cobrir seams de F02/F03/F04/F06 |
| `tests/unit/simulated-payment.gateway.spec.ts` | Novo | Unitário do gateway | Mapear finais e faixas temporais configuráveis |
| `tests/unit/payment-job.worker.spec.ts` | Novo | Unitário do worker | Claim, retry, idempotência e recuperação |
| `tests/e2e/foundation.e2e.spec.ts` | Novo | E2E de infraestrutura | Clone-like up/down/up e browser same-origin |

## 5. Contratos de API, CLI e Harness

### `GET /health`

- **Método:** GET
- **Caminho:** `/health`
- **Autenticação:** nenhuma
- **Uso:** host do Compose, `npm run up` e observadores
- **Resposta de sucesso:** 200

| Campo | Tipo | Descrição |
|---|---|---|
| `status` | `"ok"` | Todas as dependências críticas estão prontas |
| `database` | `"ok"` | PostgreSQL respondeu à consulta de saúde |
| `worker` | `"running"` | Worker foi iniciado no processo backend |
| `gateway` | `"simulated"` | Adapter padrão está ativo |

```json
{
  "status": "ok",
  "database": "ok",
  "worker": "running",
  "gateway": "simulated"
}
```

**Falhas:** o health endpoint só responde 200 quando todas as condições são verdadeiras. Se o banco ou worker não estiver saudável, responde `503` com `{"error":"service_not_ready"}` e logs diagnósticos, nunca stack trace. Falha de migração ou seed não permite que o servidor seja anunciado como pronto.

### BFF `apps/web/app/api/[...path]/route.ts`

O BFF aceita métodos usados pelas features futuras e encaminha para o Fastify interno. Ele rejeita hosts não permitidos, não aceita URL de destino do cliente, repassa `cookie` apenas no servidor e serializa `Set-Cookie` de retorno. O navegador não conhece `BACKEND_INTERNAL_URL` e não acessa Fastify diretamente.

| Direção | Garantia |
|---|---|
| Browser → web | Apenas origem web e caminho `/api/*` |
| Web → backend | Corpo, método, query e cabeçalhos permitidos |
| Backend → web | Status, corpo, headers permitidos e `Set-Cookie` |
| Web → browser | Nenhum segredo, cookie não exposto ao JavaScript |

```json
{
  "requestUrl": "/api/foundation/preparation?consumer=F02",
  "targetUrl": "http://backend:4000/api/foundation/preparation?consumer=F02",
  "credentialTransport": "server-side cookie forwarding"
}
```

### Contrato interno de preparação

`GET /api/foundation/preparation` é privado ao harness F01 e está habilitado somente em ambientes `test` ou `development`. Recebe `consumer` e devolve quais recursos da fundação estão disponíveis para aquele consumidor. Ele não emula o produto de F02–F06 e deve ser removido ou mantido explicitamente bloqueado em produção.

```json
{
  "consumer": "F04",
  "capabilities": [
    "postgresql-transaction",
    "persistent-job-claim",
    "simulated-gateway",
    "fastify-health"
  ]
}
```

Erros esperados: `400 {"error":"invalid_consumer"}` para consumidor desconhecido e `404` fora dos ambientes local/teste.

### Gateway simulado

| Final do cartão | Resultado | Faixa padrão |
|---|---|---|
| `0001` | `approved` | 2–5 s |
| `0002` | `declined` | 2–5 s |
| `0003` | `approved` | 30–40 s |
| `0004` | `declined` | 30–40 s |
| qualquer outro final | `declined` | 2–5 s |

Somente os últimos quatro dígitos chegam ao adapter de gateway. O número completo não é persistido, devolvido, logado ou incluído em jobs. O ambiente de teste pode substituir tempos por valores explicitamente configurados; o modo padrão mantém exatamente as faixas do desafio.

### Contratos do worker

O worker lê jobs de PostgreSQL no processo do backend, reivindica cada job uma única vez com política transacional, processa jobs independentes e faz shutdown limpo. Um job de preparação contém payload sem PII financeira e registra estado recuperável. Reentrega não duplica efeito terminal. Concorrência real e `SKIP LOCKED` ou atualização condicional serão escolhidas na implementação de forma compatível com Prisma/PostgreSQL e verificadas por teste de integração.

### CLI de ciclo de vida

| Comando | Saída de sucesso | Falha relevante |
|---|---|---|
| `npm run up` | Web/API acessíveis, migração e seed concluídas | Ferramenta ausente, porta ocupada, migração, seed ou health falham; sai ≠ 0 |
| `npm run down` | Recursos do projeto encerrados | Recurso conhecido não termina; sai ≠ 0 |
| `npm run gates` | Todos os gates passam | Primeiro gate/suite que falhar produz código ≠ 0 e evidência |

`up` deve ser idempotente quanto ao Docker, migração e seed. `down` não pode encerrar recursos de outros projetos: remove somente containers, rede, volume/processos rotulados pelo projeto. O volume pode persistir entre `down/up`, pois a seed idempotente restaura o estado sem duplicar; modo de limpeza de volume explícito não faz parte do comando padrão.

### Gates obrigatórios futuros

O agregador deve incluir, por ordem escolhida para diagnóstico:

1. lint de raiz, backend e web;
2. typecheck de todos os workspaces;
3. arquitetura/dependências, ciclos e exports;
4. testes unitários Vitest;
5. testes de integração Fastify/Prisma;
6. testes Playwright;
7. build dos workspaces;
8. `git diff --check` e scan de segredos;
9. exercício mínimo de runtime.

O fato de o contrato F01 omitir `## Quality gates` não altera essa obrigação: ele descreve uma ausência no momento da geração documental, antes dos scripts existirem.

## 6. Modelo de Dados

### Convenções

- PostgreSQL 16, timestamps em `TIMESTAMPTZ`.
- IDs opacos gerados no domínio e persistidos como UUID; consumidores os tratam como strings.
- Restrições no banco complementam invariantes, nunca substituem o domínio.
- Prisma usa a conexão de `config/`; migrations são versionadas e seed usa transação/upsert.
- Jobs armazenam somente payload mínimo permitido, sem número completo de cartão.

### Tabela `users` (fundação de seed)

| Coluna | Tipo | Nulo | Default | Descrição |
|---|---|---:|---|---|
| `id` | UUID | Não | UUID gerado | Identificador opaco |
| `email` | `varchar(320)` | Não | — | E-mail normalizado e único |
| `name` | `varchar(120)` | Não | — | Nome de exibição |
| `password_hash` | `text` | Não | — | Hash adaptativo, nunca senha |
| `role` | `varchar(20)` | Não | — | `organizer` ou `participant` |
| `created_at` | `timestamptz` | Não | `now()` | Criação |
| `updated_at` | `timestamptz` | Não | `now()` | Última atualização |

**Índices e constraints:**

| Nome | Tipo | Definição | Propósito |
|---|---|---|---|
| `pk_users` | PRIMARY KEY | `id` | Identidade |
| `uq_users_email` | UNIQUE btree | `lower(email)` ou coluna normalizada | Seed idempotente e login futuro |
| `ck_users_role` | CHECK | `role IN ('organizer','participant')` | Papel limitado à seed/fundação |

### Tabela `foundation_jobs`

| Coluna | Tipo | Nulo | Default | Descrição |
|---|---|---:|---|---|
| `id` | UUID | Não | UUID gerado | ID do job |
| `kind` | `varchar(80)` | Não | — | Tipo, inicialmente `payment_preparation` |
| `payload` | `jsonb` | Não | `{}` | Dados mínimos, sem cartão completo |
| `status` | `varchar(20)` | Não | `pending` | `pending`, `processing`, `completed`, `failed` |
| `attempts` | `integer` | Não | `0` | Tentativas, mínimo zero |
| `available_at` | `timestamptz` | Não | `now()` | Quando pode ser reivindicado |
| `locked_at` | `timestamptz` | Sim | — | Claim ativo |
| `completed_at` | `timestamptz` | Sim | — | Conclusão terminal |
| `last_error` | `text` | Sim | — | Mensagem sanitizada |
| `created_at` | `timestamptz` | Não | `now()` | Criação |

**Índices e constraints:**

| Nome | Tipo | Definição | Propósito |
|---|---|---|---|
| `pk_foundation_jobs` | PRIMARY KEY | `id` | Identidade |
| `ix_jobs_claim` | btree | `(status, available_at)` | Seleção de jobs reivindicáveis |
| `ix_jobs_processing` | btree parcial | `(locked_at) WHERE status = 'processing'` | Recuperação/diagnóstico |
| `ck_jobs_status` | CHECK | enum textual permitido | Integridade de estado |
| `ck_jobs_attempts` | CHECK | `attempts >= 0` | Integridade de contador |

### Impacto de migração

A migração inicial cria `users` e `foundation_jobs`, índices e constraints. F02 poderá estender identidade/sessão sem recriar os usuários seedados. F04 deverá evoluir o modelo de job para vincular uma reserva na mesma transação; até lá F01 oferece apenas o mecanismo genérico de persistência e claim. A seed executa upsert por e-mail normalizado, atualizando somente atributos declarados da conta e nunca criando duplicatas.

## 7. Estratégia de Testes

### Seams públicos

1. CLI/harness: comandos, saída, exit code e efeito em processos/containers.
2. HTTP Fastify: `inject()` contra rotas e error handler.
3. Banco Prisma: migração, seed, constraint e comportamento transacional real.
4. BFF same-origin: Route Handler com browser/server e cookies.
5. Gateway/worker: porta pública do adapter e conclusão observável de job.
6. Filesystem/Git: validadores de artefatos, estado e relatórios.
7. E2E: browser e ciclo completo `up/down/up`.

### Testes unitários

| Arquivo | Funções/casos específicos | Assertivas principais |
|---|---|---|
| `tests/unit/simulated-payment.gateway.spec.ts` | `decides approved for 0001 within short window`, `decides declined for 0002 within short window`, `honors delayed 0003`, `honors delayed 0004`, `declines other suffixes` | Resultado, faixa padrão e override testável |
| `tests/unit/payment-job.worker.spec.ts` | `processes one claimed job`, `does not repeat completed job`, `makes failed job recoverable`, `claims independent jobs safely` | Transições e ausência de efeito duplicado |
| `tests/unit/check-artifacts.spec.ts` | `accepts complete feature triple`, `rejects missing contract`, `accepts manifest coverage`, `rejects orphan report`, `rejects mutable report history` | Diagnóstico estável e exit code |
| `tests/unit/check-preparation.spec.ts` | `exposes F02 identity readiness`, `exposes F03 persistence seam`, `exposes F04 transaction and worker seam`, `exposes F06 Fastify seam`, `rejects unknown consumer` | Capacidades preparadas e sem simular produto |
| `apps/backend/src/usecase/health/get-health.usecase.spec.ts` | `reports ready when dependencies are ready`, `reports unready when database fails` | DTO e erro de prontidão sem I/O |

### Testes de integração

| Arquivo | Funções/casos específicos | Assertivas principais |
|---|---|---|
| `tests/integration/fastify-health.spec.ts` | `returns 200 with healthy dependencies`, `returns 503 when database is unavailable` | Status e corpo exatos via `inject()` |
| `tests/integration/foundation-database.spec.ts` | `applies initial migration`, `reruns seed without duplicates`, `keeps three documented accounts`, `claims a job atomically` | Contagens, unicidade e transação |
| `tests/integration/harness-lifecycle.spec.ts` | `starts all services in clean state`, `survives stop and second start`, `fails on occupied project port`, `stops owned resources only` | Ordem, código, prontidão e portas |
| `tests/integration/bff-cookie-forwarding.spec.ts` | `forwards cookie server to backend`, `returns Set-Cookie`, `does not expose backend URL in browser response` | Headers, status, corpo e boundary do cliente |
| `tests/integration/artifact-protocol.spec.ts` | `validates all eight feature entries`, `detects uncovered criterion`, `detects report changed twice` | Manifesto, estado e histórico de arquivos |

### E2E

| Arquivo | Cenário/função | Assertiva |
|---|---|---|
| `tests/e2e/foundation.e2e.spec.ts` | `loads web only through public origin` | Página raiz carrega; nenhuma chamada browser aponta à URL Fastify |
| `tests/e2e/foundation.e2e.spec.ts` | `uses BFF without exposing session cookies to JavaScript` | Cookie `HttpOnly`; BFF alcança o backend no servidor |
| `tests/e2e/foundation.e2e.spec.ts` | `shows actionable startup failures` | Mensagem observável para Docker/health/porta e saída não zero |
| `tests/e2e/foundation.e2e.spec.ts` | `supports up, down and up from a clean clone shape` | Segundo ciclo termina saudável e seed permanece válida |

### Estratégia TDD e qualidade

Cada fatia começa por um teste de seam público em estado red, seguido da implementação mínima em DDD tático/Clean Architecture. O estado red é local e nunca é commitado; o commit sempre contém teste e implementação do mesmo comportamento em verde. Depois do green, aplica-se `code-simplifier` somente ao escopo alterado, executam-se gates relevantes, atualizam-se `docs/prd_progress.json` e `implementation-progress.md`, e então o commit convencional é revisado em contexto novo por Standards e Spec com diff fixo `HEAD^...HEAD`.

Integração real é obrigatória quando a fatia toca banco, HTTP, BFF, Compose, Prisma ou processo. Playwright permanece restrito a jornadas críticas de browser e ciclo de vida, sem duplicar testes de cada detalhe interno. A suíte deve limpar banco e processos entre testes, usar fixtures sob `tests/fixtures/`, mocks sob `tests/mocks/` e configuração de `.env.test`.

### Tratamento de erros e operação

| Situação | Resposta | Efeito de segurança |
|---|---|---|
| Docker indisponível | Mensagem explícita + código não zero antes de iniciar | Nenhum serviço anunciado como pronto |
| Porta ocupada | Identificar porta/processo do projeto e não iniciar silenciosamente | Evita instância parcial |
| Migração falha | Abortar `up`, exibir diagnóstico sanitizado | Backend não exposto como pronto |
| Seed falha | Rollback da operação/abortar readiness | Não mantém estado parcial utilizável |
| PostgreSQL não saudável | Repetir até prazo; depois falhar e conservar logs | Web não é considerado pronto |
| Backend não saudável | Não iniciar prontidão web | Falha observável do único comando |
| Worker não inicia | Health `503` | Banco/API não mascaram processamento indisponível |
| Erro HTTP inesperado | `500 {"error":"internal_error"}` | Sem stack/SQL/senha/cartão no corpo |
| Parada | Graceful shutdown e labels próprios | Sem matar processo/container alheio |
| Segundo `up` | Reutilizar ou recriar de forma idempotente | Sem contas duplicadas |
| Gate falha | Encerrar com não zero e nome do gate | Sem marcar estado/relatório como sucesso |

### Progresso, revisão e entrega

O implementador cria a branch curta `feature/F01-fundacao-da-plataforma-e-harness` a partir de `master`. Cada passo do `plan.md` é um commit boundary verde, usa TDD, DDD e Clean Architecture, aplica `code-simplifier`, respeita 500 linhas produtivas, executa gates, exercita runtime quando aplicável, atualiza `docs/prd_progress.json` e `implementation-progress.md` e recebe revisão isolada Standards/Spec antes do próximo passo.

Achados acionáveis são corrigidos em commit novo, sem amend, e reavaliados até zero pendências. O avaliador final é outro contexto e verifica diretamente o `contract.md`; a prontidão preliminar do implementador não substitui esse veredito. Ao final, a branch integra somente por PR em `master`, sem push direto, sem `--no-verify`, sem squash da wave e sem alterar relatório anterior. O README registra links permanentes dos PRs da wave paralela, ainda que as branches sejam removidas posteriormente.
