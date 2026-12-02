# Especificação Técnica: Experiência do participante

## 1. Visão Geral Técnica

### O que

F05 entrega a experiência web completa do participante sobre a vitrine e os ingressos adquiridos. O visitante consulta somente eventos publicados e não cancelados, é orientado a autenticar-se para comprar, e o participante compra pela operação comum de F04 por meio do BFF same-origin. A compra aceita reaproveita exatamente o ingresso `pending` retornado por F04; F05 não cria um segundo ingresso nem um estado paralelo.

“Meus ingressos” consulta no PostgreSQL, por identidade de participante resolvida na sessão de F02, todos os ingressos web vinculados à conta. A projeção apresenta evento, status legível, preço pago e código copiável, sem expor ingressos de terceiros, `participantId`, e-mail de comprador, payload do gateway ou dados internos de jobs.

### Por quê

A experiência deve reunir os contratos já definidos por F02, F03 e F04 sem replicar autenticação, regras de publicação, reserva ou processamento assíncrono. A cada carregamento, a interface lê a fonte única de verdade e substitui o estado anterior, permitindo observar a transição `pending` → `confirmed`/`declined` sem WebSocket ou polling.

O boundary precisa preservar dois contratos distintos: a vitrine pública recebe somente projeções publicáveis de F03; os ingressos recebem somente projeções autorizadas pela sessão de F02 e pelo vínculo persistido por F04. Esses limites evitam vazamento cruzado, ação de compra enganosa e fabricação de confirmação no cliente diante de falhas de rede.

### Escopo

**Incluído:**

- Vitrine pública em `/` com somente eventos publicados e não cancelados.
- Fluxo de visitante: escolha de evento, chamada para entrar ou cadastrar-se e destino local preservado.
- Compra de uma unidade pela operação web de F04, com sessão confiável, prevenção de duplo envio e resposta imediata `pending`.
- Indicação **Ingressos esgotados** antes da ação quando a disponibilidade já é conhecida e após resposta `sold_out`.
- Área autenticada `/my-tickets` com todos os ingressos web do participante, ordenados do mais recente ao mais antigo.
- Projeção autorizada de evento, status, preço pago, data e código de ingresso.
- Código exibido como texto selecionável e botão de cópia acessível, sem armazenamento em clipboard invisível.
- Recarga server-side e/ou nova consulta após reload para substituir o estado anterior pelo status persistido mais recente.
- Erros coerentes para sessão ausente, evento indisponível, sem vagas e falha de rede.
- Testes unitários de apresentação, integração Fastify/BFF/Prisma e E2E Playwright dos fluxos críticos.

**Fora do escopo:**

- Cadastro, login, logout, cookie, principal ou autorização base de F02.
- Criação, edição, publicação, cancelamento ou preço corrente de F03.
- Reserva, concorrência, worker, gateway, criação de ingresso ou alteração de status de F04.
- Compra por parceiro e qualquer rota de F06.
- Check-in, painel, cancelamento, transferência, estorno iniciado pelo participante e múltiplos ingressos por compra.
- Polling, WebSocket, SSE, notificações push ou outra atualização em tempo real.
- Nova tabela de domínio, tabela de carrinho ou estado persistente exclusivo da interface.

### Complexidade e rastreabilidade

F05 é **complexa/média**: não acrescenta um agregado principal, mas integra React/Next.js, BFF, Fastify, sessão, catálogo e compra em várias fronteiras e exige proteção de dados, estados assíncronos observáveis e E2E real. Todas as sete seções são aplicáveis; o projeto planejado continua greenfield e a execução depende de F02, F03 e F04.

`Consumes` define os boundaries obrigatórios; `Capabilities`, `Experience` e `Error Handling` definem catálogo, compra, listagem, reload, cópia e falhas. A Wave 5 está autorizada para planejamento completo apesar de F02–F04 ainda não estarem implementadas. Seus triples são consumidos como contratos planejados e devem estar concluídos, verdes e mergeados antes da implementação de F05.

## 2. Impacto de Arquitetura

### Diagrama de contexto

