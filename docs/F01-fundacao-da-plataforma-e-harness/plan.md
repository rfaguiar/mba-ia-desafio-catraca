# Plano de Implementação: Fundação da plataforma e harness

**Pré-requisitos:**

- Docker com Compose, Git e Node.js LTS disponíveis em Linux ou macOS.
- Prisma 8 estável publicado e fixado, PostgreSQL 16 e npm workspaces.
- Nenhuma chave externa de pagamento.
- Branch curta `feature/F01-fundacao-da-plataforma-e-harness` criada a partir de `master`.
- `docs/F01-fundacao-da-plataforma-e-harness/spec.md` e `contract.md` lidos integralmente.

## Protocolo obrigatório para cada step

**[P-SLICE]** Todo step é um commit boundary, mas F01 não exige TDD nem testes unitários ou de integração. Preservar DDD/Clean Architecture; executar lint, typecheck, arquitetura, build e o exercício real da fronteira quando aplicável; aplicar `code-simplifier`; confirmar no máximo 500 linhas de código produtivo adicionadas ou modificadas; atualizar `docs/prd_progress.json` e `implementation-progress.md` com gates, itens/critérios tocados, commit e desvios; criar commit Conventional Commit verde com hooks. Não há revisão `code-review` por commit. Após o último step, uma única revisão global independente verifica todos os critérios F01 do PRD e do contrato. Detalhes técnicos e paths estão na spec.

### Fase 1: Rastreabilidade e workspace

**1. Diário de implementação** - Criar `docs/F01-fundacao-da-plataforma-e-harness/implementation-progress.md` com tabela auditável de slice, commit/assunto, gates, itens/critérios, revisão e desvios; estabelecer o registro operacional futuro sem antecipar uma implementação. **Cumprir [P-SLICE].**

**2. Workspace raiz** - Criar o monorepo npm, workspaces e comandos públicos coerentes com a spec, preservando instalação reproduzível a partir do lockfile. **Cumprir [P-SLICE].**

**3. Qualidade compartilhada** - Disponibilizar lint, typecheck, build, configuração estrita e `.env.test`; testes unitários e de integração não são obrigatórios para F01. **Cumprir [P-SLICE].**

**4. Inspeções de arquitetura** - Integrar os gates de fronteiras, ciclos, exports e convenções da arquitetura local, com saída acionável e sem bypass. **Cumprir [P-SLICE].**

### Fase 2: Backend e persistência de fundação

**5. Estrutura Clean Architecture** - Criar a estrutura backend `domain/usecase/infra`, erros centrais, porta de saúde e regras de composição conforme a spec. **Cumprir [P-SLICE].**

**6. Servidor Fastify** - Expor o composition root, servidor, plugins mínimos, mapeamento HTTP central e health contract em um slice verde. **Cumprir [P-SLICE].**

**7. Prisma e migração inicial** - Conectar PostgreSQL 16 por configuração tipada e entregar o schema/migração fundacional sem vazar Prisma para as camadas internas. **Cumprir [P-SLICE].**

**8. Seed idempotente** - Carregar os dois organizadores e o participante com contas documentadas e idempotência verificável contra PostgreSQL real. **Cumprir [P-SLICE].**

**9. Jobs persistentes** - Entregar o modelo, claim e recuperação de jobs como capacidade de fundação para consumidores futuros, mantendo efeito atômico e observável. **Cumprir [P-SLICE].**

### Fase 3: Worker, gateway e BFF

**10. Porta de gateway simulado** - Implementar a fronteira e as cinco decisões por final de cartão, com tempos padrão exatos e configuração reduzida restrita a testes. **Cumprir [P-SLICE].**

**11. Worker no backend** - Iniciar, processar jobs persistentes, repetir de forma segura após falhas/reinício e encerrar de forma limpa dentro do processo. **Cumprir [P-SLICE].**

**12. Workspace web** - Estabelecer o App Router, página de prontidão, configurações e imagem que consumirão a fundação sem implementar capacidades de produto futuras. **Cumprir [P-SLICE].**

**13. BFF same-origin** - Encaminhar chamadas ao Fastify no servidor, repassando cookies e respostas sem expor URL interna ou exigir CORS. **Cumprir [P-SLICE].**

### Fase 4: Orquestração e harness operacional

**14. Docker Compose** - Orquestrar PostgreSQL, backend e web com rede, volume, health checks e dependências de prontidão reproduzíveis. **Cumprir [P-SLICE].**

**15. Comando de subida** - Entregar `npm run up` para clone limpo, detectando ferramentas/portas, aplicando migrações e seed e anunciando readiness somente após health. **Cumprir [P-SLICE].**

**16. Comando de derrubada** - Entregar `npm run down` com teardown dos recursos rotulados pelo projeto e confirmação de processos, containers e portas encerrados. **Cumprir [P-SLICE].**

**17. Comando de gates** - Entregar `npm run gates` agregando qualidade, builds, integridade documental, scan de segredos, E2E crítico e smoke de runtime, sem exigir testes unitários ou de integração para F01. **Cumprir [P-SLICE].**

**18. Preparação para features dependentes** - Disponibilizar os seams, fixtures e validadores para F02/F03/F04/F06 sem criar comportamento que pertença a essas features. **Cumprir [P-SLICE].**

### Fase 5: Governança, documentação e prova integrada

**19. Documentação operacional** - Completar README, AGENTS, mapa, credenciais locais, URLs, decisões e comandos com linguagem verificável. **Cumprir [P-SLICE].**

**20. Validadores de artefatos e avaliações** - Validar triples, manifests, relatórios imutáveis, estado, separação de contexto e ausência de referências órfãs conforme a spec. **Cumprir [P-SLICE].**

**21. Evidência de entrega e wave** - Integrar CI, convenção de branches/PRs, links permanentes e checagens não destrutivas de histórico para o protocolo final. **Cumprir [P-SLICE].**

**22. E2E de fundação** - Exercitar no browser a origem única, BFF/cookies e o ciclo `up/down/up`, além dos ciclos do harness com seed preservada. **Cumprir [P-SLICE].**

**23. Revisão global e integração em master** - Após todos os steps, executar uma única revisão independente de todos os critérios F01 no PRD e no contrato, produzir a evidência canônica e integrar a feature por PR em `master`; qualquer falha retorna como correção em novo commit e repete somente a revisão global. **Cumprir [P-SLICE].**

## Fechamento da feature

Todos os 23 steps concluídos devem estar em commits verdes e, depois deles, a revisão global Standards/Spec deve encerrar com zero critérios ausentes ou incorretos. A ordem das fases é serial, pois F01 é Foundation e nenhuma implementação interna ou externa deve assumir arquivos compartilhados antes do composition root, banco e harness estarem estáveis.
