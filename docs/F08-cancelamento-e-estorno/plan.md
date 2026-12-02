# Plano de Implementação: Cancelamento e estorno

**Pré-requisitos:**

- F01 transitiva e F02, F03 e F04 concluídas, verificadas e mergeadas; seus triples são contratos aprovados.
- Monorepo npm, `apps/backend`, `apps/web`, PostgreSQL 16, Prisma, Fastify, BFF, sessão, eventos, ingressos, jobs, worker e Playwright disponíveis.
- Docker Compose, Git e Node.js LTS disponíveis.
- Branch `feature/F08-cancelamento-e-estorno` criada a partir de `master`; nenhum commit direto em `master`.
- `spec.md` e `contract.md` de F08 lidos integralmente; dependências F05–F07 não fazem parte do closure.

## Protocolo obrigatório para cada step

**[P-SLICE]** Todo step é boundary de commit verde. Executar TDD red → green sem commit red; preservar DDD/Clean Architecture; confirmar seam público e IDs de contrato afetados; incluir testes unitários e, quando houver fronteira externa, integração real; rodar testes focados, lint, typecheck, arquitetura, build/execução e runtime/HTTP/PostgreSQL/browser aplicáveis; aplicar `code-simplifier`; manter no máximo 500 linhas de código produtivo adicionadas/modificadas; atualizar `docs/prd_progress.json` e `implementation-progress.md` com critério/item, commit, gates, evidências e desvios; criar Conventional Commit com hooks e acionar `code-review` novo e isolado sobre `HEAD^...HEAD` nos eixos Standards e Spec. Não iniciar outro step com pendência; corrigir em commit novo, sem amend, e revisar novamente até zero. O COMO e os paths estão na spec.

### Fase 1: Terminalidade e rastreabilidade

**1. Diário de implementação** - Criar o diário auditável da feature com slice, commit/assunto, gates, critérios/itens, revisão e desvios, mantendo-o como trilha de cada boundary. **Cumprir [P-SLICE].**

**2. Linguagem de terminalidade** - Entregar os conceitos públicos de cancelamento, evento durável, contagens e erros, fazendo `cancelled` e `refunded` permanecerem estados terminais. **Cumprir [P-SLICE].**

**3. Política de operabilidade** - Entregar a política usada por edição, publicação, venda e check-in para bloquear um evento cancelado sem duplicar regras. **Cumprir [P-SLICE].**

**4. Cancelamento em aplicação** - Entregar o caso de uso público e seu DTO, com papel/propriedade, confirmação explícita e resultado estável para primeira tentativa e repetição. **Cumprir [P-SLICE].**

### Fase 2: Commit atômico em PostgreSQL

**5. Migração de cancelamento** - Evoluir Prisma/PostgreSQL com instante/ator, constraints de estado, histórico de check-in e registro único do evento durável conforme a spec. **Cumprir [P-SLICE].**

**6. Factory de estados** - Produzir os estados próprios de F08 para eventos, ingressos e jobs que permitam exercitar o contrato sem implementar outros siblings da Wave 5. **Cumprir [P-SLICE].**

**7. Cancelamento do agregado** - Persistir a terminalidade do evento sob lock, incluindo zero ocupação e resposta neutra para alheio/inexistente. **Cumprir [P-SLICE].**

**8. Transição dos ingressos** - Converter somente `confirmed` para `refunded` e `pending` para `cancelled`, preservando declined, preço, código e histórico de check-in. **Cumprir [P-SLICE].**

**9. Jobs e evento durável** - Encerrar jobs atingidos e criar `event.cancelled.v1` dentro da mesma transaction, provando que nenhum artefato aparece antes do commit. **Cumprir [P-SLICE].**

**10. Idempotência e rollback** - Entregar repetição simultânea sem segundo efeito e rollback total diante de falha antes do commit, observando todas as tabelas envolvidas. **Cumprir [P-SLICE].**

### Fase 3: Consultas e proteção concorrente

**11. Bloqueio da reserva** - Integrar o boundary comum de F04 para produzir `event_not_available` após cancelamento e serializar a corrida com a linha do evento. **Cumprir [P-SLICE].**

**12. Catálogos e disponibilidade** - Remover o evento da vitrine e da projeção de parceiro após o commit, expondo a prova por probe F08 fechado sem implementar F06. **Cumprir [P-SLICE].**

**13. Edição e publicação bloqueadas** - Reforçar os casos de uso de F03 para recusar qualquer alteração ou republicação de um `cancelled` sem revelação parcial. **Cumprir [P-SLICE].**

**14. Snapshot operacional e check-in bloqueados** - Entregar o snapshot/preparation probe de receita zero e estornos, além da política que dá **Evento cancelado** após pertencimento, sem implementar F07. **Cumprir [P-SLICE].**

**15. Resposta tardia do gateway** - Endurecer worker e transição F04 para que aprovação/recusa condicional afete somente `pending` e conclua job terminal sem nova liberação. **Cumprir [P-SLICE].**

**16. Concorrência integrada** - Provar cancelamento contra compra, check-in e job de gateway concorrentes com um único resultado terminal e sem oversell, dupla vaga ou estado parcial. **Cumprir [P-SLICE].**

### Fase 4: HTTP, BFF e experiência de gestão

**17. Rota de cancelamento** - Expor handler/rota Fastify com `Origin`, Zod, sessão, status e corpos definidos, incluindo idempotência e acesso neutro. **Cumprir [P-SLICE].**

**18. BFF do cancelamento** - Encaminhar ação, cookie, origem e resposta exclusivamente pela origem Next.js sem expor a URL do backend. **Cumprir [P-SLICE].**

**19. Confirmação irreversível** - Entregar diálogo, prevenção de duplo submit e recarga da URL própria após o retorno confirmado. **Cumprir [P-SLICE].**

**20. Estado visual cancelado** - Remover edição, publicação e check-in, exibir **Evento cancelado** e refletir zero vagas/receita e contagem de estornados após reload. **Cumprir [P-SLICE].**

### Fase 5: Prova integrada e entrega

**21. Gateway tardio real** - Exercitar finais longos `0003/0004` com cancelamento antes da resposta, confirmar terminalidade em até 10 segundos e aguardar a conclusão tardia sem efeito. **Cumprir [P-SLICE].**

**22. Avaliação e PR** - Executar gates oficiais, integração PostgreSQL/Fastify/worker e Playwright de F08; obter veredito independente do `evaluator`, registrar relatório/progresso e abrir PR para `master` somente com revisão final limpa, riscos, rollback e evidências. **Cumprir [P-SLICE].**

## Fechamento da feature

Os 22 slices cobrem cinco fases sem fase exclusiva de testes. Slices que compartilham schema, transaction, worker, BFF, composition root ou página permanecem seriados; slices finalizam verdes, observáveis, revisados e dentro de 500 linhas produtivas. F08 só inicia após F02/F03/F04 e não antecipa F05/F06/F07 como dependências de ambiente ou contrato.
