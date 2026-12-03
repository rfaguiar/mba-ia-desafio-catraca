# Catraca

## 1. Resumo executivo

A Catraca é um MVP de venda e gestão de ingressos para eventos pequenos, como shows em bares, workshops e meetups. O produto reúne em um único fluxo a descoberta de eventos, a autenticação de participantes, a compra de ingressos, a operação por organizadores e uma API destinada a parceiros externos.

O valor central é impedir que capacidades isoladas produzam um produto inconsistente. A lotação, os pagamentos assíncronos, o check-in, o painel financeiro e o cancelamento precisam compartilhar o mesmo estado transacional e as mesmas regras de negócio. O PostgreSQL será a fonte única de verdade; operações de compra, alteração de status e cancelamento serão atômicas e os resultados do gateway serão aplicados apenas quando a transição ainda for válida.

O MVP será implementado em TypeScript sobre Node.js LTS, organizado como monorepo npm. A interface utilizará Next.js e React e o navegador acessará um BFF same-origin do Next.js, que encaminhará as operações para Fastify sem expor o backend como segunda origem. O Fastify usará Prisma, PostgreSQL e Zod; testes utilizarão Vitest e Playwright; todo o ambiente subirá com Docker Compose. Um worker persistido no processo do backend consumirá jobs no PostgreSQL, sem exigir Redis ou serviço de fila separado. O processo de entrega exige documentação por feature, contratos, avaliação independente, PRs, waves paralelas, seed reproduzível e um harness local completo.

## 2. Problema e oportunidade

### O problema

**Features corretas isoladamente podem falhar quando integradas**

- Um evento cancelado pode continuar admitindo participantes se check-in e cancelamento não compartilharem o mesmo estado.
- Um painel pode inflar receita ao somar ingressos estornados como confirmados.
- Respostas tardias do gateway podem reverter decisões de cancelamento.
- Compras simultâneas podem vender mais ingressos que a lotação disponível.

**Operações assíncronas tornam o estado do ingresso difícil de explicar**

- Uma compra precisa responder antes do gateway terminar, sem ocultar que a vaga já foi ocupada.
- O participante precisa enxergar o estado `pending` e depois `confirmed` ou `declined` após recarregar a página.
- O sistema precisa distinguir estado financeiro, status operacional e check-in já realizado.
- Falhas tardias não podem violar a irreversibilidade do cancelamento.

**Organizadores precisam operar com segurança e autonomia**

- Cada organizador só pode acessar e alterar seus próprios eventos.
- Edições de lotação precisam respeitar ingressos que já ocupam vagas.
- Mudanças de preço não podem alterar a receita histórica das compras anteriores.
- Acesso direto à URL de outro evento não pode revelar nome, números ou ingressos.

**O avaliador precisa reproduzir o produto sem depender do time**

- Uma cópia limpa do repositório deve subir com um único comando.
- Seed, credenciais e gateway simulado devem funcionar sem configuração externa.
- Gates precisam executar testes automatizados e passar na `master`.
- A rastreabilidade entre regras, features, contratos e relatórios precisa existir nos artefatos.

**A API de parceiros precisa ter um contrato previsível**

- O avaliador chama as rotas pela linha de comando.
- Campos, status HTTP e erros devem coincidir exatamente com o contrato.
- Compras da API precisam compartilhar com a vitrine lotação, painel, check-in e cancelamento.
- A autenticação inválida ou ausente deve falhar antes das demais validações da compra.

### A oportunidade

A Catraca pode resolver esses problemas com um domínio pequeno, uma fonte única de estado e invariantes explícitas. A mesma operação de reserva será usada pelos canais web e parceiro; a lotação será protegida por uma transação que bloqueia ou atualiza condicionalmente a contagem de vagas. O processamento do gateway ficará atrás de um adapter assíncrono, permitindo simular atrasos sem acoplar a interface ao serviço externo.

A diferenciação está na confiabilidade da integração entre features: cada dependência terá critérios cross-feature, cada regra terá rastreabilidade e cada onda de implementação será integrada e avaliada de forma independente. Isso reduz o risco do cenário em que cada agente declara sua parte pronta sem provar o sistema integrado.

## 3. Público-alvo

### Usuários principais

**Visitante**

- Não possui sessão e consulta a vitrine de eventos.
- Precisa descobrir somente eventos publicados e não cancelados.
- Precisa ver a indisponibilidade de ingressos sem conseguir comprar sem uma conta.

**Participante**

- Cria uma conta com nome, e-mail e senha e mantém uma sessão autenticada.
- Compra um ingresso por vez na vitrine e acompanha sua transição de status.
- Consulta seus ingressos com evento, status e código único.

**Organizador**

- Recebe uma conta preexistente criada pela seed e não se cadastra pelo produto.
- Cria, edita, publica, cancela, faz check-in e acompanha o painel dos próprios eventos.
- Precisa ser impedido de visualizar ou operar eventos pertencentes a outros organizadores.

**Parceiro**

- É um sistema externo autenticado por `X-Api-Key`.
- Lista eventos disponíveis, cria compras e consulta qualquer ingresso pelo ID.
- Necessita de respostas HTTP e códigos de erro exatamente previsíveis.

### Perfil comportamental

- Os usuários podem abrir páginas antigas ou recarregar a interface após mudanças assíncronas.
- Organizadores operam sem atualização em tempo real; recarregar a página para observar novos estados é suficiente.
- Parceiros podem emitir compras simultâneas e repetem chamadas durante testes de concorrência.
- O avaliador usa o modo padrão do gateway simulado e não configura credenciais externas.

