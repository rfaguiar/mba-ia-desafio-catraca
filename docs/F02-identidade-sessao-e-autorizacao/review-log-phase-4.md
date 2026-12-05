# F02 — Review log da fase 4

## Identidade e protocolo

- Feature: F02 — Identidade, sessão e autorização.
- Fase: 4 — Autorização e interfaces, steps 16–20.
- Branch: `feature/F02-fase-04-autorizacao-interfaces`.
- Fontes: `AGENTS.md`, guias de implementação/revisão,
  `docs/agent-guides/implementation.md`,
  `docs/agent-guides/git-review-evaluation.md`, `spec.md`, `plan.md`,
  `contract.md`, `clean-arch` e Fastify best practices.
- Cada coluna Standards/Spec foi produzida por contexto isolado de
  leitura; nenhum revisor alterou o worktree.

## Comandos de gates

| Scope | Comando exato | Resultado |
|---|---|---|
| Step 16 — TDD | `npm test --workspace @catraca/backend -- src/usecase/authorization/authorize-event-owner.usecase.spec.ts` | vermelho pelo módulo ausente; depois 4/4 |
| Step 17 — HTTP | `npx vitest run tests/integration/authorization-api.spec.ts` | vermelho pelo handler ausente; depois 4/4 |
| Step 17 — configuração | `npm test --workspace @catraca/backend -- src/config/env.spec.ts` | 7/7 |
| Steps 16 e 17 — gates da fundação | `npm run gates` | exit 0; lint, typecheck, arquitetura, build, audit, secrets, runtime F01 e 3/3 E2E F01 |
| Step 16 — diff commitado | `git diff 0e39f7de1b537f74df64195bfeaad77f45717d35...87d519e96e87bd7b73568c247ff740ff58502ea2 --check` | exit 0 |
| Step 17 — diff commitado | `git diff 87d519e96e87bd7b73568c247ff740ff58502ea2...e477fce29e4311436d30b4d371b57dd353a3edbf --check` | exit 0 |
| Step 17 — runtime | `npm run up`; executar o script Node abaixo; `npm run down` | login A 200; lista 200 somente A; B 404; participante 403; visitante 401; containers encerrados |

Script runtime:

```powershell
node -e "const b='http://127.0.0.1:4000'; async function login(email){const r=await fetch(b+'/api/auth/login',{method:'POST',headers:{origin:'http://127.0.0.1:3000','content-type':'application/json'},body:JSON.stringify({email,password:'Catraca123!'})});return [r.status,r.headers.get('set-cookie').split(';')[0]]} const [as,ca]=await login('organizer-a@catraca.local'); const [ps,cp]=await login('participant@catraca.local'); const own=await fetch(b+'/api/f02/authorization/events',{headers:{cookie:ca}}); const foreign=await fetch(b+'/api/f02/authorization/events/f02-resource-b',{headers:{cookie:ca}}); const participant=await fetch(b+'/api/f02/authorization/events?role=organizer',{headers:{cookie:cp}}); const visitor=await fetch(b+'/api/f02/authorization/events'); console.log(JSON.stringify({loginA:as,loginParticipant:ps,own:[own.status,await own.json()],foreign:[foreign.status,await foreign.json()],participant:[participant.status,await participant.json()],visitor:[visitor.status,await visitor.json()]}));"
```

## Rodadas de revisão — Step 16

| Round | Parent | HEAD | Diff | Standards | Spec | Disposição |
|---|---|---|---|---:|---:|---|
| behavior | `0e39f7de1b537f74df64195bfeaad77f45717d35` | `69d12e3920dca0054b190d5f470f1188ba13715b` | `git diff 0e39f7de1b537f74df64195bfeaad77f45717d35...69d12e3920dca0054b190d5f470f1188ba13715b` | 1 | 0 | registrar hash, pai e gates |
| correction | `69d12e3920dca0054b190d5f470f1188ba13715b` | `87d519e96e87bd7b73568c247ff740ff58502ea2` | `git diff 69d12e3920dca0054b190d5f470f1188ba13715b...87d519e96e87bd7b73568c247ff740ff58502ea2` | 0 | 0 | boundary fechado |

Evidência funcional: proprietário organizador autorizado; organizador
alheio, participante e visitante recusados por erro `forbidden` neutro.

## Rodadas de revisão — Step 17

