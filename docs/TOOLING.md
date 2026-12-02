# Mapa de ferramentas operacionais

Este documento define como agentes, avaliador e desenvolvedores devem consultar e operar o projeto descrito no [PRD](./PRD.md).

## CLIs que devem ser instaladas

As ferramentas a seguir são pré-requisitos locais. Git, Docker, GitHub CLI e Node.js/npm devem existir no host. As demais ferramentas de projeto são instaladas pelo `package.json`, não globalmente.

| CLI | Obrigatória? | Como instalar/verificar |
|---|---:|---|
| Git | Sim | Instale o [Git](https://git-scm.com/downloads) e verifique com `git --version` |
| Docker com Docker Compose v2 | Sim | Instale [Docker Desktop](https://docs.docker.com/desktop/) ou Docker Engine + Compose; verifique com `docker --version` e `docker compose version` |
| Node.js LTS e npm | Sim | Prefira um gerenciador como `nvm`; verifique com `node --version` e `npm --version` |
| GitHub CLI (`gh`) | Sim | Instale o [GitHub CLI](https://cli.github.com/), execute `gh auth login` e verifique com `gh auth status` |
| `curl` | Sim | Presente normalmente em Linux/macOS/Windows atuais; verifique com `curl --version` |
| `psql` | Não | Opcional no host; use `docker compose exec -T postgres psql` |
| Prisma CLI | Sim, local | Instalada como `devDependency`; nunca é necessário instalá-la globalmente |
| TypeScript, ESLint, Vitest e Playwright | Sim, locais | Instalados por `npm ci` e executados por scripts ou `npx` |

### Instalação das CLIs no Linux

Exemplo para Ubuntu/Debian, além da instalação oficial do Docker:

```bash
sudo apt-get update
sudo apt-get install -y git curl gh
```

Para Node.js LTS, use o método recomendado pelo [nvm](https://github.com/nvm-sh/nvm):

```bash
nvm install --lts
nvm use --lts
```

Depois, autentique o GitHub:

```bash
gh auth login
gh auth status
```

### Instalação das CLIs no macOS

```bash
brew install git gh nvm
brew install --cask docker
nvm install --lts
nvm use --lts
gh auth login
```

### Instalação das CLIs no Windows

```powershell
winget install --id Git.Git
winget install --id GitHub.cli
winget install --id Docker.DockerDesktop
winget install --id CoreyButler.NVMforWindows
nvm install lts
nvm use lts
gh auth login
```

Depois da alteração de PATH ou instalação do NVM, abra um novo terminal antes de validar.

### Dependências locais do projeto

Após o scaffolding da aplicação:

```bash
npm ci
npx prisma --version
npx vitest --version
npx playwright --version
```

Não instale Prisma, Vitest ou Playwright globalmente. As versões devem acompanhar o `package-lock.json`.

## MCPs que devem ser configurados

O projeto fornece [`.mcp.json`](../.mcp.json) no formato nativo de workspace do Copilot:

| MCP | Necessidade | Motivo | Pré-requisito |
|---|---|---|---|
| GitHub | Opcional, fallback do `gh` | Leitura estruturada de PRs, issues, commits e workflows | OAuth do VS Code ou variável `GITHUB_PERSONAL_ACCESS_TOKEN` |
| Playwright | Opcional | Exploração visual e captura de evidência | Node.js LTS e navegadores instalados pelo Playwright |
| DBHub | Opcional | Consulta e inspeção estruturada do PostgreSQL quando não convier usar `psql` | `CATRACA_DATABASE_URL` apontando para o PostgreSQL local |

Não configure MCP de Docker. O `docker compose` oficial cobre a operação com mais confiabilidade.

Antes de ativar o MCP DBHub, exporte a URL local sem commitá-la. Use uma conta PostgreSQL de leitura criada para o MCP, não o superusuário `postgres`:

```bash
export CATRACA_DATABASE_URL='postgresql://catraca_mcp:<senha-local>@localhost:5432/catraca?sslmode=disable'
```

No PowerShell:

```powershell
$env:CATRACA_DATABASE_URL = 'postgresql://catraca_mcp:<senha-local>@localhost:5432/catraca?sslmode=disable'
```

O [`.dbhub.toml`](../.dbhub.toml) ativa `readonly = true` para `execute_sql` e expõe somente exploração de schema e consultas. Isso é uma proteção adicional, não substitui uma conta PostgreSQL com privilégios mínimos. A fundação F01 deve criar essa conta de leitura ou fornecer um comando reproduzível para isso.

DBHub exige Node.js `>= 22.5.0`. Se o PostgreSQL só estiver acessível pela rede interna do Docker Compose, exponha a porta local ou use `psql` por `docker compose exec`.

O servidor GitHub usa o endpoint remoto oficial e OAuth no VS Code. Não cole PATs no [`.mcp.json`](../.mcp.json). Mantenha esses MCPs desativados quando o trabalho puder ser concluído por `gh`, Playwright CLI ou `psql`, evitando custo de contexto e permissões desnecessárias.

## Política geral

1. Prefira scripts do repositório quando eles representarem uma operação suportada.
2. Use uma CLI oficial para consultas e operações determinísticas.
3. Se a CLI não existir no host, execute-a pelo container do projeto.
4. Use MCP somente quando não houver CLI equivalente, a CLI não estiver disponível ou autenticada, ou uma consulta estruturada for claramente mais eficiente.
5. Não exponha segredos, credenciais, valores de sessão ou variáveis de ambiente sensíveis.
6. Falhas devem permanecer explícitas; nunca converta um erro em sucesso silencioso.

## Matriz por área

| Área | Preferência 1: CLI | Preferência 2: container ou editor | Fallback MCP |
|---|---|---|---|
| Repositório Git | `git` | Scripts npm do projeto | GitHub MCP apenas quando a operação remota não puder usar `gh` |
| GitHub e PRs | `gh` | `gh api` | GitHub MCP para leitura estruturada de PRs, issues, commits e checks |
| Containers | `docker compose` | `docker` | Nenhum; usar a CLI oficial |
| PostgreSQL | `docker compose exec -T postgres psql` | Prisma CLI ou Prisma Studio | DBHub por `.mcp.json`, ou `dbclient-*` se já houver uma conexão no editor |
| Schema e migrações | `npx prisma` | Scripts npm | Nenhum; o Prisma CLI cobre a operação |
| Node.js e npm | `node`, `npm`, `npx` | `npm exec` | Nenhum |
| TypeScript e lint | `npm run typecheck`, `npm run lint` | Diagnósticos do editor | Nenhum |
| Testes unitários e integração | `npx vitest run` ou script npm | `runTests` do editor | Nenhum |
| Testes E2E | `npx playwright test` | Playwright UI ou `runTests` | Browser/Playwright MCP para exploração e captura interativa |
| API HTTP | `curl` | Script Node com `fetch` | Nenhum para o contrato fixo |
| Navegação visual | Playwright CLI | skill `agent-browser` | `openBrowserPage`, `readPage`, `runPlaywrightCode` e `screenshotPage` |

## Git e GitHub

```bash
git status --short
git diff --check
git log --oneline --decorate -n 20
gh pr list
gh pr view <numero>
gh run list
gh run view <run-id> --log-failed
```

Use `gh` antes de chamadas HTTP manuais à API do GitHub. O GitHub MCP é apropriado para consultas estruturadas quando `gh` não estiver disponível ou autenticado.

## Docker e Docker Compose

```bash
docker compose config
docker compose up --build -d
docker compose ps
docker compose logs --tail=200 backend
docker compose down --remove-orphans
docker ps --filter "label=com.docker.compose.project=catraca"
```

A CLI oficial cobre inspeção, logs, inicialização e encerramento; não há necessidade de MCP para Docker.

## PostgreSQL

O host não precisa instalar `psql`. Com PostgreSQL em container:

```bash
docker compose exec -T postgres psql \
  -v ON_ERROR_STOP=1 \
  -U postgres \
  -d catraca \
  -c "\dt"
```

Exemplo de consulta:

```bash
docker compose exec -T postgres psql \
  -v ON_ERROR_STOP=1 \
  -U postgres \
  -d catraca \
  -c 'SELECT status, count(*) FROM "Ticket" GROUP BY status ORDER BY status;'
```

Use `-T` em automações para não alocar um terminal interativo.

Se o container não puder ser acessado e o DBHub estiver configurado no `.mcp.json`, use-o em modo de leitura para `search_objects` e `execute_sql`. Se já houver uma conexão nativa no editor, use:

1. `dbclient-getDatabases` para localizar bancos disponíveis;
2. `dbclient-getTables` para inspecionar schema, chaves e índices;
3. `dbclient-executeQuery` para consultas de leitura.

Não use o fallback MCP para esconder falhas de container, migração ou autenticação.

## Prisma

```bash
npx prisma format
npx prisma validate
npx prisma generate
npx prisma migrate dev
npx prisma migrate deploy
npx prisma db seed
```

As versões devem vir do `package.json` e do lockfile. Para R07, testes de integração devem comprovar transação, lock ou atualização condicional; o uso de Prisma, isoladamente, não prova ausência de overselling.

## Testes

```bash
npx vitest run
npx vitest run --coverage
npx playwright test
npx playwright test --workers=1
npx playwright test --debug
npx playwright codegen http://localhost:3000
```

Prefira Playwright CLI para evidência repetível. Reserve o Browser MCP para diagnóstico interativo e screenshots que não sejam cobertos por um teste estável.

## TypeScript e qualidade

```bash
npm run typecheck
npm run lint
npm test
npm run gates
```

Os scripts da raiz são a interface oficial. Durante o desenvolvimento, execute comandos menores e direcionados antes do gate completo.

## API de parceiros

```bash
curl -sS -H "X-Api-Key: $KEY" \
  "$API/api/partner/events"

curl -sS -X POST \
  "$API/api/partner/events/$E1/purchases" \
  -H "X-Api-Key: $KEY" \
  -H "Content-Type: application/json" \
  -d '{"buyerEmail":"ana@example.com","cardNumber":"4000000000000001"}'
```

Use `curl -i` para diagnosticar headers, status e corpo. Gates devem validar status e parsear JSON em testes, não por inspeção visual.

## Evidência mínima

- **Git:** branch, diff, commit ou PR.
- **GitHub:** estado do PR e checks relevantes.
- **Docker:** estado dos serviços e logs em caso de falha.
- **PostgreSQL:** SQL executado, linhas e resultado agregado, sem dados sensíveis.
- **Prisma:** saída da validação, geração ou migração.
- **Vitest/Playwright:** comando, quantidade de testes, falhas e artefatos.
- **API:** método, rota, status HTTP e corpo sanitizado.

## Ordem de decisão

1. Script oficial do projeto;
2. CLI oficial;
3. CLI no container;
4. Ferramenta estruturada do editor;
5. MCP adequado;
6. Se nenhuma opção existir, documentar o bloqueio antes de criar uma alternativa ad hoc.