```mermaid
flowchart LR
    V["Visitante ou participante"] --> W["apps/web - Next.js"]
    W --> BFF["BFF same-origin"]
    BFF --> API["apps/backend - Fastify"]
    API --> AUTH["Sessão e papel de F02"]
    API --> EVENTS["Catálogo publicável de F03"]
    API --> PURCHASE["Reserva comum de F04"]
    API --> QUERY["Query de ingressos do participante"]
    QUERY --> PG[("PostgreSQL 16")]
    AUTH --> PG
    EVENTS --> PG
    PURCHASE --> PG
    PURCHASE --> JOB["Job e worker de F04"]
    W --> UI["Vitrine e Meus ingressos"]
```

### Fronteiras e fluxo

O browser chama exclusivamente a origem Next.js. A Route Handler de BFF encaminha no servidor os headers estritamente permitidos, preserva `Cookie`/`Set-Cookie` e nunca expõe a URL Fastify, token de sessão, `participantId` ou payload do gateway. Server Components obtêm a sessão e o snapshot inicial de ingressos; Client Components ficam restritos aos controles de formulário, cópia e mensagens de ação.

A rota de listagem de participante lê o principal da sessão F02 e consulta tickets pelo vínculo `participant_id`; qualquer identificação enviada pelo cliente é ignorada ou recusada. A query faz join com `events`, seleciona apenas colunas públicas necessárias e não materializa entidade de ticket para a resposta. O catálogo continua sendo propriedade de F03, e a compra continua sendo propriedade de F04.

Na compra, a UI depende da resposta `202` de F04 para exibir o estado `pending` e seu código. O cliente não altera status por timer nem cria confirmação otimista. Ao recarregar, o Server Component consulta novamente a projeção e recebe o estado atual persistido pelo worker.

### Componentes afetados

| Área | Componente | Impacto |
|---|---|---|
| Backend | Query e DTO de ingressos próprios | Projeta ingressos do participante sem entidade ou PII |
| HTTP | Fastify e schemas | Protege a listagem pelo principal da sessão |
| BFF | Route Handler do Next.js | Mantém origem única e repasse opaco de cookie/status/corpo |
| Vitrine | Catálogo e formulário de compra | Publicabilidade, sold out, visitante e compra pendente |
| Participante | Área “Meus ingressos” | Evento, status, preço, código copiável e reload |
| Tratamento de erro | Adapter HTTP e componentes | `401`, `404`, `409`, rede e estado local não fabricado |
| Testes | Vitest, integração e Playwright | TDD nos seams, BFF real e jornada browser/DB |
| Governança | Progresso, revisão e avaliação | Slices pequenos, commits verdes, revisão isolada e PR |

## 3. Decisões Técnicas e Assumptions

| Decisão | Abordagem escolhida | Alternativa considerada | Trade-off aceito |
|---|---|---|---|
| Identidade de listagem | Derivada somente da sessão F02 | Aceitar `participantId` em query/body | Requer sessão em todos os paths, mas impede acesso horizontal por construção |
| Leitura de ingressos | CQRS leve: `TicketQueries.listByParticipant()` | Carregar entidades/repositório de escrita | DTO de join evita serialização de entidade e reduz dados |
| Dados exibidos | `ticketId`, evento, `status`, `code`, `priceCents`, `createdAt` | DTO genérico de F06/F07 | Contrato estreito da experiência, sem checked-in ou contato por parceiro |
| Canais | Somente `channel=web` e `participant_id` coincidente | Mostrar qualquer ticket por e-mail | F05 não associa ingresso parceiro a conta por e-mail |
| URL | `/my-tickets` | Modal ou estado exclusivo em `/` | Área estável e recarregável sem depender de estado cliente |
| Atualização | Reconsulta após navegação/reload | Polling ou WebSocket | Estado recente somente quando o usuário recarrega, exatamente como o PRD |
| Estado pós-compra | Usar resposta `202` de F04; não otimizar transição | Marcar `confirmed` localmente | A tela pode mostrar somente a verdade já devolvida pelo servidor |
| Cópia do código | `Clipboard API` iniciada por gesto, fallback de seleção/texto | Copiar silenciosamente no client | Navegador ou permissão pode falhar sem perder o código visível |
| Vitrine | Server Component consome catálogo, Client Component só nos controles | Toda a página cliente | Menor bundle e snapshot renderizado pelo servidor |
| Falha de rede | Mensagem de ação não confirmada e reconsulta antes de nova tentativa | Repetir automaticamente ou criar estado | Evita duplicidade sem fabricar resultado; usuário decide após verificar |
| Gates | Omitir `## Quality gates` no contrato | Inventar comandos inexistentes | F01 não está implementado; o plano exige descobrir os comandos oficiais antes de cada commit |

