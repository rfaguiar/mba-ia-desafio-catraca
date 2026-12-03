# AGENTS.md

Este arquivo é o índice curto para agentes. Leia somente os guias acionados pela tarefa; não carregue toda a pasta `docs/agent-guides/` por padrão.

## Comandos operacionais

```bash
npm run up
npm run down
npm run gates
```

O mapa está em `README.md`: PRD, triples por feature, estado, relatórios,
diários, scripts e Compose. O detalhe de implementação está nos guias abaixo;
arquivos específicos de ferramentas devem apontar para este índice.

## Fontes de verdade

Antes de implementar:

1. `docs/PRD.md`;
2. `docs/F<ID>-<nome>/spec.md`;
3. `docs/F<ID>-<nome>/plan.md`;
4. `docs/F<ID>-<nome>/contract.md`;

Precedência funcional: prompt explícito do usuário → contrato → spec → plan → este índice → guias especializados. `docs/prd_progress.json` é o estado de ciclo de vida; `implementation-progress.md` é o diário auditável.

## Carregamento preguiçoso

Leia o guia somente quando houver correspondência:

| Situação | Guia obrigatório |
|---|---|
| Implementar ou alterar código, modelar domínio, testar, compilar ou executar | [implementation.md](docs/agent-guides/implementation.md) |
| Criar/revisar commit, branch, PR, worktree, avaliação ou merge | [git-review-evaluation.md](docs/agent-guides/git-review-evaluation.md) |
| Executar features em paralelo, abrir wave ou coordenar subagentes | [parallelism.md](docs/agent-guides/parallelism.md) |
| Trabalho limitado a documentação, sem código ou Git | Não carregue os guias; siga as fontes de verdade e valide o Markdown |

## Regras sempre ativas

- Use DDD tático e Clean Architecture via `clean-arch`; TDD é obrigatório para as demais features, mas não para F01.
- Não implemente sem `spec.md`, `plan.md` e `contract.md`.
- Todo commit deve estar verde, auditável e revisável.
- Limite cada commit a 500 linhas de código produtivo, excluindo testes, docs, migrations geradas e artefatos gerados.
- O boundary de commit é cada step executável do `plan.md`.
- Para F01, não há `code-review` por commit; a única revisão de implementação ocorre ao final, em contexto separado, contra todos os critérios de F01 no PRD e no contrato.
- Execute `code-simplifier` no escopo recém-modificado antes do commit.
- O `evaluator` final deve ser outro contexto, jamais o implementador.
- Não avance um slice com revisão pendente.
- Use Conventional Commits: `<type>(F<ID>): <ação e motivo curtos>`.
- Não faça commit direto em `master`; use `feature/*`, `fix/*` ou `merge/*` e integre por PR.
- Ao concluir cada etapa pronta para integração, crie PR descritivo e acione um agente revisor autônomo e separado para revisar, aprovar e fazer merge na `master`; nunca autoaprove no contexto do implementador.
- Não use `--no-verify`, amend para ocultar correção, squash da wave, mock em produção ou segredo.
- Paralelize quando o grafo permitir e as features forem independentes; Foundation e dependências são sempre seriadas.
- Atualize `docs/prd_progress.json` e o `implementation-progress.md` da feature em cada slice.

## Exceção de processo para F01

- TDD e a criação de testes unitários ou de integração não são obrigatórios na F01.
- A validação da F01 usa lint, typecheck, build, arquitetura, dependências, smoke/runtime, E2E crítico e inspeção direta quando aplicável.
- A revisão pós-commit e a exigência de zero achados por slice estão suspensas; commits permanecem verdes, auditáveis e limitados pelo plano.
- Ao término da implementação, faça uma única revisão global e independente dos critérios de F01 em `docs/PRD.md` e no Coverage Manifest do contrato.
- Corrija em commits adicionais qualquer critério global ausente ou incorreto, depois repita somente a revisão global.
- Esta exceção não se aplica às demais features.

## Skills

Acione skills conforme o papel, sem carregá-las antecipadamente: `tdd` (exceto F01), `clean-arch`, `code-simplifier`, `code-review`, `git-workflow-and-versioning`, `implement-feature`, `implement-and-evaluate`, `implement-and-evaluate-tmux`, `evaluator` e a skill específica da tecnologia.

Se um guia não cobrir uma situação, pare e reporte a lacuna em vez de inventar uma regra conflitante.
