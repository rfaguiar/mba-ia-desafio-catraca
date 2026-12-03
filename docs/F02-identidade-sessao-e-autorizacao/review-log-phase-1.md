# F02 — Revisões finais da fase 1

## Convenção

Cada linha fixa o commit final revisado por `HEAD^...HEAD`. As revisões
foram executadas em contextos Standards e Spec isolados.

## Step 2 — Linguagem e identidade

- Boundary: `346d50dd0b84d9e48e8c7274cff7092492139537`.
- Standards: 0 achados.
- Spec: 0 achados.
- Cobertura: normalização, papéis, senha, VO e limites Unicode.
- Gates: 10 testes, typecheck, lint, arquitetura, build e diff-check.

## Step 3 — Cadastro de participante

- Boundary: `57d75974596d118e07ce0bda5e09ded6f5755894`.
- Standards: 0 achados.
- Spec: 0 achados.
- Cobertura: e-mail normalizado, papel não promovido, hash antes de
  persistir e shape fora do use case.
- Gates: 4 testes, typecheck, lint, arquitetura, build e diff-check.

## Step 4 — Hash adaptativo

- Boundary: `59b5987034f0f66d9c62754f14d6a8b99313a23a`.
- Standards: 0 achados.
- Spec: 0 achados.
- Cobertura: Argon2id, PHC canônico, parâmetros, variantes e hash
  malformado.
- Gates: 5 testes, typecheck, lint, arquitetura, build e diff-check.

## Step 5 — Persistência

- Boundary: `25c0131a82341aa1eabd351ec1a8e50817d187e5`.
- Standards: 0 achados.
- Spec: 0 achados.
- Cobertura: Prisma/in-memory, round-trip, unicidade normalizada,
  P2002 e delete.
- Gates: 4 testes, PostgreSQL 16, typecheck, lint, arquitetura,
  build e diff-check.