### Assumptions

1. Esta é uma execução de planejamento da Wave 5. O usuário aprovou o planejamento completo; F02, F03 e F04 ainda não estão implementadas, mas seus triples são dependências planejadas obrigatórias.
2. F02 fornece `ResolveSessionUseCase`, middleware de sessão, `catraca_session`, papel participante, páginas de login/cadastro e o BFF server-side.
3. F03 fornece `GET /api/events` com somente eventos `published`, `availableSeats` e `priceCents`, além do card público e URLs previstas no triple.
4. F04 fornece `POST /api/events/:eventId/purchases`, `ReserveTicketUseCase`, tabela `tickets`, worker e os estados `pending`, `confirmed`, `declined`, `cancelled` e `refunded`.
5. Estado persistente será materializado por `apps/backend/prisma/seed.ts` e factories em `apps/backend/tests/factories/`; configuração em `.env.test`; mocks opcionais de unidade em `tests/mocks/`; fixtures estáticas em `tests/fixtures/f05/` caso uma entrada literal se torne necessária.
6. Rótulos públicos são derivados em um único adapter de apresentação: `pending` → **Pendente**, `confirmed` → **Confirmado**, `declined` → **Recusado**, `cancelled` → **Cancelado**, `refunded` → **Estornado**. O valor persistido nunca é reescrito.
7. A listagem F05 não usa e-mail como chave de pertencimento. Somente `participant_id` do ticket web pode vincular o principal autenticado.
8. F05 não altera schemas ou índices. O índice `(participant_id, created_at DESC) WHERE participant_id IS NOT NULL`, planejado por F04, sustenta a consulta; qualquer déficit de schema bloqueia a feature e é corrigido na dependência, não duplicado aqui.
9. A área apresenta o texto **Ingressos esgotados** e desabilita a ação. Uma corrida entre snapshot e compra ainda pode terminar em `409 {"error":"sold_out"}` e deve convergir para a mesma mensagem.
10. “Copiável” significa código em texto selecionável, acessível por teclado e passível de cópia via botão; uma falha da Clipboard API não apaga nem transforma o código.
11. F05 não publica um Service externo porque seu caso de uso de leitura é consumido apenas pelos próprios handlers. O contrato usa superfícies HTTP API, UI e E2E, que são reais boundaries da feature.
12. Sem scripts de produto implementados, a ausência de `## Quality gates` é deliberada. O plano exige executar os gates oficiais de F01/F02/F03/F04 assim que implementados, além dos gates do próprio slice.
13. Rastreabilidade: `Consumes` mapeia fronteiras; `Capabilities` e `Experience` mapeiam API/UI; `Error Handling` mapeia erros e estados. Os critérios próprios e as integrações F02/F03/F04 cuja observação pertence a F05 entram somente no `Coverage Manifest`.

## 4. Visão de Componentes

