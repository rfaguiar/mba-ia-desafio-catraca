# Plano de Implementação: API de parceiros

**Pré-requisitos:**

- F01, F03 e F04 concluídas, verificadas e mergeadas; seus triples são consumidos por esta exceção de planejamento da Wave 5.
- Dependências transitivas de F03/F04, inclusive F02, estão satisfeitas por seus contratos e implementação.
- Monorepo npm, Fastify, PostgreSQL 16, Prisma, worker/gateway, eventos, reserva comum, consulta de ticket, `.env.test`, factories/seed e gates oficiais disponíveis.
- Docker Compose, Git, Node.js LTS e Playwright disponíveis.
- Branch curta `feature/F06-api-de-parceiros` criada a partir de `master`; nenhum commit direto em `master`.
- `spec.md` e `contract.md` de F06 lidos integralmente.

## Protocolo obrigatório para cada slice

**[P-SLICE]** Todo step é um commit boundary. Entregar em TDD red → green sem commit red; preservar DDD/Clean Architecture; executar testes focados e integração/runtime real quando a fronteira exigir; rodar lint, typecheck, build, arquitetura e os gates oficiais; aplicar `code-simplifier`; confirmar no máximo 500 linhas de código produtivo adicionadas ou modificadas; atualizar `docs/prd_progress.json` e o diário da feature com critérios/itens tocados, gates, commit, evidências, revisão e desvios; criar Conventional Commit verde com hooks; então acionar `code-review` isolado sobre `HEAD^...HEAD` nos eixos Standards e Spec. Não iniciar o step seguinte com achado pendente; toda correção recebe novo commit e revisão. A spec contém os detalhes técnicos e paths.

### Fase 1: Boundary e configuração

**1. Diário de implementação** - Criar `docs/F06-api-de-parceiros/implementation-progress.md` com a tabela auditável de slices, commits, gates, itens/critérios, revisão e desvios. **Cumprir [P-SLICE].**

**2. Configuração da chave** - Disponibilizar a configuração server-side obrigatória da API de parceiros, documentada para desenvolvimento e ausente de URLs, respostas e logs. **Cumprir [P-SLICE].**

**3. Erros públicos do parceiro** - Definir o boundary de erros HTTP estáveis e a sanitização geral sem mover regras de F03/F04 ou vazar detalhes internos. **Cumprir [P-SLICE].**

**4. Gate de autenticação** - Entregar a autenticação `X-Api-Key` na primeira etapa do ciclo Fastify, inclusive antes do parser de body, com resposta estável de recusa. **Cumprir [P-SLICE].**

### Fase 2: Contratos de leitura

**5. Catálogo público adaptado** - Entregar o boundary de aplicação que consome o catálogo público de F03 e produz somente os cinco campos externos, preservando vagas atuais. **Cumprir [P-SLICE].**

**6. Rota de eventos** - Expor `GET /api/partner/events`, o array JSON exato e a serialização que omite estado interno. **Cumprir [P-SLICE].**

**7. Resumo de ingresso adaptado** - Entregar a adaptação que consulta o mesmo ingresso de F04 por ID, independentemente do canal, e produz os cinco campos externos. **Cumprir [P-SLICE].**

**8. Rota de consulta** - Expor `GET /api/partner/tickets/{ticketId}` com `200` e o mapeamento sanitizado de inexistente. **Cumprir [P-SLICE].**

### Fase 3: Compra de parceiro

**9. Schema estrito de compra** - Entregar validação de `buyerEmail` e `cardNumber`, rejeição de campos adicionais e uniformização dos erros de forma/body. **Cumprir [P-SLICE].**

**10. Contexto sem participante** - Entregar a adaptação que transforma o body no contexto `partner` sem resolver, criar, autenticar ou vincular conta. **Cumprir [P-SLICE].**

**11. Reserva comum** - Entregar a chamada ao caso de uso de reserva de F04 e o retorno exato `202/ticketId/code/pending` após a persistência. **Cumprir [P-SLICE].**

**12. Rota de compra e precedência** - Expor `POST /api/partner/events/{eventId}/purchases` com a ordem autenticação, body, evento e vaga e os mapas `404/409`. **Cumprir [P-SLICE].**

### Fase 4: Integração e robustez

**13. Composição das três rotas** - Registrar o plugin encapsulado em Fastify e conectar middleware, handlers, queries e use cases no composition root. **Cumprir [P-SLICE].**

**14. Estado de testes F06** - Entregar seed/factories opt-in para eventos publicáveis, draft, cancelado, sold out e ingressos web/partner, sem depender de F05/F07/F08. **Cumprir [P-SLICE].**

**15. Integração HTTP e PostgreSQL** - Exercitar as três rotas com banco migrado, schemas reais e estado persistido; conferir bodies, precedência e ausência de identidade/criação de conta. **Cumprir [P-SLICE].**

**16. Concorrência herdada** - Provar que 30 compras simultâneas compartilham exatamente a reserva transacional F04 e respeitam capacidade 5 sem duplicar algoritmo em F06. **Cumprir [P-SLICE].**

**17. Sanitização operacional** - Cobrir erro interno, observabilidade, cartão e chave para confirmar que nem campos proibidos nem detalhes de infraestrutura alcançam cliente ou logs. **Cumprir [P-SLICE].**

### Fase 5: Avaliação e integração

**18. E2E API independente** - Executar as jornadas reais de catálogo, compra, consulta imediata, transição do worker e consulta de ingresso de qualquer canal, somente por Fastify e dependências da closure. **Cumprir [P-SLICE].**

**19. Verificação final e avaliação** - Rodar os gates oficiais, atualizar progresso e obter o veredito canônico em contexto novo de `evaluator`; corrigir falhas por commits revisados, separar o implementador do avaliador e preparar a feature para PR a `master`. **Cumprir [P-SLICE].**

## Fechamento da feature

Os 19 steps formam cinco fases verticais e permanecem seriais quando compartilham plugin, composition root, configuração, schema ou estado. Cada step termina verde, revisado e abaixo do limite de 500 linhas de código produtivo; F06 reutiliza F01/F03/F04 e não cria dependências de F05/F07/F08. O branch integra somente por PR, e o `evaluator` final é um contexto separado.