## 4. Objetivos

### Objetivos do produto

1. **Vender ingressos sem exceder a lotação**, mesmo com 30 compras concorrentes para um evento com 5 vagas.
2. **Manter estados consistentes entre canais**, compartilhando compra, painel, check-in e cancelamento entre web e API.
3. **Proteger a operação dos organizadores**, impedindo acesso cruzado e transições inválidas.
4. **Reproduzir todo o ambiente localmente**, com um comando de subida, um de derrubada e um de gates.
5. **Garantir rastreabilidade da entrega**, conectando PRD, specs, contratos, avaliações, estado, waves e PRs.

### Métricas de sucesso

- Em duas rodadas distintas, 30 compras simultâneas para eventos novos com lotação 5 produzem exatamente 5 respostas `202` e 25 respostas `409`.
- Uma compra aprovada com final `0001` muda de `pending` para `confirmed` em até 5 segundos.
- Um cancelamento aplica `cancelled` a pendentes e `refunded` a confirmados em até 10 segundos.
- Respostas do gateway recebidas entre 30 e 40 segundos não alteram ingressos cancelados.
- Nenhum fluxo de acesso cruzado de organizador revela dados de eventos de outra conta.
- O produto sobe a partir de um clone limpo com um comando, sem senha ou chave de gateway real.
- Todos os gates automatizados terminam com código zero na `master`.
- Cada feature tem relatório imutável de avaliação independente, estado rastreável e evidência de aprovação no commit correspondente.
- Pelo menos uma wave possui duas ou mais features implementadas em paralelo, integradas à `master` por PRs verificáveis no GitHub.

## 5. Histórias de usuário

### F01. Fundação da plataforma e harness

- Como agente implementador, quero uma estrutura monorepo e padrões compartilhados para criar features sem duplicar configuração.
- Como avaliador, quero subir o produto completo com um comando para testar um clone limpo sem passos manuais.
- Como agente de avaliação, quero rodar um comando único de gates para obter um veredito reproduzível.
- Como avaliador, quero derrubar tudo que foi iniciado para confirmar que não restaram containers ou portas.
- Como agente, quero uma seed idempotente com credenciais documentadas para começar a trabalhar imediatamente.

### F02. Identidade, sessão e autorização

- Como participante, quero criar uma conta com nome, e-mail e senha para comprar e consultar ingressos.
- Como participante, quero entrar e sair com segurança para proteger minha conta.
- Como organizador, quero entrar com uma conta da seed para acessar meus eventos.
- Como organizador, quero receber ausência de acesso ao abrir diretamente a gestão de um evento alheio.
- Como visitante, quero navegar pela vitrine sem sessão.

### F03. Gestão e publicação de eventos

- Como organizador, quero criar um evento com data futura, local, lotação e preço para disponibilizá-lo depois.
- Como organizador, quero editar os dados do meu evento sem diminuir sua lotação abaixo das vagas ocupadas.
- Como organizador, quero publicar um rascunho para colocá-lo na vitrine e na API.
- Como visitante, quero ver somente eventos publicados e não cancelados.
- Como organizador, quero uma URL própria e estável para gerir cada evento.

### F04. Compra, vagas e processamento do gateway

- Como participante, quero comprar um ingresso por vez na vitrine e receber o ingresso imediatamente como `pending`.
- Como sistema, quero reservar uma vaga atomicamente antes de responder à compra para impedir overselling.
- Como sistema, quero processar a resposta simulada do gateway entre 2 e 5 ou entre 30 e 40 segundos conforme o cartão.
- Como participante, quero que a recusa do gateway libere minha vaga reservada.
- Como organizador, quero que a compra respeite o preço vigente no instante em que foi criada.

### F05. Experiência do participante

- Como participante, quero entrar na minha conta para visualizar meus ingressos.
- Como participante, quero ver o evento, o status e o código de cada ingresso comprado na vitrine.
- Como participante, quero notar quando não há vagas por meio da mensagem **Ingressos esgotados**.
- Como participante, quero recarregar a página para observar a resposta do gateway mais recente.

### F06. API de parceiros

- Como parceiro, quero autenticar cada rota por `X-Api-Key` para consumir somente recursos autorizados.
- Como parceiro, quero listar eventos publicados com vagas atuais e preço em centavos.
- Como parceiro, quero criar uma compra que responda `202` enquanto o pagamento está pendente.
- Como parceiro, quero consultar um ingresso por ID independentemente do canal de venda.
- Como parceiro, quero receber erros HTTP e corpos JSON estáveis para orientar minhas integrações.

### F07. Check-in e painel operacional

- Como organizador, quero realizar check-in por código na URL própria do evento.
- Como organizador, quero receber mensagens exatas para código inválido, evento cancelado, ingresso não confirmado e ingresso já utilizado.
- Como organizador, quero um painel com confirmados, pendentes, check-ins, vagas, receita e estornados.
- Como organizador, quero impedir que o mesmo ingresso seja usado duas vezes.

### F08. Cancelamento e estorno

- Como organizador, quero cancelar irreversivelmente um evento publicado.
- Como sistema, quero retirar o evento da vitrine e da API imediatamente após o cancelamento.
- Como sistema, quero marcar confirmados como estornados e pendentes como cancelados em até 10 segundos.
- Como sistema, quero ignorar respostas tardias do gateway para ingressos afetados pelo cancelamento.
- Como organizador, quero que evento cancelado deixe de ser editável, republicável ou vendável.

