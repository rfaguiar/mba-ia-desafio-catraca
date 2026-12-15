# Catraca

MVP de venda e gestão de ingressos para eventos pequenos. A fundação deste
repositório entrega o monorepo, a API Fastify, a origem web Next.js, PostgreSQL,
Prisma, gateway simulado, worker persistente e o harness local.

## Pré-requisitos

- Node.js `24.20.0` e npm;
- Git;
- Docker Engine com Docker Compose;
- host Linux ou macOS com as portas `3000`, `4000` e `5433` livres.

## Operação

```bash
npm run up
npm run down
npm run down -- --purge
npm run gates
```

`up` instala dependências quando necessário, constrói as imagens, aplica a
migração, executa a seed e anuncia prontidão somente após PostgreSQL, backend e
web atingirem health. `down` encerra somente os recursos rotulados da Catraca,
confirma que as portas foram liberadas e preserva o volume da seed.
Para rollback destrutivo da F01, `npm run down -- --purge` também remove o
volume `catraca-f01-postgres`, apagando schema e dados persistidos. Não use essa
opção em um ciclo comum de `up/down/up`.

`gates` executa lint, typecheck, arquitetura, builds, auditoria de dependências,
scan de segredos, validadores de artefatos e E2E crítico antes de encerrar o
runtime. Na F01 não é obrigatório executar testes unitários ou de integração.

## Endereços

| Superfície | URL |
|---|---|
| Web | http://127.0.0.1:3000 |
| Backend health | http://127.0.0.1:4000/health |
| API direta | http://127.0.0.1:4000 |
| PostgreSQL no host | `127.0.0.1:5433` |

O browser usa somente a origem web. Chamadas de aplicação atravessam o BFF em
`/api/*`; `BFF_BACKEND_URL` existe apenas no servidor Next.js.

## Credenciais locais

Estas credenciais são públicas de desenvolvimento e não devem ser reutilizadas
fora do ambiente local.

| Papel | E-mail | Senha |
|---|---|---|
| Organizador A | `organizer-a@catraca.local` | `Catraca123!` |
| Organizador B | `organizer-b@catraca.local` | `Catraca123!` |
| Participante | `participant@catraca.local` | `Catraca123!` |

Chave local da API de parceiros: `catraca-local-partner-api-key-v1`.
`PARTNER_API_KEY` é lida somente no backend, exige no mínimo 32 caracteres e
nunca deve ser prefixada nem exposta como variável do frontend.

## Decisões da fundação

- monorepo npm com `apps/backend` e `apps/web`;
- TypeScript estrito, Fastify, Next.js App Router e React;
- PostgreSQL 16 como fonte persistida;
- Prisma e driver adapter PostgreSQL; a versão 7.10.1 está fixada porque o
  registry disponível não publicou Prisma 8 estável durante a implementação;
- Clean Architecture: `domain` não conhece framework/ORM, `usecase` orquestra e
  `infra` adapta Fastify, Prisma, gateway e worker;
- gateway padrão simulado, sem chave externa de pagamento;
- worker PostgreSQL no processo do backend, sem Redis;
- imagens multi-stage não root e Compose com namespace exclusivo `catraca-f01`.

## Decisões

### Como R07 foi garantida sob concorrência

A lotação é protegida no PostgreSQL, não na memória do processo, porque web e
API de parceiros compram pelo mesmo caso de uso e podem rodar em várias
conexões ao mesmo tempo.

- **Lock pessimista por evento:** cada compra abre uma transação e lê o evento
  com `SELECT ... FOR UPDATE`
  ([`ticket-reservation.prisma.repository.ts`](apps/backend/src/infra/repository/ticket/ticket-reservation.prisma.repository.ts)).
  Compras do mesmo evento são serializadas; eventos diferentes não disputam o
  mesmo lock.
- **Contagem e decisão dentro do lock:**
  [`reserve-ticket.usecase.ts`](apps/backend/src/usecase/ticket/reserve-ticket.usecase.ts)
  conta os ingressos `pending`/`confirmed`, confere que a contagem bate com
  `occupied_seats` e recusa com `SoldOutError` (`409 sold_out`) quando
  `ocupadas >= lotação`. Ingresso, incremento de vaga e job de pagamento são
  gravados na mesma transação: ou tudo persiste, ou nada.
