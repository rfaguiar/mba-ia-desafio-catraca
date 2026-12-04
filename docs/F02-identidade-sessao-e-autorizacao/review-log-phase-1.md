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

Os comandos usam um worktree por boundary, falham na primeira saída não
zero e limpam o checkout em `finally`.

```powershell
$cases = @(
  @{
    Sha='346d50dd0b84d9e48e8c7274cff7092492139537'
    Test='src/domain/identity/user.entity.spec.ts'
  },
  @{
    Sha='57d75974596d118e07ce0bda5e09ded6f5755894'
    Test='src/usecase/identity/register-participant.usecase.spec.ts'
  },
  @{
    Sha='59b5987034f0f66d9c62754f14d6a8b99313a23a'
    Test='src/infra/gateway/argon2-password.gateway.spec.ts'
  }
)
foreach ($case in $cases) {
  $sha=$case.Sha
  $path=Join-Path $env:TEMP "catraca-$sha"
  $previousDatabaseUrl=$env:DATABASE_URL
  $gateError=$null
  $locationPushed=$false
  $originalLocation=(Get-Location).Path
  if (Test-Path $path) { throw "worktree path already exists: $path" }
  try {
    git worktree add --detach $path $sha
    if ($LASTEXITCODE -ne 0) { throw "worktree failed: $sha" }
    Push-Location $path -ErrorAction Stop
    $locationPushed=$true
    $env:DATABASE_URL='postgresql://test:test@localhost:5432/test'
    npm ci
    if ($LASTEXITCODE -ne 0) { throw 'npm ci failed' }
    npm run prisma:generate --workspace @catraca/backend
    if ($LASTEXITCODE -ne 0) { throw 'prisma generate failed' }
    git diff --check "$sha^" "$sha"
    if ($LASTEXITCODE -ne 0) { throw 'diff check failed' }
    foreach ($command in @('typecheck','lint','architecture','build')) {
      npm run $command
      if ($LASTEXITCODE -ne 0) { throw "$command failed" }
    }
    npm run test --workspace @catraca/backend -- --run $case.Test
    if ($LASTEXITCODE -ne 0) { throw 'focused tests failed' }
  }
  catch { $gateError=$_ }
  finally {
    $cleanupErrors=@()
    if ($locationPushed) {
      try { Pop-Location -ErrorAction Stop } catch {
        $cleanupErrors += "location cleanup failed: $_"
      }
    }
    try {
      Set-Location $originalLocation -ErrorAction Stop
    } catch {
      $cleanupErrors += "stable location failed: $_"
    }
    try {
      git worktree remove --force $path
      if ($LASTEXITCODE -ne 0) {
        throw 'worktree deregistration failed'
      }
    } catch { $cleanupErrors += "worktree deregistration failed: $_" }
    try {
      if (Test-Path -LiteralPath $path) {
        Remove-Item -Recurse -Force -LiteralPath $path -ErrorAction Stop
      }
    } catch { $cleanupErrors += "directory cleanup failed: $_" }
    git worktree prune
    if ($LASTEXITCODE -ne 0) {
      $cleanupErrors += 'worktree prune failed'
    }
    if (Test-Path -LiteralPath $path) {
      $cleanupErrors += "worktree path remains: $path"
    }
    try {
      if ($null -eq $previousDatabaseUrl) {
        if (Test-Path Env:DATABASE_URL) {
          Remove-Item Env:DATABASE_URL -ErrorAction Stop
        }
      } else {
        $env:DATABASE_URL=$previousDatabaseUrl
      }
    } catch {
      $cleanupErrors += "environment cleanup failed: $_"
    }
    if ($gateError) { $cleanupErrors += $gateError.ToString() }
    if ($cleanupErrors.Count -gt 0) { throw ($cleanupErrors -join '; ') }
  }
}
```

Resultados históricos nos checkouts: 10, 4 e 5 testes respectivamente;
todos os demais comandos exit 0.

## Reproduzir persistência