## 6. Funcionalidades

### F01. Fundação da plataforma e harness

**Provides:**

- Monorepo e contratos de build compartilhados para TypeScript, web e backend (used by F02, F03, F04, F05, F06, F07, F08).
- Schema, migrações, conexão transacional e seed idempotente do PostgreSQL (used by F02, F03, F04, F06, F07, F08).
- Composição de containers, comandos de subir e derrubar, health checks e gateway simulado (used by F02, F03, F04, F05, F06, F07, F08).
- Comandos de gates, E2E/runtime e estrutura dos artefatos (used by every delivery feature).

**Capabilities:**

- Scaffold de monorepo npm com `apps/web` e `apps/backend`.
- TypeScript, ESLint, typecheck, Vitest, Playwright e integração com Docker Compose.
- PostgreSQL 16, Prisma, migrações e seed com dois organizadores e um participante.
- Comandos únicos para subir, derrubar e rodar gates.
- Estrutura para PRD, specs, planos, contratos, relatórios imutáveis e estado do projeto.
- Arquitetura do backend em `domain/`, `usecase/` e `infra/`; o composition root fica na entrada da aplicação e dependências apontam para as camadas internas.
- O navegador consome o `apps/web` como origem única. O Next.js encaminha chamadas de aplicação ao Fastify por uma camada BFF; cookies `HttpOnly` são recebidos e repassados pelo servidor, sem exposição a JavaScript.
- Rotas de parceiros acessam o Fastify diretamente pelo endereço da API e usam `X-Api-Key`.
- Compra web e compra de parceiro chamam a mesma operação de reserva no domínio, sem duplicar a regra de lotação.
- A reserva cria ingresso e job de gateway na mesma transação e serializa a disputa pela lotação no PostgreSQL.
- O worker de gateway roda no processo do backend, lê jobs persistidos e retoma pendências após reinício; não há Redis, BullMQ ou serviço externo de fila.
- O gateway simulado fica atrás de uma porta da aplicação, também executado localmente no modo padrão e sem chave externa.
- Cancelamento altera o evento e os ingressos elegíveis em uma única transação PostgreSQL, sem estado intermediário utilizável.
- Executável em máquina Linux ou macOS com Docker, Git e Node.js LTS.
- O comando de subida constrói as imagens necessárias, aplica migrações, roda a seed e deixa web e API acessíveis.
- O comando de derrubada encerra processos e containers iniciados pelo projeto.
- A seed pode ser executada novamente sem duplicar contas.
- O backend expõe health check; o web só deve ser considerado pronto quando a API estiver saudável.
- O gateway padrão não exige chave externa e aplica os cinco comportamentos de cartão descritos em `DESAFIO.md`.
- Cada relatório registra data, commit, ferramenta, modelo, veredito por item e evidência; uma correção produz relatório novo.
- A avaliação ocorre em contexto separado da implementação e atualiza o arquivo de estado somente após produzir o relatório.
- Um fluxo final executa as integrações na `master`, a partir de clone limpo, para detectar regressões entre features.
- Cada PR registra uma feature isolada; a wave paralela tem branches ou worktrees simultâneos e links permanentes documentados.
- O protocolo de entrega da F01 não exige TDD nem testes unitários ou de integração. A validação ocorre por gates estáticos, build, arquitetura, smoke/runtime e E2E crítico.
- Para F01 não há revisão por commit: ao término, uma única revisão independente compara a implementação com todos os critérios da seção F01 e com o Coverage Manifest do contrato.

**Experience:**

- O `README` apresenta pré-requisitos, subir/derrubar/gates, endereços web/API, credenciais, mapa dos artefatos, decisões técnicas, regras de entrega e links dos PRs da wave paralela.
- O `AGENTS.md` na raiz aponta para os mesmos comandos e regras.
- O ambiente informa erro explícito quando Docker não está disponível ou um serviço não atinge o health check no prazo.
- O comando de gates executa lint, typecheck, arquitetura, build, E2E crítico e smoke/runtime para F01; testes unitários e de integração não são obrigatórios nessa feature.
- O mapa dos artefatos permite localizar PRD, triple de cada feature, relatórios, estado, `AGENTS.md` e PRs sem instrução adicional.

**Error Handling:**

- Falha de migração interrompe a subida e não expõe o serviço como pronto.
- Falha da seed não deixa o ambiente em estado parcialmente utilizável.
- Porta ocupada produz mensagem de diagnóstico e não inicia serviços silenciosamente.
- Falha de health check encerra a inicialização com saída não zero.

### F02. Identidade, sessão e autorização

**Consumes:**

- F01: schema do banco, seed, configuração da aplicação e camada HTTP.

**Provides:**

- Identidade e perfil de participante, organizador ou visitante (used by F03, F04, F05, F07, F08).
- Sessão autenticada e autorização baseada em papel e propriedade do evento (used by F03, F05, F07, F08).

**Capabilities:**

- Participantes criam contas com nome, e-mail válido e senha.
- O e-mail do participante é único.
- Senhas são armazenadas somente com hash adaptativo, nunca em texto puro.
- Organizador não se cadastra pelo produto; suas contas são fornecidas pela seed.
- Sessões são opacas, persistidas e transportadas em cookie `HttpOnly`.
- O navegador fala com o BFF same-origin; o BFF encaminha a sessão ao Fastify sem copiá-la para armazenamento acessível por JavaScript.
- Visitante não recebe dados protegidos e participante não recebe dados da área de organizador.
- Organização de acesso usa o par papel + proprietário do recurso.
- Requisições que alteram estado exigem uma sessão válida e validação de origem compatível com o transporte same-origin.

