# Plano de Implementação: Experiência do participante

**Pré-requisitos:**

- F02, F03 e F04 efetivamente implementadas, verdes, avaliadas e mergeadas; seus triples e dependências transitivas concluídos antes da execução.
- Monorepo npm, `apps/web`, `apps/backend`, Next.js/React, Fastify, Prisma/PostgreSQL, BFF same-origin, sessão opaca, catálogo público, reserva, tickets, worker e gateway disponíveis.
- Docker Compose, Git, Node.js LTS e browser Playwright disponíveis.
- Branch curta `feature/F05-experiencia-do-participante` criada a partir de `master`; nenhum commit direto em `master`.
- `spec.md` e `contract.md` de F05 lidos integralmente e F05 desbloqueada em `docs/prd_progress.json`.

## Protocolo obrigatório para cada step

**[P-SLICE]** Todo step é um commit boundary. Entregar em TDD red → green sem commit no estado red; executar testes focados e integração/ runtime/browser quando a fronteira exigir; executar os gates oficiais do produto, lint, typecheck, build, arquitetura e `git diff --check`; aplicar `code-simplifier`; confirmar no máximo 500 linhas de código produtivo adicionadas ou modificadas; atualizar `docs/prd_progress.json` e `implementation-progress.md` com gates, itens/critérios atendidos, commit, revisão e desvios; criar Conventional Commit verde com hooks; então solicitar `code-review` isolado sobre `HEAD^...HEAD` nos eixos Standards e Spec. Não iniciar o step seguinte enquanto houver pendência; correção recebe commit novo e nova revisão. Detalhes técnicos e paths estão na spec.

### Fase 1: Rastreabilidade e boundary de leitura

**1. Diário de implementação** - Criar `docs/F05-experiencia-do-participante/implementation-progress.md` com tabela auditável de slice, commit, gates, IDs tocados, revisão e desvios. **Cumprir [P-SLICE].**

**2. Projeção de ingresso próprio** - Evoluir o contrato de query e o DTO de apresentação para representar somente ingressos web do participante, seus eventos e o estado canônico entregue por F04. **Cumprir [P-SLICE].**

**3. Caso de uso de listagem** - Entregar a listagem autenticada por principal, ordem decrescente e papel participante, sem aceitar identidade do cliente nem consultar internals. **Cumprir [P-SLICE].**

**4. Query PostgreSQL de posse** - Implementar o adapter que filtra vínculo e canal, faz o join sanitizado com evento e usa a estrutura de índice planejada por F04. **Cumprir [P-SLICE].**

### Fase 2: HTTP seguro e BFF

**5. Listagem Fastify** - Expor `GET /api/me/tickets` com resolução de sessão, status estáveis, corpo sanitizado e resposta vazia correta. **Cumprir [P-SLICE].**

**6. Isolamento de conta** - Provar via integração que participante, organizador, visitante e conta alheia não conseguem observar ingressos não pertencentes ao principal. **Cumprir [P-SLICE].**

**7. BFF de Meus ingressos** - Encaminhar a listagem pela origem web, repassando cookie/status/corpo sem expor URL interna, token ou dados permitidos apenas ao backend. **Cumprir [P-SLICE].**

**8. BFF de compra** - Integrar a compra de F04 ao cliente F05 sem duplicar operação, identidade, validação ou regra de sold out. **Cumprir [P-SLICE].**

### Fase 3: Vitrine pública e compra

**9. Cartões de evento publicados** - Evoluir a vitrine para renderizar somente a projeção pública de F03 com nome, data, local, preço e disponibilidade. **Cumprir [P-SLICE].**

**10. Jornada de visitante** - Orientar visitante para login/cadastro antes de comprar, preservando destino local seguro sem tentar reserva sem sessão. **Cumprir [P-SLICE].**

**11. Compra pendente** - Integrar formulário participante, prevenir envio duplicado, limpar cartão e mostrar imediatamente o ingresso `pending` devolvido por F04. **Cumprir [P-SLICE].**

**12. Evento esgotado** - Convergir o snapshot sem vagas e a resposta `409 sold_out` para a mensagem exata **Ingressos esgotados**, sem CTA ou confirmação parcial enganosa. **Cumprir [P-SLICE].**

### Fase 4: Meus ingressos e estado após reload

**13. Página autenticada** - Criar `/my-tickets`, resolver sessão no servidor e renderizar loading, lista vazia, erro e retorno ao login conforme a spec. **Cumprir [P-SLICE].**

**14. Cards e rótulos de ingresso** - Renderizar evento, início, local, preço pago, data e status legível para cada ingresso, preservando valor canônico no DTO. **Cumprir [P-SLICE].**

**15. Código copiável** - Entregar código integral, selecionável e botão acessível com feedback, mantendo fallback manual quando a Clipboard API falhar. **Cumprir [P-SLICE].**

**16. Reload de status** - Garantir que nova navegação/recarregamento consulte a fonte persistida e substitua `pending` por `confirmed` ou `declined` quando F04 já concluiu o job. **Cumprir [P-SLICE].**

**17. Falha sem estado fabricado** - Integrar erros de evento, sold out e rede para não criar, confirmar ou recusar ingresso localmente quando a resposta não oferece verdade observável. **Cumprir [P-SLICE].**

### Fase 5: Verificação integrada e PR

**18. Jornadas cross-stack de vitrine** - Exercitar em browser e rede real visitante, catálogo publicável, login, compra `0001`, resposta `pending` e sold out. **Cumprir [P-SLICE].**

**19. Jornadas cross-stack de ingressos** - Exercitar reload após 5 segundos, isolamento entre contas, códigos copiáveis, estados vazios e falha de rede com banco e worker reais. **Cumprir [P-SLICE].**

**20. Simplificação, gates e avaliação** - Revisar o escopo final, executar a suíte oficial e o fluxo do navegador, atualizar progresso e obter o veredito canônico de `evaluator` em contexto separado. **Cumprir [P-SLICE].**

**21. PR de integração** - Abrir PR para `master` com dependências, commits, gates, relatório, riscos e revisões encerradas; qualquer correção retorna por commit novo revisado. **Cumprir [P-SLICE].**

## Fechamento da feature

Os 21 steps são organizados em cinco fases verticais e cada um é um boundary de commit menor ou igual a 500 linhas de código produtivo. A implementação só inicia após o closure F02/F03/F04 estar concluído; nenhum step antecipa F06–F08. Cada passo termina verde, revisado em contexto isolado e com evidência de runtime real quando toca BFF, HTTP, Prisma ou UI; o `evaluator` final permanece separado do implementador.
