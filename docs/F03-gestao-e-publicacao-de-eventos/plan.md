# Plano de Implementação: Gestão e publicação de eventos

**Pré-requisitos:**

- F01 e F02 efetivamente implementadas, verdes e mergeadas antes da execução.
- Monorepo npm, `apps/web`, `apps/backend`, Fastify, Prisma/PostgreSQL, BFF, seed, `.env.test`, cookies e autorização por propriedade disponíveis conforme os triples planejados de F01/F02.
- Docker Compose, Git, Node.js LTS e browser Playwright disponíveis.
- Branch curta `feature/F03-gestao-e-publicacao-de-eventos` criada a partir de `master`; nenhum commit direto em `master`.
- `spec.md` e `contract.md` de F03 lidos integralmente.

## Protocolo obrigatório para cada step

**[P-SLICE]** Todo step é um commit boundary. Entregar em TDD red → green sem commit no estado red; preservar DDD/Clean Architecture; executar testes focados, integração quando banco/HTTP/BFF/browser exigir, lint, typecheck, arquitetura, build/execução e exercício de runtime do comportamento alterado; aplicar `code-simplifier`; confirmar no máximo 500 linhas de código produtivo adicionadas ou modificadas; atualizar `docs/prd_progress.json` e `implementation-progress.md` com gates, itens/critérios tocados, commit e desvios; criar commit Conventional Commit verde com hooks; então abrir revisão isolada `code-review` sobre `HEAD^...HEAD` nos eixos Standards e Spec. Não iniciar o step seguinte enquanto houver achado; correção recebe commit novo e nova revisão. Detalhes técnicos e paths estão na spec.

### Fase 1: Rastreabilidade e núcleo do evento

**1. Diário de implementação** - Criar `docs/F03-gestao-e-publicacao-de-eventos/implementation-progress.md` com tabela auditável de slice, commit/assunto, gates, itens/critérios, revisão e desvios. **Cumprir [P-SLICE].**

**2. Linguagem de evento** - Entregar ID, VOs, estado e erros do agregado conforme a spec, cobrindo os limites de entrada em seams públicos sem antecipar infraestrutura. **Cumprir [P-SLICE].**

**3. Invariantes de criação** - Entregar o agregado e o caso de uso vertical de criação de rascunho para organizador, mantendo data futura, preço e lotação válidos e proprietário imutável. **Cumprir [P-SLICE].**

**4. Persistência do agregado** - Criar modelo, migração, mapper e adapter de escrita, com constraints e contadores necessários para tornar a criação durável sem alterar F01/F02. **Cumprir [P-SLICE].**

### Fase 2: Gestão e autorização

**5. Listagem do proprietário** - Entregar query e caso de uso que devolvem somente eventos próprios, reutilizando o principal de F02 sem dados de outro organizador. **Cumprir [P-SLICE].**

**6. Detalhe por URL própria** - Entregar query e caso de uso do detalhe; evento alheio e inexistente permanecem indistinguíveis e sem informação parcial. **Cumprir [P-SLICE].**

**7. Edição válida** - Entregar a edição completa do evento próprio, incluindo data futura, preço corrente e persistência atômica da alteração aceita. **Cumprir [P-SLICE].**

**8. Limite de capacidade ocupada** - Entregar aumento permitido e rejeição da redução abaixo das vagas ocupadas com mínimo observável, incluindo proteção transacional conforme a spec. **Cumprir [P-SLICE].**

### Fase 3: Publicação e boundaries

**9. Publicação explícita** - Entregar a transição `draft` → `published` e as recusas neutras de estados não operáveis ou eventos alheios. **Cumprir [P-SLICE].**

**10. Termos de compra** - Entregar o boundary público consumido por F04 com snapshot imutável de preço, capacidade, ocupação e disponibilidade; não criar ingressos ou histórico paralelo. **Cumprir [P-SLICE].**

**11. Criação e listagem HTTP** - Expor criação e listagem privada em Fastify com autenticação, schemas, status e corpos definidos na spec. **Cumprir [P-SLICE].**

**12. Detalhe, edição e publicação HTTP** - Expor os demais boundaries privados, incluindo `401/403/404`, conflito de capacidade e `Origin`. **Cumprir [P-SLICE].**

### Fase 4: Catálogo e experiência web

**13. Catálogo público persistido** - Entregar a query e a rota pública que retornam somente eventos publicados e não cancelados, com disponibilidade projetada. **Cumprir [P-SLICE].**

**14. BFF de eventos** - Adaptar a origem única do web para repassar os novos métodos de criação, edição e publicação sem vazar cookie, URL interna ou dados alheios. **Cumprir [P-SLICE].**

**15. Formulário de criação** - Entregar a tela, conversão de reais/centavos, erros por campo e navegação para a URL estável após criação. **Cumprir [P-SLICE].**

**16. Listagem e detalhe do organizador** - Substituir o probe visual de F02 pelo catálogo real próprio e pela página de gestão neutra, preservando redirecionamento/negação por papel. **Cumprir [P-SLICE].**

**17. Edição e publicação na gestão** - Entregar os formulários, limite mínimo de capacidade e ação explícita de publicação, observáveis após recarga. **Cumprir [P-SLICE].**

### Fase 5: Vitrine e fechamento integrado

**18. Vitrine mínima** - Entregar a lista pública de eventos em `/`, renderizada sem dados de proprietário e atualizada por nova consulta após publicação. **Cumprir [P-SLICE].**

**19. Jornadas cross-stack de F03** - Exercitar em browser os caminhos de criação, publicação, edição, conflito de capacidade, URL alheia e catálogo; corrigir somente desvios do triple. **Cumprir [P-SLICE].**

**20. Avaliação e PR** - Executar os gates oficiais sobre F03, obter o veredito canônico em contexto novo de `evaluator`, persistir o relatório e abrir PR para `master` com progresso, riscos e todas as revisões encerradas; qualquer falha retorna como commit revisado. **Cumprir [P-SLICE].**

## Fechamento da feature

Os 20 steps são verticais e seriais quando compartilham schema, composição, autorização, BFF ou UI. Cada step termina verde, revisado e com no máximo 500 linhas de código produtivo; não existe fase exclusiva de testes. A implementação só começa depois de F01 e F02 concluídas, e o `evaluator` final é separado do implementador. O plano não cria dependência de F04–F08.
