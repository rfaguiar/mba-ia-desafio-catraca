# F02 — Log de revisão do step 1

## Escopo e fontes

- Diff fixado: `HEAD^...HEAD` em cada revisão.
- Spec: `plan.md` step 1 e P-SLICE.
- Standards: `AGENTS.md`, `implementation.md` e
  `git-review-evaluation.md`.
- Revisões executadas em contextos isolados, sem alterar o worktree.

## Revisões e disposição

1. `16a77493023fe024865c5ced4bd029b33ed810ab`
   - Standards 2 / Spec 1.
   - Faltavam commit/gates na tabela e validação Markdown.
   - Corrigido em
     `39e0183a0078c7c5465f24a59740fed9eb1d9321`.
2. `39e0183a0078c7c5465f24a59740fed9eb1d9321`
   - Standards 1 / Spec 0.
   - Markdown sem evidência reproduzível.
   - Corrigido em
     `c91e29ddd1c3f79e6183a53367d70cb902168c3d`.
3. `c91e29ddd1c3f79e6183a53367d70cb902168c3d`
   - Standards 0 / Spec 2.
   - Parse JSON vago e hash da correção ausente.
   - Corrigido em
     `99963e20cc3a2623e8509193589099ebd306932a`.
4. `99963e20cc3a2623e8509193589099ebd306932a`
   - Standards 0 / Spec 2.
   - Referência mutável e diff-check sem range fixo.
   - Corrigido em
     `84c9b99f2e5e5038c33926eb7519224fc297e9d4`.
5. `84c9b99f2e5e5038c33926eb7519224fc297e9d4`
   - Standards 1 / Spec 1.
   - Faltavam hashes completos, blobs e verdict explícito.
   - Corrigido em
     `24807153f039cbafa7601e9fbdfb14212f3287e0`.
6. `24807153f039cbafa7601e9fbdfb14212f3287e0`
   - Standards 1 / Spec 2.
   - Faltavam reviews anteriores e gates posteriores.
   - Corrigido em
     `1eb47ac4ef4c02cc40200cb219b154b2d19c6d4d`.
7. `1eb47ac4ef4c02cc40200cb219b154b2d19c6d4d`
   - Standards 0 / Spec 2.
   - Evidência não verificável por boundary.
   - Corrigido em
     `0223cc3e34181c978b3860716f1120a3f5497a13`.
8. `0223cc3e34181c978b3860716f1120a3f5497a13`
   - Standards 1 / Spec 2.
   - Markdown falhou com seis MD013.
   - Corrigido em
     `a31005892478f3ac230daad56347bc571a41df2f`.
9. `a31005892478f3ac230daad56347bc571a41df2f`
   - Standards 1 / Spec 2.
   - Ledger ainda omitia boundaries e resultados.
   - Corrigido em
     `ac090ec5d34c09f39843d1703a3f60fdc8eac1e1`.
10. `ac090ec5d34c09f39843d1703a3f60fdc8eac1e1`
    - Standards 1 / Spec 2.
    - Comandos abreviados; SHA/paths/exit codes incompletos.
    - Corrigido em
      `154e8fb8bc46f94b99535429619694bdf9fa523d`.
11. `154e8fb8bc46f94b99535429619694bdf9fa523d`
    - Standards 1 / Spec 2.
    - MD013 dependia de disable e comandos ainda eram prosa.
    - Corrigido em
      `63b6d1b67b722dbdb1fa1e02cb6150bc9c34f62d`.
12. `63b6d1b67b722dbdb1fa1e02cb6150bc9c34f62d`
    - Standards 1 / Spec 1.
    - Os gates tardios liam o worktree e `implementation-progress.md`
      ainda continha o disable MD013.
    - Corrigido em
      `4b7f6bcdd38d24b5f0d726d6434b53303d900b43`.
13. `4b7f6bcdd38d24b5f0d726d6434b53303d900b43`
    - Standards 1 / Spec 0.
    - O log passou, mas o diário ainda continha o disable MD013.
    - Corrigido em
      `46f1042a429faa4f9a7353b8c8055f400f845421`.

## Gates reproduzíveis

Base:

```text
7c2230f045c54c21ac698fae41977698a45aa3f4
```

### Boundary 16a77493023fe024865c5ced4bd029b33ed810ab