**Experience:**

- Cadastro inválido preserva os campos não sensíveis e apresenta erro claro.
- Login inválido usa resposta genérica, sem revelar se o e-mail existe.
- Logout invalida a sessão corrente.
- Área de organizador retorna conteúdo neutro ou `403/404` sem dados ao tentar URL alheia.
- O visitante pode abrir a vitrine, mas é direcionado ao login ao tentar comprar.

**Error Handling:**

- E-mail duplicado: rejeição `409` ou erro de formulário correspondente.
- Credenciais inválidas: rejeição sem diferenciação entre usuário inexistente e senha incorreta.
- Sessão inválida ou expirada: acesso protegido negado.
- Mudança de papel ou proprietário não é permitida por payload do cliente.

### F03. Gestão e publicação de eventos

**Consumes:**

- F01: persistência, migrações, composição e harness.
- F02: identidade do organizador, sessão e autorização de propriedade.

**Provides:**

- Evento com proprietário, estado, início, local, lotação e preço corrente (used by F04, F06, F07, F08).
- Eventos publicados e não cancelados para exibição e venda (used by F04, F05, F06).

**Capabilities:**

- Todo evento nasce como `draft`.
- Nome, data/hora futura, local, lotação inteira mínima de 1 e preço maior que zero são obrigatórios.
- O preço é representado internamente em centavos inteiros; o formulário aceita valor em reais e a API de parceiros expõe `priceCents`.
- A data precisa continuar no futuro ao criar e editar.
- Somente `published` e não cancelado é elegível para vitrine, API e novas compras.
- A lotação não pode ser reduzida abaixo de pendentes + confirmados.
- Alteração de preço passa a valer somente para compras futuras.
- Cada evento possui uma URL de gestão própria.

**Experience:**

- O organizador vê seus eventos e cria um novo a partir de formulário com erros por campo.
- Publicação ocorre por ação explícita no rascunho.
- Eventos não publicados não aparecem na vitrine.
- Edição rejeitada por vagas ocupadas informa o mínimo permitido.
- URL de gestão pertencente a outro organizador não exibe nome, números ou ingressos.

**Error Handling:**

- Início no passado: rejeição antes da persistência.
- Lotação menor que 1: rejeição.
- Preço igual ou menor que zero: rejeição.
- Redução abaixo das vagas ocupadas: conflito, sem alteração parcial.
- Evento inexistente, alheio ou não operável: resposta sem vazamento de dados.

### F04. Compra, vagas e processamento do gateway

**Consumes:**

- F01: persistência transacional, worker, gateway simulado e testes.
- F02: identidade estável do participante quando a compra se origina na vitrine.
- F03: evento publicável, lotação, vagas ocupadas e preço vigente.

**Provides:**

- Ingresso único, status, preço pago, código, `checkedIn` inicialmente falso e vínculo de canal/participante (used by F05, F06, F07, F08).
- Reserva e liberação atômica de vagas (used by F05, F06, F07, F08).
- Estado de jobs e transições do gateway (used by F07, F08).

**Capabilities:**

- Cada compra cria exatamente um ingresso.
- Toda compra nasce `pending`, armazena o preço vigente e ocupa uma vaga antes da resposta HTTP.
- Compras de participantes e de parceiros usam a mesma operação de reserva e domínio.
- Compra de participante recebe a identidade validada pelo F02 e fica vinculada à conta; compra de parceiro valida `buyerEmail`, mas não cria nem vincula uma conta de participante.
- Número de cartão deve ter exatamente 16 dígitos antes de criar o ingresso.
- Número completo do cartão não é persistido, devolvido pela API, escrito em logs ou incluído no ingresso.
- O final `0001` aprova em 2–5 segundos.
- O final `0002` recusa em 2–5 segundos.
- O final `0003` aprova em 30–40 segundos.
- O final `0004` recusa em 30–40 segundos.
- Qualquer outro final recusa em 2–5 segundos.
- O ciclo observável do ingresso usa os valores e rótulos: `pending`/pendente, `confirmed`/confirmado, `declined`/recusado, `cancelled`/cancelado e `refunded`/estornado.
- Aprovação muda somente `pending` para `confirmed`.
- Recusa muda somente `pending` para `declined` e libera a vaga.
- Reserva executa em uma transação PostgreSQL que bloqueia a linha do evento antes de contar pendentes + confirmados e inserir o ingresso; a transação nunca permite ocupados > lotação.
- O worker lê jobs persistidos, reivindica cada job de forma segura e processa jobs independentes em paralelo, sem esperar serialmente os atrasos de gateway.
- Os atrasos são configuráveis no teste e a transição é idempotente; o modo padrão permanece com os tempos do desafio.
- A atualização do gateway e de cancelamento usa transição condicional do estado `pending`; uma resposta já processada ou recebida após o estado terminal não produz segundo efeito.

**Experience:**

- A compra responde sem esperar a conclusão do gateway.
- Na vitrine, participante recebe o ingresso `pending` e acompanha a mudança em "Meus ingressos" após recarregar.
- Sem vaga, a vitrine apresenta **Ingressos esgotados**.
- A API usa `409` e `{"error":"sold_out"}` quando não há vaga.
- Nenhuma versão parcial da compra é exibida se a validação do cartão ou a reserva falhar.