- **Incremento condicional:** `occupied_seats` só sobe com
  `UPDATE ... WHERE occupied_seats = <valor lido> AND status = 'published'`.
  Se nenhuma linha muda, a transação aborta como conflito; conflitos têm até 3
  tentativas antes de falhar, sem nunca ultrapassar a lotação.
- **Última barreira no schema:** a constraint
  `CHECK (occupied_seats >= 0 AND occupied_seats <= capacity)`
  ([migration de eventos](apps/backend/prisma/migrations/20261206120000_events/migration.sql))
  rejeita qualquer escrita que ultrapasse a lotação, mesmo de um caminho futuro
  que esqueça o lock.
- **Liberação de vaga:** a recusa do gateway decrementa `occupied_seats` na
  mesma transação que move o ingresso de `pending` para `declined`
  ([`ticket.prisma.repository.ts`](apps/backend/src/infra/repository/ticket/ticket.prisma.repository.ts)),
  então a vaga volta a ficar disponível sem deriva entre contador e ingressos.

Prova: duas rodadas, cada uma em evento novo com lotação 5, de 30 compras
simultâneas. [`tests/integration/ticket-concurrency.spec.ts`](tests/integration/ticket-concurrency.spec.ts)
dispara a rajada no caso de uso e exige 5 reservas, 25 `SoldOutError` e
`occupied_seats = 5`;
[`tests/integration/partner-purchase-concurrency.spec.ts`](tests/integration/partner-purchase-concurrency.spec.ts)
repete a rajada por HTTP na API de parceiros e exige 5 `202` e 25 `409`. O
avaliador de F04 refaz as duas rodadas contra o runtime real
(`E2E-CONCURRENCY-01`).

## Mapa de artefatos

| Artefato | Local |
|---|---|
| Produto e critérios | [`docs/PRD.md`](docs/PRD.md) |
| Spec, plan e contrato por feature | `docs/F<ID>-*/{spec,plan,contract}.md` |
| Estado das features | [`docs/prd_progress.json`](docs/prd_progress.json) |
| Diário de F01 | [`docs/F01-fundacao-da-plataforma-e-harness/implementation-progress.md`](docs/F01-fundacao-da-plataforma-e-harness/implementation-progress.md) |
| Guias de agentes | [`AGENTS.md`](AGENTS.md) e [`docs/agent-guides/`](docs/agent-guides/) |
| Skills de agentes | [`.agents/skills/`](.agents/skills/); no Claude Code, [`CLAUDE.md`](CLAUDE.md) importa `AGENTS.md` e `npm run skills:claude` vincula as skills em `.claude/skills/` |
| Relatórios de avaliação por feature | `docs/F<ID>-*/eval-report-*.md` |
| Auditoria integrada final | [`docs/integrated-audit-2026-12-11T13-13-36Z.md`](docs/integrated-audit-2026-12-11T13-13-36Z.md) |
| Harness | [`scripts/`](scripts/) e [`docker-compose.yml`](docker-compose.yml) |

## Regras de entrega

- F01 usa DDD tático e Clean Architecture;
- cada step executável do plano é um commit Conventional Commit;
- commits de F01 não recebem revisão intermediária; uma única revisão global
  independente cobre PRD e contrato ao final;
- o avaliador final é outro contexto e produz relatório imutável;
- não há mock de produção, segredo real, commit direto na `master`, amend para
  ocultar correções ou alteração de gates para acomodar implementação.

PRs da wave paralela:

- [PR #33 - F07 Check-in e painel operacional](https://github.com/rfaguiar/mba-ia-desafio-catraca/pull/33);
- [PR #34 - F08 Cancelamento e estorno](https://github.com/rfaguiar/mba-ia-desafio-catraca/pull/34).

A lista completa permanece em
[GitHub Pull Requests](https://github.com/rfaguiar/mba-ia-desafio-catraca/pulls?q=is%3Apr).
O PR de F01 foi criado e revisado autonomamente no fechamento da feature.

## Diagnóstico rápido

```bash
docker compose ps
docker compose logs --no-color --tail=200
curl -fsS http://127.0.0.1:4000/health
```

Em falha de Docker, migração, seed, porta ou health, os comandos retornam
código diferente de zero e exibem o estágio que bloqueou a prontidão.
