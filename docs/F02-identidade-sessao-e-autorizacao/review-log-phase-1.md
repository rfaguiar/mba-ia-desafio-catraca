# F02 — Revisões e gates da fase 1

## Método

Cada review fixou `boundary^...boundary` e usou dois contextos isolados:
Standards e Spec. Fontes: `AGENTS.md`, guias ativos, triple F02 e
Clean Architecture. Standards/Spec zero significa que ambos devolveram:

```text
No significant issues found in the reviewed changes.
```

## Cadeia de achados e correções

### Domínio

1. Review
   `0d6a6a59bf874f4adc6459fa97179937dd8ea3bf...023b1c78e2a40a609439e89fba3ccc28e0a070fc`:
   Standards 2, Spec 1. Achados: DTO no domínio, igualdade ausente
   nos VOs e limites Unicode contados em UTF-16.
2. Review
   `023b1c78e2a40a609439e89fba3ccc28e0a070fc...673b35d816e7d2738ba7b6269ba09928fd593414`:
   Standards 0, Spec 1. Faltavam limites superiores/inclusivos.
3. Review
   `673b35d816e7d2738ba7b6269ba09928fd593414...346d50dd0b84d9e48e8c7274cff7092492139537`:
   Standards 0, Spec 0. Boundary final.

### Cadastro

1. Review
   `346d50dd0b84d9e48e8c7274cff7092492139537...f2ac63d00ee0ddf755b335c8362ada3365b1c8c6`:
   Standards 0, Spec 1. Papel extra precisava de rejection no shape.
2. Review
   `f2ac63d00ee0ddf755b335c8362ada3365b1c8c6...a09e401b7f42ebc41fe942f98b06e6903a665cb7`:
   Standards 1, Spec 1. Shape estava no use case e a corrida era
   comprovada apenas por mock.
3. Review
   `a09e401b7f42ebc41fe942f98b06e6903a665cb7...57d75974596d118e07ce0bda5e09ded6f5755894`:
   Standards 0, Spec 0. Shape ficou no futuro handler; papel não promove.

### Hash adaptativo

1. Review
   `57d75974596d118e07ce0bda5e09ded6f5755894...c9d8b49a1f7bb680eeadd02e484f39bf99ef99a`:
   Standards 1, Spec 1. Hash malformado escapava como exceção.
2. Review
   `c9d8b49a1f7bb680eeadd02e484f39bf99ef99a...c1ea2056a63c3dbb4cb21f511f7f6b8f37d2bc24`:
   Standards 1, Spec 1. Catch só tratava `TypeError`; faltava
   estrutura PHC e variante exata.
3. Review
   `c1ea2056a63c3dbb4cb21f511f7f6b8f37d2bc24...86c856c097c0de141b444420a793dff68b90af73`:
   Standards 1, Spec 1. Base64 permissivo e parâmetros inválidos.
4. Review
   `86c856c097c0de141b444420a793dff68b90af73...ef271c53c7d23bff418adefc1da0f8874ab7fda9`:
   Standards 0, Spec 1. Decimais com zero à esquerda ainda passavam.
5. Review
   `ef271c53c7d23bff418adefc1da0f8874ab7fda9...59b5987034f0f66d9c62754f14d6a8b99313a23a`:
   Standards 0, Spec 0. Boundary final.

### Persistência

Review
`59b5987034f0f66d9c62754f14d6a8b99313a23a...25c0131a82341aa1eabd351ec1a8e50817d187e5`:
Standards 0, Spec 0. Achados anteriores: nenhum.

## Reprodução dos gates finais

Os comandos abaixo devem ser executados em checkout isolado do boundary
indicado. `$sha` e `$test` tornam o alvo explícito e evitam validar HEAD.

```powershell
$sha='<sha-final>'
$path=Join-Path $env:TEMP "catraca-$sha"
git worktree add --detach $path $sha
Push-Location $path
npm ci
$env:DATABASE_URL='postgresql://test:test@localhost:5432/test'
git diff --check "$sha^" "$sha"
npm run typecheck
npm run lint
npm run architecture
npm run build
npm run test --workspace @catraca/backend -- --run $test
Pop-Location
git worktree remove $path
```

### Valores finais de `$sha` e `$test`

```text
346d50dd0b84d9e48e8c7274cff7092492139537
src/domain/identity/user.entity.spec.ts

57d75974596d118e07ce0bda5e09ded6f5755894
src/usecase/identity/register-participant.usecase.spec.ts

59b5987034f0f66d9c62754f14d6a8b99313a23a
src/infra/gateway/argon2-password.gateway.spec.ts
```

Resultados históricos nos checkouts: 10, 4 e 5 testes respectivamente;
todos os demais comandos exit 0.

## Reproduzir persistência

```powershell
$sha='25c0131a82341aa1eabd351ec1a8e50817d187e5'
$path=Join-Path $env:TEMP "catraca-$sha"
git worktree add --detach $path $sha
Push-Location $path
npm ci
docker compose up -d --wait postgres
$env:DATABASE_URL='postgresql://catraca:catraca@127.0.0.1:5433/catraca?schema=public'
npm run prisma:migrate:deploy --workspace @catraca/backend
git diff --check "$sha^" "$sha"
npm run test --workspace @catraca/backend -- --run `
  src/infra/repository/identity/user.prisma.repository.spec.ts `
  src/infra/repository/identity/user.in-memory.repository.spec.ts
npm run typecheck
npm run lint
npm run architecture
npm run build
docker compose down --volumes
Pop-Location
git worktree remove $path
```

Resultados históricos: 3 testes Prisma + 1 in-memory; todos os gates
exit 0.