**Error Handling:**

- Cartão com quantidade de dígitos inválida: rejeição antes de criar ingresso.
- Evento inexistente, rascunho ou cancelado: compra não disponível.
- Falta de vaga: conflito sem criar ingresso.
- Retentativa do job: não repetir efeito financeiro ou transição já aplicada.
- Erro inesperado do worker: mantém ingresso e job em estado recuperável, sem liberar vaga por engano.

### F05. Experiência do participante

**Consumes:**

- F02: conta, login e sessão do participante.
- F03: evento publicado para navegação e compra.
- F04: reserva, status, código e preço pago do ingresso.

**Capabilities:**

- Vitrine lista somente eventos publicados e não cancelados.
- A compra da vitrine cria um ingresso vinculado ao participante.
- "Meus ingressos" exibe evento, status e código de todos os ingressos do participante.
- O participante não visualiza ingressos de outras contas.
- O estado da tela pode ser atualizado por recarga; não há requisito de tempo real.
- Ingressos esgotados são indicados no local da ação de compra ou como resposta à tentativa.

**Experience:**

- O visitante chega à vitrine, escolhe evento e é orientado a entrar ou cadastrar-se.
- O participante inicia a compra com o número de cartão de teste.
- A compra pendente aparece imediatamente na área do participante.
- Ao recarregar, estados atualizados substituem o estado anterior.
- A interface de ingresso exibe o código em formato copiável.

**Error Handling:**

- Sessão inexistente durante compra direciona ao login sem criar ingresso.
- Evento indisponível apresenta mensagem coerente e não mantém ação de compra enganosa.
- Compra sem vaga apresenta **Ingressos esgotados**.
- Falha de rede comunica que a confirmação do status não foi obtida sem fabricar estado local.

### F06. API de parceiros

**Consumes:**

- F01: rotas Fastify, configuração da chave, validação e observabilidade.
- F03: catálogo de eventos publicáveis e vagas disponíveis.
- F04: compra comum, ingresso e transições assíncronas.

**Provides:**

- Catálogo externo de eventos publicados.
- Criação externa de ingressos pendentes.
- Consulta externa de ingressos por ID.

**Capabilities:**

- Toda rota exige `X-Api-Key`; chave ausente ou inválida responde `401` com `{"error":"unauthorized"}`.
- `GET /api/partner/events` responde `200` com `id`, `name`, `startsAt`, `priceCents` e `availableSeats`.
- `POST /api/partner/events/{eventId}/purchases` aceita somente o corpo JSON com `buyerEmail` e `cardNumber`.
- `POST /api/partner/events/{eventId}/purchases` valida corpo antes do evento, e evento antes da vaga.
- Corpo inválido responde `422` com `{"error":"invalid_request"}`.
- Evento inexistente, rascunho ou cancelado responde `404` com `{"error":"event_not_available"}`.
- Falta de vaga responde `409` com `{"error":"sold_out"}`.
- Compra aceita responde `202` com `ticketId`, `code` e status `pending`.
- `GET /api/partner/tickets/{ticketId}` responde `200` com `ticketId`, `code`, `eventId`, `status` e `checkedIn`.
- Ingresso inexistente responde `404` com `{"error":"ticket_not_found"}`.
- IDs são strings estáveis, documentados e opacos ao cliente.
- Compras de parceiro não criam nem autenticam contas de participante; seu `buyerEmail` é dado da compra, não identidade de sessão.

**Experience:**

- O parceiro autentica cada chamada pelo mesmo cabeçalho.
- Os corpos JSON contêm somente os campos do contrato.
- O catálogo reflete disponibilidade vigente calculada pelas mesmas regras da web.
- O status consultado acompanha o processamento sem exigir conhecimento do canal de venda.

**Error Handling:**

- Autenticação ocorre antes de corpo ou recurso.
- `Content-Type` incorreto, JSON inválido, e-mail malformado, campo faltante ou cartão sem 16 dígitos produzem `invalid_request`.
- Eventos e ingressos inexistentes usam mensagens distintas definidas pelo contrato.
- Erro interno não é retornado com detalhes de banco ou stack trace.

### F07. Check-in e painel operacional

**Consumes:**

- F02: sessão e autorização do organizador.
- F03: evento e estado publicado/cancelado.
- F04: ingresso, status, código, preço pago, check-in e vagas atuais.

**Provides:**

- Indicador `checkedIn` do ingresso.
- Painel agregado de operação e receita.
- Evidência de consistência entre ingresso, vagas, check-in e cancelamento.

**Capabilities:**

- Check-in é executado apenas na página de gestão de um evento próprio.
- Cada ingresso pode passar pelo check-in uma única vez.
- A ordem exata de avaliação é:
  1. Código inexistente ou de outro evento;
  2. Evento cancelado;
  3. Ingresso não confirmado;
  4. Ingresso já utilizado;
  5. Entrada liberada.
- O painel conta confirmados inclusive após check-in.
- Pendentes são contados separadamente.
- Check-ins contam confirmados com `checkedIn` verdadeiro.
- Vagas disponíveis seguem a mesma definição da compra.
- Receita soma `pricePaid` de ingressos `confirmed`.
- Estornados não entram em receita nem confirmados.

**Experience:**

- O organizador informa o código no evento e recebe uma única mensagem correspondente à prioridade acima.
- Em evento cancelado, a interface pode substituir o formulário pela mensagem **Evento cancelado**.
- O painel permite conferir os números por estado sem combinar categorias incompatíveis.
- O check-in bem-sucedido atualiza atomicamente o ingresso e o painel.