```powershell
git diff --check 7c2230f045c54c21ac698fae41977698a45aa3f4...16a77493023fe024865c5ced4bd029b33ed810ab
git show 16a77493023fe024865c5ced4bd029b33ed810ab:docs/prd_progress.json |
  node -e "let s='';process.stdin.on('data',d=>s+=d);process.stdin.on('end',()=>JSON.parse(s))"
```

Exits: `0`, `0`. Markdown ainda não tinha validador fixado.

### Boundary 39e0183a0078c7c5465f24a59740fed9eb1d9321

```powershell
$base='7c2230f045c54c21ac698fae41977698a45aa3f4'
$r='39e0183a0078c7c5465f24a59740fed9eb1d9321'
git diff --check "$base...$r"
$f=Join-Path $env:TEMP 'f02-39e.md'
$p='docs/F02-identidade-sessao-e-autorizacao/implementation-progress.md'
git show "${r}:$p" > $f
npx --yes markdownlint-cli2@0.20.0 $f
Remove-Item -LiteralPath $f
```

Exits: diff `0`; markdownlint `1` com 21 erros.

### Boundary c91e29ddd1c3f79e6183a53367d70cb902168c3d

```powershell
$base='7c2230f045c54c21ac698fae41977698a45aa3f4'
$r='c91e29ddd1c3f79e6183a53367d70cb902168c3d'
git diff --check "$base...$r"
$f=Join-Path $env:TEMP 'f02-c91.md'
$p='docs/F02-identidade-sessao-e-autorizacao/implementation-progress.md'
git show "${r}:$p" > $f
npx --yes markdownlint-cli2@0.20.0 $f
Remove-Item -LiteralPath $f
```

Exits: `0`, `0`.

### Boundary 99963e20cc3a2623e8509193589099ebd306932a

```powershell
$r='99963e20cc3a2623e8509193589099ebd306932a'
git diff --check 7c2230f045c54c21ac698fae41977698a45aa3f4...$r
$j=Join-Path $env:TEMP 'f02-999.json'
$m=Join-Path $env:TEMP 'f02-999.md'
git show "${r}:docs/prd_progress.json" > $j
$p='docs/F02-identidade-sessao-e-autorizacao/implementation-progress.md'
git show "${r}:$p" > $m
node -e "JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'))" $j
npx --yes markdownlint-cli2@0.20.0 $m
Remove-Item -LiteralPath $j,$m
```

Exits: diff `0`; JSON `0`; Markdown `0`.

### Boundaries 84c9b99 a 1eb47ac

Aplicar o mesmo shape substituindo `$r` por:

```text
84c9b99f2e5e5038c33926eb7519224fc297e9d4
24807153f039cbafa7601e9fbdfb14212f3287e0
1eb47ac4ef4c02cc40200cb219b154b2d19c6d4d
```

Comando comum:

```powershell
git diff --check 7c2230f045c54c21ac698fae41977698a45aa3f4...$r
$f=Join-Path $env:TEMP "f02-$r.md"
$p='docs/F02-identidade-sessao-e-autorizacao/implementation-progress.md'
git show "${r}:$p" > $f
npx --yes markdownlint-cli2@0.20.0 $f
Remove-Item -LiteralPath $f
```

Exits em cada SHA: diff `0`; Markdown `0`.

### Boundary 0223cc3e34181c978b3860716f1120a3f5497a13

```powershell
$base='7c2230f045c54c21ac698fae41977698a45aa3f4'
$r='0223cc3e34181c978b3860716f1120a3f5497a13'
git diff --check "$base...$r"
$a=Join-Path $env:TEMP 'f02-022-progress.md'
$b=Join-Path $env:TEMP 'f02-022-review.md'
$pa='docs/F02-identidade-sessao-e-autorizacao/implementation-progress.md'
$pb='docs/F02-identidade-sessao-e-autorizacao/review-log-step-1.md'
git show "${r}:$pa" > $a
git show "${r}:$pb" > $b
npx --yes markdownlint-cli2@0.20.0 $a $b
Remove-Item -LiteralPath $a,$b
```

Exits: diff `0`; Markdown `1`, com seis MD013.

### Boundary a31005892478f3ac230daad56347bc571a41df2f

