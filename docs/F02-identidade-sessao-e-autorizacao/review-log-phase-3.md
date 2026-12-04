# F02 — Review log da fase 3

## Identidade e escopo

- Feature: F02 — Identidade, sessão e autorização.
- Fase: 3 — Boundary HTTP e BFF, steps 11–15.
- Branch:
  `feature/F02-fase-03-boundary-http-bff`.
- Fontes: `AGENTS.md`, guias de implementação/revisão, `spec.md`,
  `plan.md`, `contract.md` e o Coverage Manifest.
- Protocolo: cada slice e cada correção foram enviados a dois contextos
  isolados de leitura, um para Standards e outro para Spec. Nenhum
  contexto revisor alterou o worktree.

## Reproduções e resultado final por step

| Step | Boundary acumulado | Standards final | Spec final | Evidência |
|---|---|---:|---:|---|
| 11 — Rotas de identidade | `84f2b49^...6aea987` | 0 | 0 | 4 rotas, cookie sanitizado, role rejeitado, sessão ausente/desconhecida/expirada/revogada, login genérico e logout idempotente |
| 12 — Middleware de sessão | `22d817f^...0e3ccf4` | 0 | 0 | principal somente do cookie; bootstrap falha se rota protegida não receber middleware |
| 13 — Cookies e origem | `8221f06^...bfb4c3a` | 0 | 0 | atributos centralizados; nome/TTL configurados; register/login/logout recusam origem externa antes do handler |
| 14 — BFF de autenticação | `b7f07e0^...7583874` | 0 | 0 | allowlist, cookie/Origin/status/corpo/Set-Cookie; URL interna, redirect externo e `//host` não escapam |
| 15 — Erros sanitizados | `38304c2^...eef3dad` | 0 | 0 | códigos estáveis e corpo sem token, senha, detalhes, stack ou SQL |

Para cada linha, os dois contextos receberam exatamente:

```text
git diff <range-da-linha>
git log <início>..<fim> --oneline
```

O registro final do eixo Standards foi `0 actionable findings` em cada
range. O eixo Spec também respondeu `0 actionable issues/findings` nos
rechecks finais; os achados anteriores constam nas disposições abaixo.
Isso separa o veredito final das revisões intermediárias corrigidas.

## Gates por boundary

| Boundary | Comandos finais | Resultado |
|---|---|---:|
| Step 11 | `npm run test --workspace @catraca/backend`, lint, typecheck, architecture, build, `git diff --check` | 78 testes backend; todos os comandos exit 0 |
| Step 12 | `npm run test --workspace @catraca/backend`, lint, typecheck, architecture, build, `git diff --check` | 84 testes backend; todos os comandos exit 0 |
| Step 13 | `npm run test --workspace @catraca/backend`, lint, typecheck, architecture, build, `git diff --check` | 93 testes backend; todos os comandos exit 0 |
| Step 14 | `npm run test --workspace @catraca/web`, lint, typecheck, build, `git diff --check`, `npm run up` | 6 testes web e smoke BFF 201/200; todos exit 0 |
| Step 15 | `npm run test --workspace @catraca/backend`, lint, typecheck, architecture, build, `git diff --check` | 100 testes backend; todos os comandos exit 0 |

## Disposições que exigiram correção

1. Step 11: Spec pediu prova HTTP de sessão inválida. O boundary ganhou
   matriz ausente/desconhecida/expirada/revogada. Standards pediu
   eliminar nome e TTL duplicados; os handlers passaram a receber opções
   do composition root. Resultado final: 0/0.
2. Step 12: Standards/Spec pediram fail-fast para rota protegida sem
   middleware. O servidor agora falha no bootstrap; os estados de sessão
   sem principal continuam em `401`. Resultado final: 0/0.
3. Step 13: Standards pediu deduplicar os atributos de criação/expiração
   do cookie. Spec pediu provar ausência de efeito em register e logout,
   além de login, sob origem externa. Resultado final: 0/0.
4. Step 14: Standards pediu impedir redirect externo; a revisão seguinte
   detectou bypass protocol-relative. O BFF agora aceita somente origens
   web/backend e caminho local com uma barra. Resultado final: 0/0.
5. Step 15: Spec pediu negar explicitamente token, senha, detalhes,
   stack e SQL no JSON serializado. Resultado final: 0/0.

## Revisão global do PR

- Diff: `git diff master...5f9ced6`.
- Commits: `git log master..5f9ced6 --oneline`.
- Standards: 0 achados acionáveis.
- Spec: 0 achados acionáveis.
- Veredito: steps 11–15 completos e dentro do escopo da fase 3.
- Limite: UI, política/probe, browser E2E e evaluator da feature F02
  permanecem nas fases 4 e 5, conforme o plano; não são achados desta
  revisão.

## Gates e autoria

- Cada boundary produtivo foi testado e commitado verde.
- `npm run gates`, `npm run test:unit`, `git diff master...HEAD --check`
  e o smoke real BFF passaram antes do PR.
- A revisão é independente da autoria da implementação; nenhum contexto
  revisor criou o PR, aprovou o PR ou editou o worktree.