```powershell
$sha='25c0131a82341aa1eabd351ec1a8e50817d187e5'
$path=Join-Path $env:TEMP "catraca-$sha"
$runId=[guid]::NewGuid().ToString('N')
$container="catraca-f02-$runId"
$containerCreated=$false
$previousDatabaseUrl=$env:DATABASE_URL
$gateError=$null
$locationPushed=$false
$originalLocation=(Get-Location).Path
if (Test-Path $path) { throw "worktree path already exists: $path" }
if (Get-NetTCPConnection -LocalPort 5433 -ErrorAction SilentlyContinue) {
  throw 'port 5433 is already in use'
}
try {
  git worktree add --detach $path $sha
  if ($LASTEXITCODE -ne 0) { throw "worktree failed: $sha" }
  Push-Location $path -ErrorAction Stop
  $locationPushed=$true
  npm ci
  if ($LASTEXITCODE -ne 0) { throw 'npm ci failed' }
  $env:DATABASE_URL='postgresql://catraca:catraca@127.0.0.1:5433/catraca?schema=public'
  npm run prisma:generate --workspace @catraca/backend
  if ($LASTEXITCODE -ne 0) { throw 'prisma generate failed' }
  docker run --rm -d --name $container `
    -e POSTGRES_DB=catraca `
    -e POSTGRES_USER=catraca `
    -e POSTGRES_PASSWORD=catraca `
    -p 127.0.0.1:5433:5432 postgres:16-alpine
  if ($LASTEXITCODE -ne 0) { throw 'postgres start failed' }
  $containerCreated=$true
  for ($attempt=0; $attempt -lt 30; $attempt++) {
    docker exec $container pg_isready -U catraca -d catraca
    if ($LASTEXITCODE -eq 0) { break }
    Start-Sleep -Seconds 1
  }
  if ($attempt -eq 30) { throw 'postgres readiness failed' }
  npm run prisma:migrate:deploy --workspace @catraca/backend
  if ($LASTEXITCODE -ne 0) { throw 'migration failed' }
  git diff --check "$sha^" "$sha"
  if ($LASTEXITCODE -ne 0) { throw 'diff check failed' }
  npm run test --workspace @catraca/backend -- --run `
    src/infra/repository/identity/user.prisma.repository.spec.ts `
    src/infra/repository/identity/user.in-memory.repository.spec.ts
  if ($LASTEXITCODE -ne 0) { throw 'focused tests failed' }
  foreach ($command in @('typecheck','lint','architecture','build')) {
    npm run $command
    if ($LASTEXITCODE -ne 0) { throw "$command failed" }
  }
}
catch {
  $gateError=$_
}
finally {
  $cleanupErrors=@()
  if ($containerCreated) {
    try {
      docker rm -f $container
      if ($LASTEXITCODE -ne 0) { throw 'container removal failed' }
      docker inspect $container 2>$null
      if ($LASTEXITCODE -eq 0) { throw 'container still exists' }
    } catch { $cleanupErrors += "container cleanup failed: $_" }
  }
  if ($locationPushed) {
    try { Pop-Location -ErrorAction Stop } catch {
      $cleanupErrors += "location cleanup failed: $_"
    }
  }
  try {
    Set-Location $originalLocation -ErrorAction Stop
  } catch {
    $cleanupErrors += "stable location failed: $_"
  }
  try {
    git worktree remove --force $path
    if ($LASTEXITCODE -ne 0) {
      throw 'worktree deregistration failed'
    }
  } catch {
    $cleanupErrors += "worktree deregistration failed: $_"
  }
  try {
    if (Test-Path -LiteralPath $path) {
      Remove-Item -Recurse -Force -LiteralPath $path -ErrorAction Stop
    }
  } catch {
    $cleanupErrors += "directory cleanup failed: $_"
  }
  git worktree prune
  if ($LASTEXITCODE -ne 0) {
    $cleanupErrors += 'worktree prune failed'
  }
  if (Test-Path -LiteralPath $path) {
    $cleanupErrors += "worktree path remains: $path"
  }
  try {
    if ($null -eq $previousDatabaseUrl) {
      if (Test-Path Env:DATABASE_URL) {
        Remove-Item Env:DATABASE_URL -ErrorAction Stop
      }
    } else {
      $env:DATABASE_URL=$previousDatabaseUrl
    }
  } catch {
    $cleanupErrors += "environment cleanup failed: $_"
  }
  if ($gateError) { $cleanupErrors += $gateError.ToString() }
  if ($cleanupErrors.Count -gt 0) { throw ($cleanupErrors -join '; ') }
}
```

Resultados históricos: 3 testes Prisma + 1 in-memory; todos os gates
exit 0.