```powershell
$base='0223cc3e34181c978b3860716f1120a3f5497a13'
$r='a31005892478f3ac230daad56347bc571a41df2f'
git diff --check "$base...$r"
$a=Join-Path $env:TEMP 'f02-a31-progress.md'
$b=Join-Path $env:TEMP 'f02-a31-review.md'
$pa='docs/F02-identidade-sessao-e-autorizacao/implementation-progress.md'
$pb='docs/F02-identidade-sessao-e-autorizacao/review-log-step-1.md'
git show "${r}:$pa" > $a
git show "${r}:$pb" > $b
npx --yes markdownlint-cli2@0.20.0 $a $b
Remove-Item -LiteralPath $a,$b
```

Exits: diff `0`; Markdown `0`.

### Boundary ac090ec5d34c09f39843d1703a3f60fdc8eac1e1

```powershell
$base='7c2230f045c54c21ac698fae41977698a45aa3f4'
$r='ac090ec5d34c09f39843d1703a3f60fdc8eac1e1'
git diff --check "$base...$r"
$a=Join-Path $env:TEMP 'f02-ac0-progress.md'
$b=Join-Path $env:TEMP 'f02-ac0-review.md'
$pa='docs/F02-identidade-sessao-e-autorizacao/implementation-progress.md'
$pb='docs/F02-identidade-sessao-e-autorizacao/review-log-step-1.md'
git show "${r}:$pa" > $a
git show "${r}:$pb" > $b
npx --yes markdownlint-cli2@0.20.0 $a $b
Remove-Item -LiteralPath $a,$b
```

Exits: diff `0`; Markdown `0`.

### Boundary 154e8fb8bc46f94b99535429619694bdf9fa523d

```powershell
$base='7c2230f045c54c21ac698fae41977698a45aa3f4'
$r='154e8fb8bc46f94b99535429619694bdf9fa523d'
git diff --check "$base...$r"
$a=Join-Path $env:TEMP 'f02-154-progress.md'
$b=Join-Path $env:TEMP 'f02-154-review.md'
$pa='docs/F02-identidade-sessao-e-autorizacao/implementation-progress.md'
$pb='docs/F02-identidade-sessao-e-autorizacao/review-log-step-1.md'
git show "${r}:$pa" > $a
git show "${r}:$pb" > $b
npx --yes markdownlint-cli2@0.20.0 $a $b
Remove-Item -LiteralPath $a,$b
```

Exits: diff `0`; Markdown `0`, mas a revisão identificou que o disable
de MD013 mascarava erros de linha. Corrigido no commit atual.

### Boundary 63b6d1b67b722dbdb1fa1e02cb6150bc9c34f62d

```powershell
$base='7c2230f045c54c21ac698fae41977698a45aa3f4'
$r='63b6d1b67b722dbdb1fa1e02cb6150bc9c34f62d'
git diff --check "$base...$r"
$a=Join-Path $env:TEMP 'f02-63b-progress.md'
$b=Join-Path $env:TEMP 'f02-63b-review.md'
$pa='docs/F02-identidade-sessao-e-autorizacao/implementation-progress.md'
$pb='docs/F02-identidade-sessao-e-autorizacao/review-log-step-1.md'
git show "${r}:$pa" > $a
git show "${r}:$pb" > $b
npx --yes markdownlint-cli2@0.20.0 $a $b
Remove-Item -LiteralPath $a,$b
```

Exits: diff `0`; Markdown `0` apenas enquanto o disable de MD013
permanecia em `implementation-progress.md`. A revisão retornou
Standards 1 / Spec 1.

### Boundary 4b7f6bcdd38d24b5f0d726d6434b53303d900b43

```powershell
$base='7c2230f045c54c21ac698fae41977698a45aa3f4'
$r='4b7f6bcdd38d24b5f0d726d6434b53303d900b43'
git diff --check "$base...$r"
$a=Join-Path $env:TEMP 'f02-4b7-progress.md'
$b=Join-Path $env:TEMP 'f02-4b7-review.md'
$pa='docs/F02-identidade-sessao-e-autorizacao/implementation-progress.md'
$pb='docs/F02-identidade-sessao-e-autorizacao/review-log-step-1.md'
git show "${r}:$pa" > $a
git show "${r}:$pb" > $b
npx --yes markdownlint-cli2@0.20.0 $a $b
Remove-Item -LiteralPath $a,$b
```

Exits: diff `0`; Markdown `0`, com MD013 ainda suprimido apenas no
diário. A revisão retornou Standards 1 / Spec 0.