| Round | Parent/base | HEAD | Diff | Standards | Spec | Disposição |
|---|---|---|---|---:|---:|---|
| behavior | `87d519e96e87bd7b73568c247ff740ff58502ea2` | `db02717e3e0c3610b04af7eed7e84a30f0b93bb1` | `git diff 87d519e96e87bd7b73568c247ff740ff58502ea2...db02717e3e0c3610b04af7eed7e84a30f0b93bb1` | 0 | 2 | usar UUIDs persistidos; não copiar fixture na imagem |
| correction 1 | `db02717e3e0c3610b04af7eed7e84a30f0b93bb1` | `90be1f63b9cc668e3a14770f695e8108d3da31d1` | `git diff db02717e3e0c3610b04af7eed7e84a30f0b93bb1...90be1f63b9cc668e3a14770f695e8108d3da31d1` | 1 | 0 | completar auditoria; mover propriedade para caso de uso |
| audit 1 | `90be1f63b9cc668e3a14770f695e8108d3da31d1` | `b1ce51020704a143bfbea56015988dfcc27c6d27` | `git diff 90be1f63b9cc668e3a14770f695e8108d3da31d1...b1ce51020704a143bfbea56015988dfcc27c6d27` | 1 | 0 | remover autorização do handler |
| correction 2 | `b1ce51020704a143bfbea56015988dfcc27c6d27` | `e477fce29e4311436d30b4d371b57dd353a3edbf` | `git diff b1ce51020704a143bfbea56015988dfcc27c6d27...e477fce29e4311436d30b4d371b57dd353a3edbf` | 0 | 0 | boundary funcional fechado |
| audit 2 | `e477fce29e4311436d30b4d371b57dd353a3edbf` | `a14b14d718b0ab6c8552a9b95e935e3a81fb13cf` | `git diff e477fce29e4311436d30b4d371b57dd353a3edbf...a14b14d718b0ab6c8552a9b95e935e3a81fb13cf` | 1 | 0 | versionar log reproduzível |
| audit 3 | `a14b14d718b0ab6c8552a9b95e935e3a81fb13cf` | `a4120ac2b1c2acdd975bcd8a57317e8f4e248a02` | `git diff a14b14d718b0ab6c8552a9b95e935e3a81fb13cf...a4120ac2b1c2acdd975bcd8a57317e8f4e248a02` | 2 | 1 | pin endpoints, commands, rounds e timestamp |

O boundary funcional terminal está fixado em
`87d519e96e87bd7b73568c247ff740ff58502ea2...e477fce29e4311436d30b4d371b57dd353a3edbf`,
com `standards-step17-final2` 0 e `spec-step17-final2` 0. O fixture é
montado read-only pelo Compose, resolvido para UUIDs de usuários
persistidos no composition root e nunca incluído na imagem final.

## Step 18 — Formulários de identidade

- TDD vermelho: `npx playwright test
  tests/e2e/identity-forms.e2e.spec.ts` — 0/2 pelo formulário ausente.
- TDD verde: o mesmo comando — 2/2.
- Gates: `npm run gates` — exit 0 e 7/7 E2E, incluindo quatro cenários
  de formulários; `npm test --workspace @catraca/web` — 9/9.
- Revisão inicial: Standards 1 / Spec 2 no commit
  `93c30a54c966416c8dc1a8891dcd5670a61318e7`. Standards pediu
  deduplicar o lifecycle; Spec pediu confirmação de sessão e fluxos de
  sucesso.
- Correção: a home resolve a sessão, o hook compartilhado controla
  submit/erro/pending/nav e 4/4 Playwright provam sucesso, reload,
  `HttpOnly`, ausência de senha em DOM/storage e falhas neutras.
- Commit da correção:
  `fce0e3d292a8b75c1936973d2e7758c751159b9c`.
- Diff final:
  `git diff 68a0b952d05cf548884d0b2e40670301efd7acad...fce0e3d292a8b75c1936973d2e7758c751159b9c`.
- Resultado final acumulado:
  `standards-step18-final` 0 / `spec-step18-final` 0.

## Step 19 — Sessão, logout e redirecionamento web

- TDD vermelho: `npx playwright test
  tests/e2e/identity-forms.e2e.spec.ts -g "logout revokes"` — timeout
  aguardando o botão ausente.
- TDD verde: `npx playwright test tests/e2e/identity-forms.e2e.spec.ts`
  — 5/5.
- Destino local: `npm test --workspace @catraca/web` — 17/17, incluindo
  oito casos de `safeLocalDestination`.
- Gates: `npm run gates` — exit 0 e 8/8 E2E.
- Boundary do step:
  `git diff ab38aad51ec350b461994ebecdc16af19c57c610...b1d242d4bb7c7c3ca9c30d02a29d88960fc3171a`.
- Revisão inicial: Standards 0 / Spec 1 no commit
  `7bd859a1d4fe7116c6bd018cf5bc20c3ee138ee8`; o teste revisitava `/`,
  rota pública.
