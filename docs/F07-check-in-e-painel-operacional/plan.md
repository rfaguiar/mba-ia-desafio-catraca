# Plano de Implementação: Check-in e painel operacional

**Pré-requisitos:**

- F02, F03 e F04 concluídas, verificadas e mergeadas antes da execução; seus triples são dependências planejadas aprovadas para a Wave 5.
- F01 transitiva já disponível com monorepo, PostgreSQL 16, Prisma, Fastify, Next.js/BFF, Docker Compose, `.env.test`, Vitest e Playwright.
- Docker, Git, Node.js LTS e browser Playwright disponíveis.
- Branch `feature/F07-check-in-e-painel-operacional` criada a partir de `master`; nenhum commit direto em `master`.
- `spec.md` e `contract.md` de F07 lidos integralmente.

## Protocolo obrigatório para cada step

**[P-SLICE]** Todo step é um boundary de commit verde. Executar TDD red → green sem commitar red; preservar DDD/Clean Architecture; ter seam público, testes de unidade e integração real quando a fronteira exigir; rodar testes focados, lint, typecheck, arquitetura, build/execução e runtime/browser aplicável; aplicar `code-simplifier`; confirmar no máximo 500 linhas de código produtivo adicionadas ou modificadas; atualizar `docs/prd_progress.json` e `implementation-progress.md` com critérios/itens, gates, evidências e desvios; criar Conventional Commit com hooks; acionar `code-review` isolado sobre `HEAD^...HEAD` nos eixos Standards e Spec e aguardar zero pendências. Correções recebem commits novos, sem amend, com nova revisão. Os paths e o COMO estão na spec.

### Fase 1: Rastreabilidade e fronteira de operação

**1. Diário de implementação** - Criar `docs/F07-check-in-e-painel-operacional/implementation-progress.md` com tabela auditável de slice, commit, gates, itens/critérios, revisão e desvios. **Cumprir [P-SLICE].**

**2. Linguagem de check-in** - Entregar os conceitos públicos de decisão e os erros que representam as cinco prioridades sem depender de Prisma, Fastify ou React. **Cumprir [P-SLICE].**

**3. Snapshot operacional** - Entregar o modelo público e a validação dos seis contadores do painel, preservando centavos e categorias independentes. **Cumprir [P-SLICE].**

**4. Portas de aplicação** - Definir os boundaries públicos de check-in atômico e leitura de painel consumidos pelos casos de uso, mantendo dependências apontando para dentro. **Cumprir [P-SLICE].**

### Fase 2: Atomicidade e consulta PostgreSQL

**5. Factory operacional** - Produzir os estados de ingressos, preços históricos e eventos próprios necessários ao contrato sem executar siblings fora do closure. **Cumprir [P-SLICE].**

**6. Prioridade persistida** - Entregar a leitura inicial que distingue código inexistente ou de outro evento antes de qualquer decisão dependente do estado do evento. **Cumprir [P-SLICE].**

**7. Uso único condicional** - Implementar verticalmente a mutação atômica de um ingresso confirmado com timestamp único e sem sobrescrever uma tentativa vencedora. **Cumprir [P-SLICE].**

**8. Concorrência simultânea** - Provar no PostgreSQL real que tentativas simultâneas do mesmo código produzem uma única entrada e não registram timestamp ou contador duplicado. **Cumprir [P-SLICE].**

**9. Lock de cancelamento** - Integrar a observação serializada do evento ao check-in para que o aviso de evento cancelado prevaleça depois do pertencimento do código. **Cumprir [P-SLICE].**

**10. Agregação do painel** - Entregar uma única query que separa confirmed, pending, check-ins, vagas, receita histórica e refunded sobre um snapshot coerente. **Cumprir [P-SLICE].**

**11. Snapshot pós-check-in** - Devolver do mesmo commit de entrada o painel recalculado, preservando rollback total diante de falha antes do commit. **Cumprir [P-SLICE].**

### Fase 3: Casos de uso e API Fastify

**12. Autorização operacional** - Aplicar sessão, papel e propriedade do evento em ambos os casos de uso antes de revelar painel ou processar código. **Cumprir [P-SLICE].**

**13. Caso de uso de check-in** - Expor a operação pública que coordena a autorização, a prioridade e a porta transacional, retornando somente DTO sanitizado. **Cumprir [P-SLICE].**

**14. POST de check-in** - Entregar o handler, schema Zod e rota Fastify com `200` de sucesso e os cinco resultados exatos na prioridade do contrato. **Cumprir [P-SLICE].**

**15. GET de painel** - Entregar o handler, schema e rota Fastify com contadores estáveis, acesso próprio e respostas neutras. **Cumprir [P-SLICE].**

**16. BFF operacional** - Encaminhar GET/POST same-origin, cookie `HttpOnly`, `Origin`, status e corpo sem expor a URL interna do backend. **Cumprir [P-SLICE].**

### Fase 4: Experiência na URL própria

**17. Painel visível** - Integrar os seis contadores à página própria do evento, carregando o snapshot inicial no servidor e exibindo categorias semanticamente separadas. **Cumprir [P-SLICE].**

**18. Formulário de check-in** - Entregar entrada por código, prevenção de dupla submissão, uma mensagem por tentativa e atualização dos contadores com a resposta confirmada. **Cumprir [P-SLICE].**

**19. Estado cancelado e acesso** - Substituir ou desabilitar o formulário em evento cancelado e preservar a superfície neutra para visitante, participante e URL alheia. **Cumprir [P-SLICE].**

### Fase 5: Verificação integrada e entrega

**20. Evidência, avaliação e PR** - Executar gates oficiais, integrações de concorrência/rollback, Playwright das prioridades/painel/ownership e build real; obter veredito canônico em contexto separado do `evaluator`, registrar progresso e abrir PR para `master` somente após revisões Standards/Spec limpas. **Cumprir [P-SLICE].**

## Fechamento da feature

Os 20 slices cobrem 5 fases sem fase exclusiva de testes. Slices que compartilham schema, query transacional, composição, BFF ou página permanecem seriados; cada um termina com red → green local, gates, exercício observável, registro de progresso, commit verde e revisão isolada. A execução exige F02–F04 concluídas e mantém F05, F06 e F08 apenas como consumidores futuros; a avaliação final pertence a contexto independente.

