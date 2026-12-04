# F02 — Revisões finais da fase 1

## Método comum

- Diff: `HEAD^...HEAD` no boundary indicado.
- Standards: `AGENTS.md`, guias ativos e Clean Architecture.
- Spec: `spec.md`, `plan.md` e `contract.md` da F02.
- Execução: dois reviewers isolados, um por eixo, sem editar arquivos.
- Veredito limpo esperado:
  `No significant issues found in the reviewed changes.`

## Step 2

- Boundary:
  `346d50dd0b84d9e48e8c7274cff7092492139537`.
- Parent:
  `673b35d...` (resolvido por `git rev-parse
  346d50dd^`).
- Standards output:
  `No significant issues found in the reviewed changes.`
- Spec output:
  `No significant issues found in the reviewed changes.`
- Achados anteriores e disposição: o DTO saiu do domínio, VOs
  receberam igualdade e os limites Unicode foram cobertos.
- Gates observados: 10 testes; typecheck; lint; arquitetura; build;
  `git diff --check`; todos exit 0.

## Step 3

- Boundary:
  `57d75974596d118e07ce0bda5e09ded6f5755894`.
- Parent: resolver com `git rev-parse 57d759745^`.
- Standards output:
  `No significant issues found in the reviewed changes.`
- Spec output:
  `No significant issues found in the reviewed changes.`
- Achados anteriores e disposição: shape saiu do use case, senha é
  validada antes do hash e corrida de unicidade ficou no adapter.
- Gates observados: 4 testes; typecheck; lint; arquitetura; build;
  `git diff --check`; todos exit 0.

## Step 4

- Boundary:
  `59b5987034f0f66d9c62754f14d6a8b99313a23a`.
- Parent: resolver com `git rev-parse 59b598703^`.
- Standards output:
  `No significant issues found in the reviewed changes.`
- Spec output:
  `No significant issues found in the reviewed changes.`
- Achados anteriores e disposição: Argon2id exato, PHC/base64
  canônicos, limites numéricos e relação `m >= 8 * p`.
- Gates observados: 5 testes; typecheck; lint; arquitetura; build;
  `git diff --check`; todos exit 0.

## Step 5

- Boundary:
  `25c0131a82341aa1eabd351ec1a8e50817d187e5`.
- Parent: resolver com `git rev-parse 25c0131a8^`.
- Standards output:
  `No significant issues found in the reviewed changes.`
- Spec output:
  `No significant issues found in the reviewed changes.`
- Achados anteriores: nenhum.
- Gates observados: 4 testes com PostgreSQL 16; typecheck; lint;
  arquitetura; build; `git diff --check`; todos exit 0.

## Conferência do boundary

Para cada SHA acima:

```powershell
git rev-parse "<sha>^"
git diff "<sha>^...<sha>"
git log "<sha>^..<sha>" --oneline
```