**Error Handling:**

- Código de outro evento: **Ingresso inválido para este evento**.
- Evento cancelado: **Evento cancelado**.
- Status diferente de `confirmed`: **Ingresso não confirmado**.
- `checkedIn` já verdadeiro: **Ingresso já utilizado**.
- Nenhum caso anterior: **Entrada liberada**.

### F08. Cancelamento e estorno

**Consumes:**

- F02: identidade e autorização do organizador.
- F03: estado irreversível e propriedade do evento.
- F04: ingressos pendentes/confirmados, jobs do gateway e reservas.

**Provides:**

- Estado terminal do evento cancelado.
- Estados terminais `cancelled` e `refunded` dos ingressos.
- Regras que invalidam edição, publicação, compra e check-in após cancelamento.

**Capabilities:**

- Apenas evento `published` do próprio organizador pode ser cancelado.
- Cancelamento é irreversível.
- A marcação do evento como cancelado, o bloqueio de novas reservas e as transições dos ingressos elegíveis acontecem na mesma transação PostgreSQL.
- Na confirmação do cancelamento, ingressos `confirmed` ficam `refunded` e ingressos `pending` ficam `cancelled`, dentro do limite de 10 segundos.
- Ingressos `declined` ou já finalizados permanecem inalterados, salvo regra explicitamente definida.
- Evento cancelado sai da vitrine e da API.
- Compra após cancelamento responde como evento indisponível.
- Evento cancelado não pode ser editado ou republicado.
- Job tardio do gateway só transiciona `pending`; por isso, não altera `cancelled` ou `refunded`.

**Experience:**

- O cancelamento exige uma ação explícita na gestão e informa que é irreversível.
- Após a confirmação, a interface recarrega em estado cancelado.
- A página de gestão deixa de expor campos de edição.
- O check-in é substituído ou responde **Evento cancelado**.
- O painel cancelado mostra receita zero e quantidade de estornados coerente.

**Error Handling:**

- Cancelar evento rascunho: ação rejeitada.
- Cancelar evento de outro organizador: acesso negado sem vazar dados.
- Tentativa repetida: mantém o estado cancelado sem produzir efeitos duplicados.
- Falha antes do commit: nenhuma alteração do evento ou dos ingressos é visível e a ação pode ser tentada novamente.

## 7. Fora de escopo

### Produto

- Cadastro de organizador pelo produto.
- Mais de um ingresso por compra.
- Mapa de assentos ou reservas de lugares específicos.
- Cancelamento, devolução ou transferência iniciados pelo participante.
- Atualização em tempo real por WebSocket ou server-sent events.
- Fuso horário complexo; o fluxo usa datas com pelo menos um dia de antecedência.

## 8. Grafo de dependências

### Parte 1: Tabela de dependências

| # | Feature | Prioridade | Dependências |
|---|---|---:|---|
| F01 | Fundação da plataforma e harness | 1 | Nenhuma |
| F02 | Identidade, sessão e autorização | 1 | F01 |
| F03 | Gestão e publicação de eventos | 1 | F01, F02 |
| F04 | Compra, vagas e processamento do gateway | 1 | F01, F02, F03 |
| F05 | Experiência do participante | 2 | F02, F03, F04 |
| F06 | API de parceiros | 1 | F01, F03, F04 |
| F07 | Check-in e painel operacional | 1 | F02, F03, F04 |
| F08 | Cancelamento e estorno | 1 | F02, F03, F04 |

### Parte 2: Features de fundação

Estas features estabelecem infraestrutura compartilhada. Em um projeto novo, devem ser implementadas sequencialmente ou antes de qualquer feature que delas dependa:

- **F01 Fundação da plataforma e harness** — cria o monorepo, banco, migrações, containers, seed, arquitetura, gateway simulado, comandos de gates e convenções comuns.

### Parte 3: Waves de execução

Features dentro da mesma wave podem ser construídas em paralelo. Uma wave começa somente após todas as features das waves anteriores estarem concluídas.

**Observação:** features de fundação não podem ser executadas em paralelo com outra feature de fundação, mesmo que apareçam na mesma wave.

- **Wave 1:** F01
- **Wave 2:** F02
- **Wave 3:** F03
- **Wave 4:** F04
- **Wave 5:** F06, F07, F08, F05

### Parte 4: Níveis de prioridade

- **1** = Essencial — o produto não funciona sem a feature.
- **2** = Importante — agrega valor significativo.
- **3** = Desejável — melhoria incremental.

### Parte 5: Visualização Mermaid

```mermaid
graph TD
  F01[Fundação] --> F02[Identidade]
  F01 --> F03[Eventos]
  F02 --> F03
  F01 --> F04[Compra]
  F02 --> F04
  F03 --> F04
  F02 --> F05[Participante]
  F03 --> F05
  F04 --> F05
  F01 --> F06[API]
  F03 --> F06
  F04 --> F06
  F02 --> F07[Operação]
  F03 --> F07
  F04 --> F07
  F02 --> F08[Cancelamento]
  F03 --> F08
  F04 --> F08
```

## 9. Critérios de aceite

### F01. Fundação da plataforma e harness

