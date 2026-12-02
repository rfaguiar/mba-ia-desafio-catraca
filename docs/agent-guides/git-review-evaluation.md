# Guia de Git, revisão e avaliação

Carregue este guia ao criar branches, commits, PRs, revisões, correções, avaliações ou merges.

## Branches

`master` é a branch padrão.

- feature: `feature/F<ID>-<descricao-curta>`;
- correção: `fix/F<ID>-<descricao-curta>`;
- integração: `merge/wave-N-<descricao-curta>`.

Não faça commit ou push direto em `master`. Integre somente por PR. Antes do PR, atualize a branch com `master` sem reescrever commits compartilhados. Não force-push branch compartilhada.

## Commits

Use Conventional Commits:

```text
<type>(F<ID>): <ação e motivo curtos>
```

Tipos: `feat`, `fix`, `test`, `refactor`, `docs`, `chore`, `build`, `ci`.

- Um commit representa um comportamento verificável.
- Stage somente paths explícitos; não use `git add .` ou `git add -A`.
- Inspecione `git diff --staged` e procure segredos.
- Execute hooks; `--no-verify` é proibido.
- Não use amend para esconder correção.
- Correções de revisão recebem commit novo e são revisadas novamente.
- Não faça squash da wave; preserve merge commits e a prova de paralelismo.

## Revisão obrigatória após cada commit

1. Salve hash e pai.
2. Abra subagente `code-review` novo e isolado.
3. Fixe o diff `HEAD^...HEAD`.
4. Forneça `spec.md`, `contract.md`, `AGENTS.md`, o guia ativo e o log do slice.
5. Exija dois eixos independentes:
   - Standards: arquitetura, DDD/Clean Architecture, simplicidade, testes e segurança;
   - Spec: requisito ausente/parcial, comportamento incorreto e escopo indevido.
6. Aguarde a resposta.
7. Não inicie outro slice enquanto houver pendência.
8. Corrija cada achado em commit adicional.
9. Repita até Standards = 0 e Spec = 0 achados acionáveis.

O revisor não altera o worktree e não avalia o contrato completo. O implementador decide e aplica correções; o revisor devolve achados.

Achado subjetivo recusado exige justificativa em `implementation-progress.md`, commit próprio e nova revisão.

## Avaliação

`evaluator` é executado por contexto novo depois da implementação integral. Ele:

- verifica `contract.md`;
- persiste relatório imutável;
- registra data, commit, ferramenta, modelo, veredito e evidência;
- atualiza somente o estado da feature correspondente.

Não edite relatório de avaliação; uma nova execução gera outro arquivo. Falha volta ao implementador, que cria correção testada, commitada e revisada antes de nova avaliação.

## Progresso

Atualize em cada slice:

- `docs/prd_progress.json`, somente a entrada da feature;
- `docs/F<ID>-<nome>/implementation-progress.md`, com commit, gates, critérios/itens, revisão e desvios;
- mensagens de commit, comportamento entregue e motivo.

Use “parcial” para prontidão preliminar. Somente o avaliador concede a evidência canônica do contrato.

## PR

Todo PR contém:

- feature e dependências;
- resumo e commits auditáveis;
- gates e evidências;
- estado de contrato e progresso;
- revisão limpa do último commit;
- riscos, desvios, pendências e rollback quando necessário.

Antes do merge:

- branch atualizada com `master`;
- suíte relevante verde;
- nenhum commit ignora gates;
- última revisão limpa;
- diff sem segredos;
- conflitos resolvidos por commits adicionais revisados.

Wave:

1. uma feature por branch/worktree;
2. PRs distintos e visíveis;
3. primeiro commit de cada PR anterior ao último dos demais;
4. conflitos integrados em branch própria;
5. PR mergeado sem squash;
6. fluxo integrado executado em `master` a partir de clone limpo.

## Proibições

Não use mock produtivo, commit red, runtime não exercitado, commit direto em `master`, rewrite da wave, autoavaliação como prova final ou expectativa alterada sem mudança válida do contrato.