### Backend, query e DTOs

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/backend/src/domain/ticket/ticket.queries.ts` | Modificado | Leitura própria | Acrescentar `listByParticipant(participantId)` ao contrato de F04 sem operação de escrita |
| `apps/backend/src/usecase/ticket/list-participant-tickets.usecase.ts` | Novo | Listagem autenticada | Receber ator confiável e projetar somente tickets web do participante |
| `apps/backend/src/usecase/ticket/list-participant-tickets.dto.ts` | Novo | Contrato de saída | Campos sanitizados, evento incorporado e status persistido |
| `apps/backend/src/infra/queries/ticket/ticket.prisma-queries.ts` | Modificado | Query Prisma | Join com evento, filtro por `participant_id` e `channel=web`, ordem decrescente |
| `apps/backend/src/infra/http/ticket/list-participant-tickets.handler.ts` | Novo | HTTP de listagem | Aplicar sessão/papel, validar shape vazio e mapear DTO |
| `apps/backend/src/infra/http/ticket/ticket.routes.ts` | Modificado | Registro | Expor `GET /api/me/tickets` reutilizando rotas de F04 |
| `apps/backend/src/infra/http/error-handler.ts` | Modificado | Erros | Preservar `401`, papel inválido e erro sanitizado |
| `apps/backend/src/main.ts` | Modificado | Composição | Injetar query e caso de uso já existentes/adicionados |

### Next.js, BFF e vitrine

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/web/app/api/[...path]/route.ts` | Modificado | BFF | Repassar GET de tickets e compra com cookie, status e corpo |
| `apps/web/lib/ticket-api.ts` | Modificado | Cliente server-side | Tipar listagem própria e compra sem URL interna |
| `apps/web/lib/event-api.ts` | Modificado | Catálogo | Reutilizar projeção pública e disponibilidade de F03 |
| `apps/web/app/page.tsx` | Modificado | Vitrine pública | Renderizar catálogo e escolher CTA visitante/participante |
| `apps/web/components/event-card.tsx` | Modificado | Card | Nome, data, local, preço, vagas, CTA e sold out |
| `apps/web/components/purchase-ticket-form.tsx` | Modificado | Compra | Duplo submit, erros, limpeza de cartão e confirmação `pending` |
| `apps/web/lib/ticket-presenter.ts` | Novo | Apresentação | Rotular status sem alterar o código canônico |
| `apps/web/app/my-tickets/page.tsx` | Novo | Área do participante | Resolver sessão, carregar snapshot e renderizar todos os ingressos |
| `apps/web/app/my-tickets/loading.tsx` | Novo | Carregamento | Mostrar estado acessível sem fabricar ingressos |
| `apps/web/app/my-tickets/my-ticket-list.tsx` | Novo | Lista cliente/servidor | Renderizar cards e estado vazio de forma estável |
| `apps/web/components/copy-ticket-code.tsx` | Novo | Cópia | Texto selecionável, botão acessível e feedback não destrutivo |
| `apps/web/app/my-tickets/error.tsx` | Novo | Falha de carregamento | Comunicar ausência de confirmação com ação de recarga |