- [ ] Um clone limpo sobe web, backend e PostgreSQL com um único comando documentado, sem outro passo manual.
- [ ] A subida aplica migrações, executa a seed idempotente e carrega dois organizadores e um participante.
- [ ] Subir, derrubar e subir novamente termina sem erro, sem perder as credenciais da seed.
- [ ] O comando de derrubada encerra todos os processos e containers iniciados e nenhuma porta exposta responde.
- [ ] O comando de gates executa as verificações exigidas para F01 e termina com sucesso na `master`, sem exigir testes unitários ou de integração.
- [ ] O modo padrão vende com gateway simulado e nenhuma chave real de pagamento.
- [ ] O browser usa apenas a origem web; o BFF encaminha ao Fastify sem expor cookies de sessão ao JavaScript ou exigir CORS entre origens do produto.
- [ ] Backend segue as fronteiras `domain`, `usecase` e `infra`, com composição na entrada da aplicação e sem dependência das camadas internas para frameworks ou banco.
- [ ] `AGENTS.md` contém comandos, regras e mapa de artefatos; qualquer arquivo específico da ferramenta aponta para ele.
- [ ] O `README` contém comandos, endereços, credenciais das três contas da seed, chave de parceiro, mapa, decisões, regras de entrega e links dos PRs da wave paralela.
- [ ] O produto final está em um único repositório público no GitHub, com a entrega na `master` e os PRs da wave paralela visíveis após o merge.
- [ ] Docker Compose, GitHub e Node.js LTS são suficientes além do sistema Linux ou macOS.
- [ ] Cada feature possui `spec.md`, `plan.md` e `contract.md`, e todo critério próprio ou cross-feature atribuído tem item correspondente no contrato.
- [ ] Cada feature possui avaliação feita em contexto separado do implementador; o relatório registra data, commit, ferramenta, modelo, item a item e evidência.
- [ ] Um relatório de avaliação é imutável: aparece em um único commit e cada nova avaliação gera outro arquivo.
- [ ] O relatório mais recente de cada feature aprova todos os itens do seu contrato.
- [ ] O arquivo de estado lista as oito features, seu status e o caminho existente do relatório mais recente.
- [ ] Pelo menos uma wave com duas ou mais features tem PRs distintos e mergeados; o primeiro commit de cada PR é anterior ao último commit dos outros PRs.
- [ ] Após o último merge, o fluxo integrado de avaliação passa na `master` a partir de clone limpo.

### F02. Identidade, sessão e autorização

- [ ] Participante cria conta com nome, e-mail válido e senha e passa a ter uma sessão válida.
- [ ] Logout invalida a sessão corrente.
- [ ] Senhas são armazenadas por hash e não aparecem em banco, logs, API ou HTML.
- [ ] Cookie de sessão é `HttpOnly` e o BFF encaminha a sessão sem disponibilizá-la ao código JavaScript do browser.
- [ ] Conta de organizador vem da seed, enquanto visitante e participante não acessam a área de organizador.
- [ ] Organizadores acessam somente eventos próprios na listagem e por URL direta (**R13**).
- [ ] Nenhum dado de evento alheio, exceto o ID presente na própria URL, é exibido após acesso não autorizado (**R13**).

### F03. Gestão e publicação de eventos

- [ ] Evento criado contém nome, início futuro, local, lotação inteira mínima 1 e preço maior que zero (**R01**).
- [ ] Criação ou edição com início no passado é rejeitada (**R01**).
- [ ] Evento nasce `draft`; somente evento `published` e não cancelado aparece na vitrine, na API e aceita compras (**R02**).
- [ ] Reduzir a lotação abaixo das vagas ocupadas é rejeitado; aumentar é aceito (**R03**).
- [ ] Mudança de preço afeta somente novas compras (**R03**).
- [ ] Cada evento possui URL própria de gestão (**R04**).

### F04. Compra, vagas e processamento do gateway

- [ ] Cada compra cria um ingresso e nasce `pending`, ocupa vaga imediatamente e responde sem esperar o gateway (**R05, R06**).
- [ ] Evento sem vagas retorna `409` e `sold_out` na API, e **Ingressos esgotados** na vitrine (**R07**).
- [ ] Para evento de lotação 5, 30 compras concorrentes resultam exatamente em 5 respostas `202` e 25 respostas `409`, em duas rodadas com eventos novos (**R07**).
- [ ] A compra nunca faz as vagas ocupadas ultrapassarem a lotação (**R07**).
- [ ] `0001` confirma em 2–5 segundos e `0002` recusa em 2–5 segundos (**R08**).
- [ ] `0003` confirma em 30–40 segundos e `0004` recusa em 30–40 segundos (**R08**).
- [ ] Qualquer outro final recusa em 2–5 segundos (**R08**).
- [ ] Cartão sem 16 dígitos é rejeitado antes da criação do ingresso.
- [ ] O número completo do cartão não aparece em banco, ingressos, respostas, relatórios ou logs.
- [ ] Aprovação e recusa do gateway são idempotentes e a recusa libera a vaga.
- [ ] Cada ingresso recebe código único e registra o preço pago no momento da compra (**R09, R03**).

### F05. Experiência do participante

- [ ] A compra na vitrine cria ingresso `pending` vinculado ao participante (**R06**).
- [ ] Em "Meus ingressos" aparecem evento, status e código de todos os ingressos do participante (**R09**).
- [ ] Participante e visitante não visualizam ingressos de outra conta (**R13**).
- [ ] Recarregar após 5 segundos mostra `confirmed` para cartão `0001` (**R08, R09**).
- [ ] Sem vaga, a interface mostra **Ingressos esgotados** (**R07**).

### F06. API de parceiros

