# Plano de Implementação: Compra, vagas e processamento do gateway

**Pré-requisitos:**

- F01, F02 e F03 concluídas, verificadas e mergeadas antes da execução; seus triples são os contratos planejados consumidos nesta Wave 4.
- Monorepo npm, `apps/web`, `apps/backend`, PostgreSQL 16, Prisma, Fastify, worker persistido, gateway simulado, BFF, sessão, eventos e termos de compra disponíveis.
- Docker Compose, Git, Node.js LTS e browser Playwright disponíveis.
- Branch curta `feature/F04-compra-vagas-e-processamento-do-gateway` criada a partir de `master`; nenhum commit direto em `master`.
- `spec.md` e `contract.md` de F04 lidos integralmente.

## Protocolo obrigatório para cada step

**[P-SLICE]** Todo step é um commit boundary. Entregar em TDD red → green sem commit no estado red; preservar DDD/Clean Architecture; executar testes focados e integração/ runtime/ browser quando a fronteira exigir; executar lint, typecheck, arquitetura e demais gates oficiais; aplicar `code-simplifier`; confirmar no máximo 500 linhas de código produtivo adicionadas ou modificadas; atualizar `docs/prd_progress.json` e `implementation-progress.md` com gates, itens/critérios tocados, commit e desvios; criar Conventional Commit verde com hooks; então solicitar `code-review` isolado sobre `HEAD^...HEAD` nos eixos Standards e Spec. Não iniciar o step seguinte enquanto houver achado; correção recebe novo commit e nova revisão. Detalhes técnicos e paths estão na spec.

### Fase 1: Rastreamento e linguagem de reserva

**1. Diário de implementação** - Criar o diário auditável da feature com slices, commits, gates, itens/critério afetados, revisão, desvios e evidências; manter o arquivo atualizado a cada boundary. **Cumprir [P-SLICE].**

**2. Linguagem de ingresso** - Entregar o agregado, os VOs, o status, o canal e os erros públicos que sustentam um ingresso sanitizado e rico sem antecipar Prisma ou HTTP. **Cumprir [P-SLICE].**

**3. Contextos de reserva** - Entregar a união pública dos canais web e parceiro, diferenciando identidade confiável de contato por e-mail sem duplicar o caso de uso. **Cumprir [P-SLICE].**

**4. Sanitização de cartão** - Entregar a validação de 16 dígitos, o fluxo de extração do final e proteções para que o número completo não atravesse os limites persistentes ou observáveis. **Cumprir [P-SLICE].**

**5. Saída de ingresso** - Entregar os DTOs e a consulta mínima para produzir resposta, preparação de F05/F06/F07 e histórico de preço sem serializar entidade. **Cumprir [P-SLICE].**

### Fase 2: Reserva atômica e modelo persistido

**6. Migração de ingressos** - Evoluir Prisma/PostgreSQL com ingressos, estados, relações, código único, contagem por evento, índices e constraints de canal. **Cumprir [P-SLICE].**

**7. Evolução dos jobs** - Vincular cada reserva a um único job persistido, acrescentar lease/recuperação e preservar os jobs genéricos já entregues por F01. **Cumprir [P-SLICE].**

**8. Reserva transacional** - Entregar o caso de uso vertical que bloqueia o evento, reconcilia contagem, cria ingresso e job e confirma a vaga em uma única transação. **Cumprir [P-SLICE].**

**9. Conflito sold out** - Entregar o rollback sem versão parcial, a disponibilidade negativa neutra e o erro estável de falta de vaga para os consumidores comuns. **Cumprir [P-SLICE].**

**10. Persistência de histórico** - Garantir que preço corrente seja copiado no ingresso e permaneça imutável mesmo depois de edição do evento, por meio do boundary e mapper de F04. **Cumprir [P-SLICE].**

**11. Concorrência de vagas** - Exercitar duas rodadas distintas com lotação 5 e 30 reservas concorrentes, obtendo exatamente 5 aceites e 25 conflitos sem ultrapassar capacidade. **Cumprir [P-SLICE].**

### Fase 3: Gateway, worker e transições

**12. Integração do gateway** - Adaptar o gateway simulado de F01 para receber somente o sufixo e preservar exatamente os cinco comportamentos e faixas temporais padrão. **Cumprir [P-SLICE].**

**13. Claim paralelo persistido** - Entregar reivindicação segura, concorrência entre jobs independentes, lease, backoff e retomada após reinício com base em PostgreSQL. **Cumprir [P-SLICE].**

**14. Aprovação idempotente** - Aplicar decisão aprovada somente a `pending` e impedir efeito duplicado ou mudança de estado terminal. **Cumprir [P-SLICE].**

**15. Recusa e liberação** - Aplicar recusa somente a `pending` e liberar exatamente uma vaga na mesma transação, inclusive diante de reexecução. **Cumprir [P-SLICE].**

**16. Recuperação de falhas** - Manter ticket e job recuperáveis diante de erro inesperado, retry sem evento financeiro duplicado e cleanup do lease após restart. **Cumprir [P-SLICE].**

**17. Timings do desafio** - Provar em runtime os finais curtos e longos, incluindo ausência de bloqueio serial entre um job de 30–40 segundos e outro de 2–5 segundos. **Cumprir [P-SLICE].**

### Fase 4: HTTP, BFF e experiência web

**18. Compra web HTTP** - Expor a reserva do participante com sessão, origem, validação de cartão, resposta `202` sanitizada e erros estáveis. **Cumprir [P-SLICE].**

**19. BFF same-origin** - Encaminhar a compra pela origem web, repassando sessão/corpo/status/cookies permitidos sem expor URL interna ou número do cartão ao browser. **Cumprir [P-SLICE].**

**20. Probe de preparação** - Entregar endpoints fechados por configuração para contexto de parceiro e observação de ticket, permitindo testar a operação comum sem implementar autenticação ou rotas de F06. **Cumprir [P-SLICE].**

**21. Compra na vitrine** - Entregar formulário mínimo para participante, estado `pending`, prevenção de duplo submit, limpeza do cartão e mensagem exata **Ingressos esgotados**. **Cumprir [P-SLICE].**

**22. Observabilidade sem PII** - Revisar serializers, erros, logs, métricas e artefatos para negar o cartão completo em todas as superfícies enquanto preserva IDs necessários ao diagnóstico. **Cumprir [P-SLICE].**

### Fase 5: Verificação integrada e integração

**23. Avaliação e PR** - Executar os gates oficiais, testes de integração/concorrência/timing e as jornadas Playwright reais; obter o veredito canônico em contexto novo de `evaluator`, persistir progresso e relatório, corrigir por commits revisados e abrir PR para `master` com evidências. **Cumprir [P-SLICE].**

## Fechamento da feature

Os 23 steps cobrem 5 fases verticais e permanecem seriais quando compartilham schema, worker, composition root, BFF, configuração ou estado de evento. Cada step termina verde, revisado e limitado a 500 linhas de código produtivo; F05–F08 continuam apenas preparados. A implementação só inicia após F01–F03 estarem concluídas, e o `evaluator` final é separado do implementador.