### Seed, configuração e testes

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/backend/prisma/seed.ts` | Modificado | Cenários locais | Preservar dependências e disponibilizar opt-in participantes/eventos/tickets |
| `apps/backend/tests/factories/participant-ticket.factory.ts` | Novo | Estado de teste | Materializar ingressos web próprios, alheios e estados |
| `.env.test` | Modificado | Configuração | Bases web/API, cookie, origem e delays de worker |
| `apps/backend/src/usecase/ticket/list-participant-tickets.usecase.spec.ts` | Novo | TDD da leitura | Vínculo, todos os ingressos, papel e sanidade do DTO |
| `apps/web/lib/ticket-presenter.spec.ts` | Novo | TDD de apresentação | Mapeamentos canônicos dos cinco estados |
| `apps/web/components/copy-ticket-code.spec.tsx` | Novo | TDD de cópia | Código selecionável, sucesso/falha de clipboard e acessibilidade |
| `tests/integration/participant-tickets-api.spec.ts` | Novo | Fastify/Prisma | Sessão, posse, join, ordem e sanitização |
| `tests/integration/participant-experience-bff.spec.ts` | Novo | Next/BFF/Fastify | Cookie, origem única, status e ausência de URL interna |
| `tests/e2e/participant-storefront.e2e.spec.ts` | Novo | Playwright | Visitante, catálogo, login, compra e sold out |
| `tests/e2e/participant-tickets.e2e.spec.ts` | Novo | Playwright | Lista, isolamento, reload e cópia |
| `docs/F05-experiencia-do-participante/implementation-progress.md` | Novo | Diário futuro | Step, commit, gates, itens, revisão e desvios |

## 5. Contratos de API e UI

### Convenções

- O browser usa somente a origem `apps/web`; Fastify permanece URL interna de servidor.
- Todas as requisições protegidas exigem o cookie opaco de F02; `participantId`, papel ou e-mail em payload/query não são aceitos como identidade.
- JSON usa `application/json` e erro sanitizado `{"error":"codigo_estavel"}`.
- A listagem externa usa os status canônicos de F04 (`pending`, `confirmed`, `declined`, `cancelled`, `refunded`); o rótulo em português pertence à apresentação.
- O DTO nunca contém `participantId`, `buyerEmail`, `cardSuffix`, `jobId`, hash/token, número de cartão ou proprietário do evento.
- “Todos os ingressos” inclui apenas ingressos de canal web vinculados ao participante, independentemente do estado.

### `GET /api/events`

Contrato consumido de F03, não reimplementado com filtro cliente.

- **Autenticação:** nenhuma.
- **Resposta:** `200`.
- **Garantia F05:** a vitrine usa somente a lista devolvida pelo boundary e não reconstrói publicabilidade no browser.

```json
[
  {
    "id": "3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1",
    "name": "Jazz no Porão",
    "startsAt": "2027-01-20T21:00:00.000Z",
    "location": "Rua das Artes, 100",
    "priceCents": 10000,
    "availableSeats": 5
  }
]
```

Draft, cancelado, dono do evento e ocupação interna não aparecem.

### `POST /api/events/:eventId/purchases`

Contrato consumido de F04. F05 acrescenta experiência, não altera a resposta.

- **Autenticação:** sessão de participante.
- **Request:** `{"cardNumber":"4000000000000001"}`.
- **Sucesso:** `202`.

```json
{
  "ticketId": "51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70",
  "code": "K8P4N2Q7RT",
  "eventId": "3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1",
  "status": "pending",
  "checkedIn": false,
  "priceCents": 10000,
  "createdAt": "2027-01-10T18:00:00.000Z"
}
```

Erros consumidos:

| Código | HTTP | Comportamento de F05 |
|---|---:|---|
| `unauthenticated` | 401 | Direcionar a login com retorno local seguro; não criar estado |
| `forbidden` | 403 | Negar sem exibir ingresso |
| `invalid_request` | 422 | Mensagem por campo e cartão limpo |
| `event_not_available` | 404 | Recarregar catálogo e remover CTA enganosa |
| `sold_out` | 409 | Mostrar **Ingressos esgotados** e remover confirmação parcial |

### `GET /api/me/tickets`

- **Método:** GET
- **Caminho:** `/api/me/tickets`
- **Autenticação:** cookie de sessão válido, papel `participant`.
- **Identidade:** exclusivamente o principal resolvido de F02.
- **Resposta de sucesso:** `200`.

```json
{
  "tickets": [
    {
      "ticketId": "51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70",
      "code": "K8P4N2Q7RT",
      "status": "confirmed",
      "priceCents": 10000,
      "createdAt": "2027-01-10T18:00:00.000Z",
      "event": {
        "id": "3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1",
        "name": "Jazz no Porão",
        "startsAt": "2027-01-20T21:00:00.000Z",
        "location": "Rua das Artes, 100"
      }
    }
  ]
}
```

Resposta vazia:

```json
{
  "tickets": []
}
```

Erros:

| Código | HTTP | Condição |
|---|---:|---|
| `unauthenticated` | 401 | Sessão ausente, inválida, expirada ou revogada |
| `forbidden` | 403 | Papel persistido diferente de participante |
| `internal_error` | 500 | Falha inesperada sanitizada |

Não existe endpoint de detalhe público por `ticketId` em F05. A consulta retorna apenas a coleção autorizada. O BFF direciona visitante de `/my-tickets` ao login antes de chamar ou trata `401` sem renderizar dados.

### UI: vitrine e compra

- Visitante vê eventos publicados, preço e disponibilidade. O controle “Comprar” orienta para `/login` ou `/register`; o evento indisponível perde a ação.
- Participante vê formulário de cartão para evento com vaga. Durante a requisição, o botão fica desabilitado e o cartão é o único campo sensível.
- `202` mostra imediatamente o ingresso retornado em estado `pending`/Pendente com evento, preço e código; não espera gateway.
- `409 sold_out` mostra exatamente **Ingressos esgotados**, remove qualquer ingresso fictício e impede nova ação para o estado atual.
- Falha de rede exibe “Não foi possível confirmar o estado da compra” e recomenda recarregar/consultar “Meus ingressos”; não transforma a ausência de resposta em sucesso ou recusa.
- Após `202`, o cartão é limpo e não aparece em URL, HTML, logs ou storage.

### UI: Meus ingressos

- `/my-tickets` exige participante autenticado; visitante é direcionado ao login.
- Cada card exibe nome do evento, início, local, status legível, preço pago e `createdAt`.
- Código aparece integralmente em elemento textual selecionável; o botão “Copiar código” é acionado por teclado/mouse e informa confirmação sem remover o código.
- O link ou ação não expõe código no URL.
- Um recarregamento substitui completamente o snapshot e não mantém confirmação antiga se o backend devolveu outro status.
- Lista vazia mostra estado “Nenhum ingresso” sem inventar o estado de outra conta.
- Falha da Clipboard API produz apenas feedback local de falha; o código continua disponível para seleção manual.

## 6. Modelo de Dados e Projeções

F05 **não cria tabela, coluna, migration ou agregado persistente**. Ela consome as tabelas planejadas por F03 e F04 e reutiliza sessão de F02.

### Estado de evento consumido de `events`

| Coluna | Tipo | Uso em F05 |
|---|---|---|
| `id` | UUID | Identidade do evento e vínculo dos ingressos |
| `name` | varchar | Nome apresentado |
| `starts_at` | timestamptz | Data/hora do evento |
| `location` | varchar | Local apresentado em vitrine/ingresso |
| `price_cents` | integer | Preço corrente somente na vitrine |
| `status` | varchar | Filtro garantido por F03: somente `published` |
| `occupied_seats`/`capacity` | integer | Base de `availableSeats` produzido por F03 |
| `cancelled_at` | timestamptz | Exclusão do catálogo publicável |

### Estado de ingresso consumido de `tickets`

| Coluna | Tipo | Uso em F05 |
|---|---|---|
| `id` | UUID | `ticketId` |
| `participant_id` | UUID | Filtro obrigatório de posse web |
| `event_id` | UUID | Join com evento |
| `channel` | varchar | Somente `web` |
| `code` | varchar(32) | Código exibido/copiável |
| `status` | varchar(16) | Estado mais recente |
| `price_cents` | integer | Preço histórico pago |
| `created_at` | timestamptz | Ordem do mais recente |

### Projeção autorizada

A query filtra `participant_id = principal.id` e `channel = 'web'`, faz join interno com `events`, ordena por `created_at DESC` e seleciona somente as colunas descritas no DTO. Nenhum filtro de posse é adicionado na UI, porque a UI é opcionalmente manipulável; o boundary backend é obrigatório.

```text
Índice consumido: ix_tickets_participant_created
Definição planejada por F04: (participant_id, created_at DESC)
Predicado: participant_id IS NOT NULL
```

F05 deve falhar no gate se o índice ou o vínculo definido por F04 estiver ausente em runtime. Não deve recriar `tickets`, ampliar colunas do schema para atender apresentação ou persistir cache/espelho de status.

### Consistência e histórico

- `price_cents` do ingresso não é substituído pelo preço atual do evento.
- Status vem do ticket, não é derivado do evento.
- O join não altera o vínculo de participante nem converte ingressos `partner`.
- Uma compra `pending` deve estar visível imediatamente após o commit da reserva.
- Um reload que lê depois da transição do worker substitui `pending` pelo novo status.
- Eventos cancelados podem continuar aparecendo em ingressos já existentes porque “Meus ingressos” apresenta histórico; isso não os torna compráveis nem os reinsere no catálogo.

## 7. Estratégia de Testes

### Seams públicos

1. **Caso de uso de listagem:** recebe principal confiável e porta de query; verifica posse, ordenação e DTO.
2. **HTTP Fastify:** `inject()` e cookie resolvido de F02; verifica `401/403/200`, sanitização e ausência de ingressos alheios.
3. **BFF:** Route Handler real com same-origin; verifica repasse de cookie/status/corpo e ausência da URL Fastify.
4. **PostgreSQL:** join e filtro reais sobre eventos/tickets; compra web `pending`, estados posteriores e histórico de preço.
5. **UI:** React/Next renderizado; verifica catálogo, sold out, estado pendente, lista, reload e clipboard acessível.
6. **E2E:** Playwright + DB real; cobre visitante, compra, atualização após 5 segundos, isolamento e código copiável.

### Unitários e domínio

| Arquivo | Funções/casos | Assertivas |
|---|---|---|
| `list-participant-tickets.usecase.spec.ts` | `returns every web ticket for authenticated participant`; `never accepts another participant id`; `rejects organizer role`; `maps only approved fields` | Vínculo, papel, ordem e sanitização |
| `ticket-presenter.spec.ts` | `maps canonical statuses to pt-BR labels`; `keeps unknown persisted value stable` | Rótulo exato sem mutação do status |
| `copy-ticket-code.spec.tsx` | `copies text after explicit action`; `keeps code selectable when clipboard fails`; `announces outcome accessibly` | Clipboard, fallback e acessibilidade |
| `purchase-ticket-form.spec.tsx` | `prevents duplicate submit`; `renders pending response`; `maps sold_out`; `clears card`; `does not fabricate result on network failure` | Estados observáveis sem otimização falsa |

### Integração

| Arquivo | Cenários |
|---|---|
| `tests/integration/participant-tickets-api.spec.ts` | sessão ausente/organizador; todos os ingressos próprios em ordem; nenhum ingresso de outra conta/canal; evento incorporado; status e preço históricos; DTO sanitizado |
| `tests/integration/participant-purchase-bff.spec.ts` | BFF same-origin para compra; cookie/Origin; `202 pending`, `409 sold_out`, `404 event_not_available`; nenhum Fastify no browser |
| `tests/integration/participant-list-bff.spec.ts` | listagem por BFF; `401` sem sessão; atualização persistida após transição; nenhum cache velho |
| `tests/integration/participant-storefront.spec.ts` | catálogo exclui draft/cancelled; `availableSeats=0` mantém card sem ação; reload usa estado real |

### Frontend e E2E

| Arquivo | Jornadas |
|---|---|
| `tests/e2e/participant-storefront.e2e.spec.ts` | visitante abre evento publicado, é orientado ao login; participante compra com `0001`; primeiro snapshot é `pending`; evento sem vaga mostra **Ingressos esgotados** |
| `tests/e2e/participant-tickets.e2e.spec.ts` | login; compra pendente aparece; aguarda 5 segundos e recarrega para **Confirmado**; participante B não vê ingressos de A; visitante recebe login; código integral é selecionável/copável |
| `tests/e2e/participant-network-failure.e2e.spec.ts` | resposta interrompida não gera confirmação; UI instrui recarregar/consultar lista sem alterar status |

Os E2E usam roles/labels ou `data-testid` estáveis; não usam classes, estrutura DOM, número de cartão em nome de teste, snapshot ou logs persistidos. Cada cenário prepara/resetta seu estado e não depende de execução anterior. UI e E2E exercitam viewport real, mídia/overlays quando aplicável e teclado no controle de cópia.

### TDD, qualidade e runtime

Cada `[P-SLICE]` começa com um teste comportamental red em boundary público, implementa somente o necessário, refatora no estágio de revisão e termina verde. Não há commit em estado red. Qualquer slice de HTTP/Prisma/BFF inclui integração real; qualquer slice de UI inclui browser real.

Após green, o implementador aplica `code-simplifier` no escopo, executa testes focados e integração/browser pertinentes, os gates oficiais descobertos do produto, `git diff --check`, scan de segredos, build/typecheck/lint/arquitetura e atualiza `docs/prd_progress.json` e o diário. O slice confirma no máximo 500 linhas de código produtivo alteradas, cria Conventional Commit verde com hooks e recebe revisão `code-review` isolada de `HEAD^...HEAD` nos eixos Standards e Spec antes do slice seguinte. O `evaluator` final roda em contexto separado.

### Tratamento de erros e segurança

Sessão ausente/inválida nunca cai para “lista vazia”. Dados alheios nunca são filtrados apenas no cliente. Evento não publicável, compra indisponível e sold out não mantêm CTA/estado local enganoso. Erro de rede não pode afirmar compra aceita, recusada ou concluída. O cartão é limpo após submissão/tentativa, e código de ingresso é tratado como dado sensível de posse, embora possa ser selecionado/copiado pelo próprio participante autenticado.