- Correção: `/organizer` é protegido por sessão já no step 19, sem dados
  de F03; o teste após logout exige redirect para
  `/login?next=%2Forganizer`. Gates repetidos: `npm run gates` 8/8 E2E.
- Commit da correção:
  `b1d242d4bb7c7c3ca9c30d02a29d88960fc3171a`.
- Diff final:
  `git diff ab38aad51ec350b461994ebecdc16af19c57c610...b1d242d4bb7c7c3ca9c30d02a29d88960fc3171a`.
- Resultado final: `standards-step19-final` 0 /
  `spec-step19-final` 0.

## Step 20 — Área de organizador protegida

- TDD vermelho:
  `npx playwright test tests/e2e/authorization-flow.e2e.spec.ts -g
  "organizer sees"` — listagem A ausente no shell provisório.
- TDD verde:
  `npx playwright test tests/e2e/authorization-flow.e2e.spec.ts` — 5/5.
- Gates: `npm run gates` — exit 0 e 13/13 E2E.
- Evidência: lista mostra somente A; URL B é neutra; participante recebe
  acesso negado; visitante é redirecionado ao login.
- Boundary em revisão após o commit do step.
- Commit: `4ad7d377922f3f2d9a0c639cf0c2683f9bccf1f0`.
- Diff:
  `git diff 9fa6e65ab08d7495e543ad0614e5918fb7a843c1...4ad7d377922f3f2d9a0c639cf0c2683f9bccf1f0`.
- Resultado final: `standards-step20` 0 / `spec-step20` 0.
- Revisão integral da branch: Standards 0 / Spec 1. Participante na
  URL de detalhe precisava redirecionar ao login. Correção testada por
  `participant detail URL redirects to login`; gates finais 13/13.
- Correção final:
  `b18f088d47bf01b0abe61995da28cbc62f4e21bb`, pai
  `8521041f8843cf924eb1b98a578bcc07488c757e`.
- Diff da correção:
  `git diff 8521041f8843cf924eb1b98a578bcc07488c757e...b18f088d47bf01b0abe61995da28cbc62f4e21bb`.
- Releitura pós-correção (`standards-phase4-rerun` /
  `spec-phase4-rerun`): código Standards 0 / Spec 0; o único finding
  de Standards foi a ausência desta evidência no log, corrigida nesta
  entrada e submetida novamente a revisão documental.

## Verificação consolidada da fase 4

- Base: `0e39f7de1b537f74df64195bfeaad77f45717d35` (`master`, PR #8).
- Boundary final: steps 16–20 no HEAD da branch.
- Steps 16–19: revisão acumulada Standards 0 / Spec 0 conforme as
  entradas pinadas acima.
- Step 20: Standards 0 / Spec 0 na lista, detalhe, recusa e redirect.
- Gates: `npm run gates` exit 0 com 13/13 Playwright.
- `git diff --check`, secret scan e auditoria de dependências verdes.
- Escopo: nenhuma entidade ou comportamento de F03 foi implementado.

## Correções da revisão do PR #9

| Thread | Boundary/correção | Evidência |
|---|---|---|
| `r4807163578` | login classifica respostas HTTP 401 ou 422 como falha genérica de credenciais | E2E `short invalid password uses the generic credentials message` verde |
| `r4807163608` | `getAuthorizationResources` devolve `null` em 404; inspeção confirma que a página renderiza estado indisponível | unit `reports an unavailable probe as a non-fatal state` verde; renderização conferida no diff |
| `r4807163630` | `safeLocalDestination` captura exceção de `new URL` e usa fallback | unit 10/10 e E2E `malformed return destination falls back without crashing` verde |

Commit:
`4509c3f29407e38cfa99af702e88a63352534b82`, filho de
`862ff2041385b5b35ffa44e3bd3da5eb4fc2d35e`.

Diff:
`git diff 862ff2041385b5b35ffa44e3bd3da5eb4fc2d35e...4509c3f29407e38cfa99af702e88a63352534b82`.

Gates: web 19/19; `npm run gates` exit 0 com Playwright 15/15, secret
scan verde e `git diff --check` verde.

Resultado pós-correção: `standards-pr9-fixes` 0 /
`spec-pr9-fixes` 0.
- Suítes completas finais: root 16/16, backend 115/115, web 17/17,
  integração 4/4 e `git diff master...HEAD --check` exit 0.

## Regra de avanço

Nenhum step seguinte inicia com finding acionável aberto no behavior
boundary. Correções documentais desta fase são revisadas separadamente
com endpoints fixos e o resultado é registrado na próxima entrada.