- [ ] `GET /api/partner/events` retorna somente publicados e não cancelados, com `availableSeats` correto (**R02, R05**).
- [ ] `POST /api/partner/events/{eventId}/purchases` retorna `202`, `ticketId`, `code` e `pending` quando aceita (**R06**).
- [ ] A compra de parceiro exige `buyerEmail` e `cardNumber`, não cria conta de participante e não vincula o ingresso a uma sessão.
- [ ] Corpo inválido produz `422` e `invalid_request` antes das verificações de evento e vaga.
- [ ] Evento inexistente, rascunho ou cancelado produz `404` e `event_not_available`.
- [ ] Falta de vaga produz `409` e `sold_out` (**R07**).
- [ ] `GET /api/partner/tickets/{ticketId}` retorna o ingresso de qualquer canal com `ticketId`, `code`, `eventId`, `status` e `checkedIn`.
- [ ] Ingresso inexistente produz `404` e `ticket_not_found`.
- [ ] Nas três rotas, chave ausente ou inválida produz `401` e `unauthorized`.

### F07. Check-in e painel operacional

- [ ] Um código de outro evento ou inexistente mostra **Ingresso inválido para este evento** (**R10**).
- [ ] Evento cancelado mostra **Evento cancelado** ou substitui o campo pelo aviso (**R10**).
- [ ] Ingresso diferente de `confirmed` mostra **Ingresso não confirmado** (**R10**).
- [ ] Segundo uso do mesmo ingresso mostra **Ingresso já utilizado** (**R10**).
- [ ] Primeiro uso válido de ingresso confirmado mostra **Entrada liberada** (**R10**).
- [ ] O check-in é registrado uma única vez, mesmo sob tentativas simultâneas do mesmo código.
- [ ] Confirmados incluem os que fizeram check-in; pendentes, check-ins e vagas seguem R05 e R12 (**R05, R12**).
- [ ] Receita soma somente o preço pago de ingressos confirmados, preservando o valor de cada compra (**R03, R12**).
- [ ] Todos os contadores do painel coincidem com o estado persistido após o fluxo do avaliador (**R12**).

### F08. Cancelamento e estorno

- [ ] Somente organizador proprietário cancela evento publicado (**R11, R13**).
- [ ] Evento cancelado sai da vitrine e da listagem de parceiros e novas compras retornam `event_not_available` (**R11**).
- [ ] Evento cancelado não pode ser editado, publicado novamente ou vendido (**R11**).
- [ ] Confirmados viram `refunded` e pendentes viram `cancelled` em até 10 segundos (**R11**).
- [ ] Resposta do gateway que chega depois do cancelamento não altera ingressos `refunded` ou `cancelled` (**R11**).
- [ ] O evento e os ingressos elegíveis mudam atomicamente; uma falha antes do commit não deixa cancelamento parcial visível.
- [ ] Evento cancelado tem zero vagas disponíveis e receita zero (**R05, R12**).
- [ ] Check-in de ingresso de evento cancelado respeita a prioridade e exibe **Evento cancelado** (**R10**).

### Integração entre features

- [ ] O ambiente, o schema e a seed de F01 permitem o cadastro, login e logout de participante de F02 sem configuração adicional.
- [ ] Migrações e composition root de F01 suportam a persistência e as rotas de eventos de F03.
- [ ] Persistência transacional, worker e gateway de F01 executam a reserva e as transições de F04.
- [ ] Rotas Fastify, configuração segura e health check de F01 são usados pelas três rotas de parceiros de F06.
- [ ] A sessão e a propriedade entregues por F02 são aplicadas por F03 antes de listar, exibir, alterar ou publicar eventos.
- [ ] A identidade de participante fornecida por F02 chega à operação de reserva de F04 e vincula somente compras da vitrine à conta.
- [ ] A sessão de F02 protege compra, listagem de ingressos e posse dos dados exibidos por F05.
- [ ] A sessão e o papel de organizador de F02 protegem o check-in e o painel de F07.
- [ ] A sessão e a propriedade de F02 são verificadas antes do cancelamento de F08.
- [ ] A publicação, a lotação e o preço corrente de F03 chegam à operação de reserva de F04 sem divergência.
- [ ] Somente eventos publicados e não cancelados de F03 são compráveis e navegáveis em F05.
- [ ] O catálogo de F06 retorna o estado publicável e as vagas calculadas por F03.
- [ ] F07 executa check-in somente para o evento de F03 indicado na URL própria de gestão.
- [ ] O estado de evento entregue por F03 é alterado terminalmente por F08 e rejeita publicação, edição e venda posteriores.
- [ ] Ingresso, status, código e vínculo de participante de F04 aparecem em F05 somente para o participante proprietário.
- [ ] F06 chama a mesma operação de reserva e consulta os mesmos estados de ingresso de F04 usados pela vitrine.
- [ ] Código, status, `checkedIn`, vagas e preço pago de F04 alimentam o check-in e o painel de F07.
- [ ] Pendentes e confirmados, jobs e vagas de F04 são transicionados por F08 sem efeitos duplicados.
- [ ] Um ingresso criado pela API de F06 aparece no check-in e no painel de F07 e participa do cancelamento de F08.
- [ ] O cancelamento de F08 impede novas reservas em F04, retira o evento de F03/F05/F06 e altera os contadores de F07.
- [ ] Uma resposta tardia de F04 não altera ingressos terminais `cancelled` ou `refunded` produzidos por F08.
- [ ] Para compras em preços diferentes, F04 preserva o preço histórico que F07 soma no painel.

