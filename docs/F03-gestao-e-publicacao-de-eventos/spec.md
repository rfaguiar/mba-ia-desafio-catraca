# Especificação Técnica: Gestão e publicação de eventos

## 1. Visão Geral Técnica

### O que

F03 entrega o agregado de evento, sua publicação explícita, a gestão exclusiva por organizador e o catálogo público mínimo consumido por browser e clientes posteriores. O backend persiste o proprietário, o ciclo `draft` → `published` → `cancelled`, o início, o local, a lotação, a contagem de vagas ocupadas e o preço corrente em centavos. A Web apresenta criação, listagem, edição, URL própria e publicação; a vitrine lê apenas eventos publicáveis.

### Por quê

Eventos são a fonte comum para vitrine, API de parceiros, reserva, check-in, painel e cancelamento. F03 precisa fixar agora limites de autorização, capacidade e preço para impedir que cada consumidor reimplemente essas regras de modo divergente. O contador `occupied_seats` vive na mesma linha do evento para ser bloqueado ou atualizado condicionalmente por F04, enquanto `price_cents` representa somente o preço vigente; compras posteriores de F04 deverão copiar esse valor para seu próprio histórico.

### Escopo

**Incluído:**

- Agregado `Event` rico, IDs, VOs, erros e políticas de transição.
- Nome obrigatório, `startsAt` futuro, local obrigatório, lotação inteira mínima 1 e preço positivo em centavos.
- Estado inicial `draft`, publicação explícita e catálogo limitado a `published`.
- Listagem e detalhe de eventos próprios, criação, edição e publicação.
- Autorização por papel persistido de organizador e propriedade do evento; negação neutra em URL alheia.
- Catálogo público para eventos publicados e não cancelados.
- Redução de lotação rejeitada quando menor que `occupied_seats`; aumento aceito.
- `occupied_seats` persistido no agregado, com espaço explícito para atualização transacional futura por F04.
- Termos imutáveis de reserva entregues a F04: ID, disponibilidade, lotação, ocupação e preço vigente observado naquele instante.
- Formulários de criação/edição, erros por campo, ação de publicação e página estável `/organizer/events/:eventId`.
- Migração, queries dedicadas, handlers Fastify, BFF same-origin e Next.js.
- Vitrine mínima em `/`, sem compra, check-in, cancelamento ou painel, para antecipar somente a exibição publicável.

**Fora do escopo:**

- Compra, ingresso, transições do gateway, contagem definitiva originada em tickets e reserva concorrente de F04.
- Experiência completa de compra e “Meus ingressos” de F05.
- Rotas e autenticação por `X-Api-Key` de F06.
- Check-in e painel financeiro de F07.
- Cancelamento, estorno e transições terminais executadas por F08.
- Cadastro de organizador, cadastro de participante, sessão e regra geral de autenticação de F02.
- Mais de um ingresso por compra, assentos nominais, mapa, recorrência, atualização em tempo real e fusos complexos.

### Complexidade e rastreabilidade

F03 é **complexa**: atravessa domínio, Prisma/PostgreSQL, autorização, seis boundaries HTTP, BFF, formulários, catálogo, URL protegida, migração e integração com consumidores futuros. A onda é Wave 3, com dependência de F01 e F02.

`Consumes` define a infraestrutura e a identidade; `Provides` fixa o agregado de evento e o catálogo publicável. `Capabilities` determina domínio, centavos, data futura, publicação e ocupação; `Experience` determina formulários, ação explícita e neutralidade de acesso; `Error Handling` determina rejeições sem vazamento. A integração F02 → F03 de papel/propriedade pertence a F03 e é exercitada aqui. O critério de integração F01 → F03 permanece coberto pelo Preparation Pattern de F01 já estabelecido.

## 2. Impacto de Arquitetura

### Diagrama de contexto

```mermaid
flowchart LR
    O["Organizador"] --> W["apps/web"]
    V["Visitante"] --> W
    W --> BFF["BFF same-origin"]
    BFF --> API["Fastify - rotas de eventos"]
    API --> AUTH["Sessão e principal de F02"]
    API --> UC["Casos de uso de eventos"]
    UC --> E["Agregado Event e políticas"]
    UC --> QR["EventQueries"]
    UC --> ER["EventRepository"]
    ER --> PM["Adapter Prisma de eventos"]
    QR --> PQ["Queries Prisma de eventos"]
    PM --> PG[("PostgreSQL 16")]
    PQ --> PG
    F04["F04 - reserva futura"] --> TERMS["Termos atuais de compra"]
    TERMS --> E
```

### Fronteiras e fluxo

O browser usa exclusivamente a origem Next.js. Route Handlers server-side encaminham corpo, método, `Origin`, `Cookie` e `Content-Type` para Fastify e devolvem status, corpo e `Set-Cookie` sem expor a URL interna. Mutação sempre depende do principal resolvido por F02; o papel nunca vem do payload.

O agregado `Event` vive em `domain/event/` e não importa Prisma, Fastify ou Next.js. Ele aplica invariantes locais: forma dos valores, início futuro, estado publicável, preço/capacidade e redução contra a ocupação já fornecida. Casos de uso carregam o agregado pelo repositório, aplicam `AuthorizeEventOwnerUseCase` de F02 para operações autenticadas e persistem uma vez. Consultas de listagem retornam DTOs por `EventQueries`, sem reidratar agregados.

A atualização de capacidade ocorre em transação curta e condicional. O repositório bloqueia a linha ou executa atualização cuja condição exige `newCapacity >= occupied_seats`; em ambos os formatos, a constraint mantém o último limite e um conflito não produz alteração parcial. F04 reutilizará o mesmo lock de linha e incrementará/decrescerá `occupied_seats` na transação de reserva.

### Componentes afetados

| Área | Componente | Impacto |
|---|---|---|
| Domínio | `Event`, VOs, erros e portas | Fonte das invariantes e termos futuros de reserva |
| Aplicação | Casos de uso de criação, edição, leitura e publicação | Orquestração, autorização e saída serializável |
| Leitura | `EventQueries` | Listagens próprias/públicas sem entidade |
| Infra HTTP | Handlers e rotas Fastify | Boundary autenticado e catálogo público |
| Persistência | Prisma/PostgreSQL | Evento, propriedade, estado, índices e ocupação |
| Web | App Router, BFF e componentes | Formulários, gestão, publicação e catálogo |
| Integração | `PurchaseEventTerms` | Snapshot consumível por F04 sem expor histórico fictício |
| Verificação | Vitest, Prisma real e Playwright | Cobertura de regras, acesso, browser e persistência |

## 3. Decisões Técnicas e Assumptions

| Decisão | Abordagem escolhida | Alternativa considerada | Trade-off aceito |
|---|---|---|---|
| Agregado | `Event` é aggregate root; valores simples recebem VOs onde há regra de domínio | Campos anêmicos no use case | Mais arquivos e factories, invariantes reusáveis |
| Estado | `draft`, `published`, `cancelled` em coluna textual com CHECK | Tabela de estados ou dois booleanos | Ordem e query simples; compatível com Prisma/PostgreSQL |
| Publicação | Ação explícita `publish()` somente de `draft` | Publicar no payload de edição | Evita publicação acidental e estabiliza contratos |
| Preço | `price_cents` inteiro > 0; formulário converte reais para centavos na borda | Decimal persistido | Sem arredondamento binário; histórico continua pertencendo à compra |
| Data/hora | ISO 8601 validada como instante futuro e persistida em `timestamptz` | Data local sem offset | Comparação UTC estável; UI rende timezone |
| Capacidade | `capacity` e `occupied_seats` na linha do evento com CHECK `occupied <= capacity` | Somar tickets a cada edição | F04 poderá reservar com transação curta e F03 é exercitável antes de F04 |
| Concorrência de edição | Transação com lock/atualização condicional e constraint de banco | Verificação read-then-write sem lock | Um pouco mais de SQL específico, limite nunca é contornado |
| Leitura/escrita | CQRS leve: repositório para mutação; queries para listagem/detalhe | Repositório devolvendo DTOs | Entidade não contamina leituras de UI |
| Autorização | Caso de uso chama a política F02 com `ownerId` confiável do agregado | Filtro somente na query ou UI | Proteção em leitura/escrita e resultado neutro |
| Erro de acesso alheio | URL de evento alheio/inexistente retorna `404 not_found` indistinguível | `403` com existência confirmada | Preserva R13 sem vazamento |
| Papel insuficiente | Sessão de participante recebe `403 forbidden`; visitante recebe `401 unauthenticated` | Todos recebem 404 | Papel da própria sessão não revela recurso |
| Catálogo | Query pública retorna somente `published` e ordena por início | Incluir draft/cancelled filtrado no cliente | Não há chance de dados privados vazarem para renderização |
| Termos de compra | DTO de leitura de F04 imutável, construído a cada consulta | Expor a entidade ou guardar histórico em F03 | F04 decide quando persistir o snapshot; F03 preserva fronteira clara |
| UI | Server Components para listagens iniciais; Client Components somente para formulários/ações | Toda a área cliente | Menor bundle e credencial sempre no servidor |
| Omissão de gates | Não declarar `## Quality gates` até F01 existir | Duplicar um gate planejado | Suposição documental explícita; o plano usa gates oficiais quando disponíveis |

### Assumptions

1. Wave 3 está em modo de planejamento. F01 e F02 ainda não foram implementadas, mas seus triples são dependências planejadas aprovadas para consumo; esta spec não afirma existência do código.
2. O closure autorizada é F03 + F01 + F02. Nenhuma rota, estado real, compra ou painel de F04–F08 é prerequisite do contrato.
3. F01 fornecerá `apps/backend`, Fastify, Prisma 8 resolvido, PostgreSQL 16, seed, `.env.test`, `tests/fixtures/`, `tests/mocks/` e BFF. F02 fornecerá `ResolveSessionUseCase`, `AuthorizeEventOwnerUseCase`, `catraca_session` e as contas seedadas; F03 modifica o probe somente para substituir sua fonte por eventos reais.
4. A data é futura quando `startsAt > now()` no instante de criação/edição. Não se adiciona o intervalo mínimo de um dia do fluxo do avaliador como regra funcional; este detalhe permanece fora de escopo.
5. Nome tem 2–120 caracteres e local 2–300 caracteres após `trim`. São limites de shape autoaceitos e não alteram R01.
6. Preço do formulário é string decimal não negativa em reais com até duas casas; a API Fastify recebe um inteiro `priceCents`. A conversão acontece no boundary web, nunca por cálculo em ponto flutuante no domínio.
7. `occupied_seats` é 0 na criação e editável somente por uma porta interna futura de reserva de F04, nunca por body do organizador. O contrato cria estado ocupado por fixture/seed F03-scoped para verificar capacidade antes de F04.
8. `cancelled` existe no modelo para leitura segura e preparação de F08, mas F03 não fornece ação de cancelar. O contrato materializa uma linha `cancelled` por seed de teste, não depende do fluxo F08.
9. Uma mudança de preço atualiza o evento, e um DTO capturado por F04 antes dela permanece imutável. A persistência histórica de compra continua obrigação de F04; F03 não cria tabela de ingressos ou preço histórico paralelo.
10. Eventos publicados podem ser editados por seu proprietário desde que permaneçam publicáveis após o commit; evento `cancelled` e transições que não sejam `draft` → `published` são rejeitadas.
11. O BFF e as páginas reutilizam os paths de F02 e não expõem o Fastify diretamente ao browser.
12. Sem manifest de produto implementado, `## Quality gates` é omitido do contrato. A suposição “no manifest” é explícita: o plano exige descobrir e usar `npm run gates`/comandos oficiais quando F01/F02 estiverem disponíveis.
13. O contrato usa superfícies `Service`, `HTTP API`, `UI` e `E2E`: F04 é consumidor externo real do termo de compra; há endpoints/handlers; há browser; e publicação percorre BFF + API + PostgreSQL.
14. Rastreabilidade: `Consumes` alimenta arquitetura e Dependências; `Provides` alimenta serviço e modelo; `Capabilities`/`Experience`/`Error Handling` alimentam regras, API, UI e erros; os ACs da seção 9 e a integração F02 → F03 alimentam exclusivamente o `Coverage Manifest`.

## 4. Visão de Componentes

### Banco, seed e configuração

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/backend/prisma/schema.prisma` | Modificado | Schema de eventos | Adicionar `Event` e relação com `User` preservando F02 |
| `apps/backend/prisma/migrations/<timestamp>_events/migration.sql` | Novo | Migração PostgreSQL | Criar tabela, FKs, CHECKs e índices |
| `apps/backend/prisma/seed.ts` | Modificado | Estado reproduzível | Preservar contas; opcionalmente disponibilizar eventos de desenvolvimento separados das contas |
| `apps/backend/tests/factories/event.factory.ts` | Novo | Setup de testes | Materializar draft, published, cancelled e ocupação sem depender de F04 |
| `apps/backend/src/config/env.ts` | Modificado | Configuração | Preservar URLs, origem e configuração de exposição |
| `.env.test` | Modificado | Configuração de teste | Definir bases web/API e valores determinísticos de F03 |

### Domínio de eventos

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/backend/src/domain/event/event-id.vo.ts` | Novo | Identificador tipado | UUID do evento, geração e restauração confiável |
| `apps/backend/src/domain/event/event-name.vo.ts` | Novo | Nome | Trim, tamanho e não vazio |
| `apps/backend/src/domain/event/event-location.vo.ts` | Novo | Local | Trim, tamanho e não vazio |
| `apps/backend/src/domain/event/event-status.vo.ts` | Novo | Estado | `draft`, `published`, `cancelled` e transições permitidas |
| `apps/backend/src/domain/event/event-capacity.vo.ts` | Novo | Capacidade | Inteiro ≥ 1 e ocupação válida |
| `apps/backend/src/domain/event/event-price.vo.ts` | Novo | Preço corrente | Centavos inteiros > 0 |
| `apps/backend/src/domain/event/event.entity.ts` | Novo | Aggregate root | Criar, restaurar, editar, publicar e validar propriedade/ocupação |
| `apps/backend/src/domain/event/event.repository.ts` | Novo | Porta de escrita | `findById`, `save`, `delete` e atualização condicional de capacidade |
| `apps/backend/src/domain/event/event.queries.ts` | Novo | Porta de leitura | Listar próprio, obter próprio/público e catálogo publicado |
| `apps/backend/src/domain/event/purchase-event-terms.gateway.ts` | Novo | Porta consumida por F04 | Ler termos atuais imutáveis para reserva |
| `apps/backend/src/domain/event/errors.ts` | Novo | Erros de evento | Início passado, capacidade, conflito, estado e acesso |

### Casos de uso e DTOs

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/backend/src/usecase/event/create-event.usecase.ts` | Novo | Criação | Criar como `draft` para organizador confiável |
| `apps/backend/src/usecase/event/create-event.dto.ts` | Novo | DTO de criação | Entrada controlada e saída serializável |
| `apps/backend/src/usecase/event/list-owner-events.usecase.ts` | Novo | Listagem própria | Exigir organizador e usar query filtrada |
| `apps/backend/src/usecase/event/list-owner-events.dto.ts` | Novo | DTO de listagem | Sumário sem entidade |
| `apps/backend/src/usecase/event/get-owner-event.usecase.ts` | Novo | Detalhe próprio | Resposta neutra e autorização por propriedade |
| `apps/backend/src/usecase/event/get-owner-event.dto.ts` | Novo | DTO de detalhe | Dados do evento próprio |
| `apps/backend/src/usecase/event/update-event.usecase.ts` | Novo | Edição | Aplicar autorização, data futura e mínimo de ocupação |
| `apps/backend/src/usecase/event/update-event.dto.ts` | Novo | DTO de edição | Entrada parcial controlada e saída |
| `apps/backend/src/usecase/event/publish-event.usecase.ts` | Novo | Publicação | Aplicar autorização e transição explícita |
| `apps/backend/src/usecase/event/publish-event.dto.ts` | Novo | DTO de publicação | Evento público serializável |
| `apps/backend/src/usecase/event/list-public-events.usecase.ts` | Novo | Catálogo público | Consultar somente eventos publicáveis |
| `apps/backend/src/usecase/event/list-public-events.dto.ts` | Novo | DTO público | Campos sem dados de proprietário/operador |
| `apps/backend/src/usecase/event/get-purchase-event-terms.usecase.ts` | Novo | Boundary para F04 | Retornar snapshot imutável se publicável |
| `apps/backend/src/usecase/event/get-purchase-event-terms.dto.ts` | Novo | Termos de reserva | ID, estado, capacidade, ocupação e preço corrente |

### Infraestrutura, queries e HTTP

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/backend/src/infra/repository/event/event.mapper.ts` | Novo | Mapper | Converter aggregate ↔ Prisma sem serializar entidade |
| `apps/backend/src/infra/repository/event/event.prisma-repository.ts` | Novo | Escrita Prisma | Reidratação, save transacional e capacidade condicional |
| `apps/backend/src/infra/queries/event/event.prisma-queries.ts` | Novo | Leitura Prisma | Listagens própria/pública e detalhe filtrado |
| `apps/backend/src/infra/gateway/prisma-purchase-event-terms.gateway.ts` | Novo | Termos F04 | Adaptar `EventQueries` aos termos imutáveis |
| `apps/backend/src/infra/http/event/create-event.handler.ts` | Novo | Criação HTTP | Validar schema, passar ator e responder 201 |
| `apps/backend/src/infra/http/event/list-owner-events.handler.ts` | Novo | Listagem própria | Aplicar ator e devolver somente dados próprios |
| `apps/backend/src/infra/http/event/get-owner-event.handler.ts` | Novo | Detalhe | Mapear próprio/alheio/inexistente para 200/404 |
| `apps/backend/src/infra/http/event/update-event.handler.ts` | Novo | Edição HTTP | Shape e resposta sem alteração parcial |
| `apps/backend/src/infra/http/event/publish-event.handler.ts` | Novo | Publicação HTTP | Publicar explicitamente, sem payload de estado |
| `apps/backend/src/infra/http/event/list-public-events.handler.ts` | Novo | Catálogo HTTP | Responder sem cookie e sem proprietário |
| `apps/backend/src/infra/http/event/event.routes.ts` | Novo | Rotas Fastify | Registrar boundaries privados e públicos |
| `apps/backend/src/infra/http/error-handler.ts` | Modificado | Erros HTTP | Mapear validação, conflito e neutralidade |
| `apps/backend/src/infra/http/index.ts` | Modificado | Registro | Adicionar rotas de evento |
| `apps/backend/src/main.ts` | Modificado | Composição | Instanciar portas/queries/casos de uso/handlers |

### Next.js e BFF

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/web/app/api/[...path]/route.ts` | Modificado | BFF | Repassar os verbos e headers das rotas F03 |
| `apps/web/lib/event-api.ts` | Novo | Cliente server-side | Tipos de resposta e chamadas ao BFF sem URL interna no cliente |
| `apps/web/lib/event-form.ts` | Novo | Boundary de formulário | Converter reais/campos de data, sem regra de autorização |
| `apps/web/app/organizer/page.tsx` | Modificado | Lista do organizador | Substituir recursos de probe F02 pelos eventos reais próprios |
| `apps/web/app/organizer/events/new/page.tsx` | Novo | Criação | Renderizar formulário de novo evento |
| `apps/web/app/organizer/events/new/create-event-form.tsx` | Novo | Formulário cliente | Enviar criação e exibir erros por campo |
| `apps/web/app/organizer/events/[eventId]/page.tsx` | Modificado | Gestão estável | Renderizar detalhe próprio ou estado neutro |
| `apps/web/app/organizer/events/[eventId]/edit-event-form.tsx` | Novo | Edição cliente | Atualizar dados, preço/capacidade e mínimo de conflito |
| `apps/web/app/organizer/events/[eventId]/publish-event-button.tsx` | Novo | Ação de publicação | Publicar explicitamente e recarregar estado |
| `apps/web/app/page.tsx` | Modificado | Vitrine mínima | Exibir somente eventos publicados/não cancelados |
| `apps/web/components/event-card.tsx` | Novo | Card público | Renderizar nome, data, local e preço sem dado do dono |

### Testes e fixtures

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/backend/tests/factories/event.factory.ts` | Novo | Factory de eventos | Construir estados e ocupação persistentes isolados por item |
| `apps/backend/src/domain/event/event.entity.spec.ts` | Novo | Domínio | Datas, capacidade, preço, publicação e estado |
| `apps/backend/src/usecase/event/create-event.usecase.spec.ts` | Novo | Caso de uso | Criação de organizador e bloqueio de papel |
| `apps/backend/src/usecase/event/update-event.usecase.spec.ts` | Novo | Caso de uso | Ocupação, data e propriedade |
| `apps/backend/src/usecase/event/publish-event.usecase.spec.ts` | Novo | Caso de uso | Publicação explícita e transições inválidas |
| `apps/backend/src/usecase/event/get-purchase-event-terms.usecase.spec.ts` | Novo | Serviço externo | Termos imutáveis e disponibilidade |
| `tests/integration/event-api.spec.ts` | Novo | Fastify/Prisma | CRUD, 401/403/404, filtros e erros |
| `tests/integration/event-capacity.spec.ts` | Novo | PostgreSQL | Redução concorrente com ocupação/constraint |
| `tests/integration/event-publication.spec.ts` | Novo | Fastify/Prisma | Draft, publicação, cancelado e catálogo |
| `tests/integration/event-bff.spec.ts` | Novo | BFF | Método, cookie, origem, corpo e mesmo origem |
| `tests/e2e/event-management.e2e.spec.ts` | Novo | Playwright | Criar, editar, publicar e acesso alheio |
| `tests/e2e/event-catalog.e2e.spec.ts` | Novo | Playwright | Catálogo público e ausência de draft/cancelled |
| `docs/F03-gestao-e-publicacao-de-eventos/implementation-progress.md` | Novo | Diário do implementador | Slice, commit, gates, itens/critérios, revisão e desvios |

## 5. Contratos de API, UI e Serviço

### Convenções

- JSON usa `application/json`; IDs são UUID em string.
- Erros mínimos são `{"error":"codigo_estavel"}`; erros de shape podem acrescentar `fields`.
- Rotas `/api/organizer/events` exigem sessão resolvida por F02 e `Origin` permitido para mutações.
- Visitante recebe `401 {"error":"unauthenticated"}`; participante recebe `403 {"error":"forbidden"}`.
- Organizador acessando evento alheio ou inexistente recebe sempre `404 {"error":"not_found"}`; o corpo não inclui nome, local, números, proprietário, lotação, preço ou ingressos.
- O cliente não envia `ownerId`, `status`, `occupiedSeats` ou papel.
- `GET /api/events` é público, recebe nenhum cookie como requisito e nunca retorna proprietário.
- O BFF envia as chamadas ao Fastify no servidor; `Set-Cookie` permanece encapsulado, e o browser não chama Fastify diretamente.

### `POST /api/organizer/events`

- **Autenticação:** cookie de sessão; papel persistido `organizer`.
- **Resposta:** `201`.

| Campo | Tipo | Obrigatório | Validação |
|---|---|---:|---|
| `name` | string | sim | 2–120 caracteres após trim |
| `startsAt` | string ISO 8601 | sim | instante estritamente futuro |
| `location` | string | sim | 2–300 caracteres após trim |
| `capacity` | integer | sim | inteiro ≥ 1 |
| `priceCents` | integer | sim | inteiro > 0 |

```json
{
  "name": "Jazz no Porão",
  "startsAt": "2027-01-20T21:00:00-03:00",
  "location": "Rua das Artes, 100",
  "capacity": 80,
  "priceCents": 10000
}
```

```json
{
  "id": "3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1",
  "name": "Jazz no Porão",
  "startsAt": "2027-01-20T21:00:00.000Z",
  "location": "Rua das Artes, 100",
  "capacity": 80,
  "occupiedSeats": 0,
  "availableSeats": 80,
  "priceCents": 10000,
  "status": "draft",
  "managementUrl": "/organizer/events/3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1"
}
```

### `GET /api/organizer/events`

- **Autenticação:** sessão de organizador.
- **Resposta:** `200`.
- Retorna somente eventos cujo `ownerId` pertence ao principal, ordenados por `startsAt` crescente.
- Cada item usa o mesmo DTO completo de gestão da criação.

```json
[
  {
    "id": "3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1",
    "name": "Jazz no Porão",
    "startsAt": "2027-01-20T21:00:00.000Z",
    "location": "Rua das Artes, 100",
    "capacity": 80,
    "occupiedSeats": 0,
    "availableSeats": 80,
    "priceCents": 10000,
    "status": "draft",
    "managementUrl": "/organizer/events/3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1"
  }
]
```

### `GET /api/organizer/events/:eventId`

- **Autenticação:** sessão de organizador.
- **Resposta:** `200` com DTO completo de gestão somente para o proprietário.
- Evento alheio e inexistente: `404 {"error":"not_found"}` sem corpo parcial.

### `PATCH /api/organizer/events/:eventId`

- **Autenticação:** sessão de organizador e `Origin` permitido.
- Todos os campos são opcionais, mas ao menos um deve estar presente.
- `startsAt`, `location`, `capacity`, `priceCents` e `name` têm as mesmas regras da criação.
- A operação é atômica; falha de uma regra mantém todos os campos originais.
- Sucesso: `200` com DTO completo de gestão.

```json
{
  "name": "Jazz no Porão — Edição",
  "startsAt": "2027-01-20T22:00:00-03:00",
  "capacity": 100,
  "priceCents": 12000
}
```

```json
{
  "id": "3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1",
  "name": "Jazz no Porão — Edição",
  "startsAt": "2027-01-20T22:00:00.000Z",
  "location": "Rua das Artes, 100",
  "capacity": 100,
  "occupiedSeats": 3,
  "availableSeats": 97,
  "priceCents": 12000,
  "status": "published",
  "managementUrl": "/organizer/events/3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1"
}
```

Conflito de capacidade: `409 {"error":"capacity_below_occupied","minCapacity":3}`. A resposta informa somente o mínimo do próprio evento.

### `POST /api/organizer/events/:eventId/publish`

- **Autenticação:** sessão do proprietário e `Origin` permitido.
- Sem body.
- Sucesso: `200` com DTO completo e `status:"published"`.
- Somente `draft` pode publicar. Repetição ou `cancelled`: `409 {"error":"event_not_operable"}` sem mudar o evento.
- Evento alheio/inexistente usa `404 {"error":"not_found"}`.

### `GET /api/events`

- **Autenticação:** nenhuma.
- **Resposta:** `200` com somente eventos `published`, ordenados por `startsAt`.
- Não retorna `ownerId`, dados de organizador, `occupiedSeats` ou estado interno de operação.
- `availableSeats` é `capacity - occupied_seats`; quando F03 executa sem F04, o seed padrão pode manter ocupação zero. Eventos `draft`/`cancelled` nunca aparecem.

```json
[
  {
    "id": "3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1",
    "name": "Jazz no Porão",
    "startsAt": "2027-01-20T21:00:00.000Z",
    "location": "Rua das Artes, 100",
    "priceCents": 10000,
    "availableSeats": 80
  }
]
```

### Erros HTTP comuns

| Código | HTTP | Condição |
|---|---:|---|
| `invalid_request` | 422 | Campo, tipo, formato ou body vazio inválido |
| `event_start_not_in_future` | 422 | Criação/edição com início presente ou passado |
| `capacity_below_occupied` | 409 | Nova capacidade menor que vagas ocupadas |
| `event_not_operable` | 409 | Publicação repetida, `cancelled` ou edição não permitida |
| `unauthenticated` | 401 | Sem sessão válida |
| `forbidden` | 403 | Identidade não organizadora |
| `not_found` | 404 | Evento inexistente ou alheio |
| `invalid_origin` | 403 | Mutação web fora da origem permitida |
| `internal_error` | 500 | Falha inesperada sanitizada |

### Boundary de serviço para F04

`GetPurchaseEventTermsUseCase` recebe um `eventId` interno e produz um DTO de valor contendo `eventId`, `status`, `capacity`, `occupiedSeats`, `availableSeats`, `priceCents` e `observedAt`. O DTO é construído e exposto de forma imutável. Um DTO capturado antes de editar o preço não muda quando outro DTO for consultado depois; F04 deve gravar `priceCents` no ingresso criado. O caso de uso rejeita evento draft, cancelled ou inexistente com um erro público de indisponibilidade sem distinguir o estado.

### UI

- `/organizer`: lista somente eventos próprios; visitante é direcionado ao login e participante recebe acesso negado.
- `/organizer/events/new`: campos nome, início, local, lotação e preço em reais; após sucesso navega à URL do evento.
- `/organizer/events/:eventId`: proprietário vê dados, edição e botão explícito **Publicar** enquanto `draft`; organizador alheio recebe página neutra que mostra no máximo o ID da URL.
- Erro por campo preserva campos não sensíveis; conflito de capacidade mostra **A capacidade mínima é 3** conforme o `minCapacity`.
- `/`: lista somente eventos publicados e não cancelados. F05 poderá acrescentar compra sem duplicar o catálogo.

## 6. Modelo de Dados

### Tabela `events`

| Coluna | Tipo PostgreSQL | Nulo | Default | Descrição |
|---|---|---:|---|---|
| `id` | UUID | não | gerado no domínio | Identificador opaco e URL estável |
| `owner_id` | UUID | não | — | `users.id` do organizador proprietário |
| `name` | varchar(120) | não | — | Nome exibível após trim |
| `starts_at` | timestamptz | não | — | Instante futuro de início |
| `location` | varchar(300) | não | — | Local após trim |
| `capacity` | integer | não | — | Lotação total ≥ 1 |
| `occupied_seats` | integer | não | 0 | Vagas reservadas; 0 antes de F04 |
| `price_cents` | integer | não | — | Preço corrente, inteiro > 0 |
| `status` | varchar(20) | não | `draft` | `draft`, `published` ou `cancelled` |
| `created_at` | timestamptz | não | `now()` | Criação |
| `updated_at` | timestamptz | não | `now()` | Última mudança |

### Índices e constraints

| Nome | Tipo | Definição | Propósito |
|---|---|---|---|
| `pk_events` | PRIMARY KEY | `id` | Identidade/URL |
| `fk_events_owner` | FOREIGN KEY | `owner_id REFERENCES users(id)` | Propriedade |
| `ck_events_name_not_blank` | CHECK | `length(trim(name)) >= 2` | Nome obrigatório |
| `ck_events_location_not_blank` | CHECK | `length(trim(location)) >= 2` | Local obrigatório |
| `ck_events_capacity_positive` | CHECK | `capacity >= 1` | Lotação válida |
| `ck_events_occupied_range` | CHECK | `occupied_seats >= 0 AND occupied_seats <= capacity` | Impedir superlotação/inversão de mínimo |
| `ck_events_price_positive` | CHECK | `price_cents > 0` | Preço válido |
| `ck_events_status` | CHECK | `status IN ('draft','published','cancelled')` | Estado fechado |
| `ix_events_owner_starts_at` | btree | `(owner_id, starts_at, id)` | Lista própria |
| `ix_events_published_starts_at` | parcial btree | `(starts_at, id) WHERE status = 'published'` | Catálogo e futura venda |
| `ix_events_owner_id` | btree | `owner_id` | FK e autorização por consultas |

### Migração

A migração cria `events` sem alterar usuários/sessões, preserva as contas F01/F02 e acrescenta somente constraints/índices descritos. `occupied_seats` começa em zero. A estratégia de atualização da lotação usa uma transação curta:

1. localizar o evento e executar autorização antes da mutação;
2. bloquear a linha ou executar `UPDATE ... WHERE occupied_seats <= nova_capacidade`;
3. lançar `CapacityBelowOccupiedError` sem persistir qualquer campo quando não houver linha afetada;
4. persistir demais campos no mesmo commit;
5. deixar o CHECK como garantia final.

F04 deverá usar o mesmo lock/atualização condicional ao reservar vagas; não será permitido alterar `occupied_seats` por rota F03.

### Queries e projeções

`EventQueries.listOwned(ownerId, ordering)` retorna apenas eventos do proprietário com campos de gestão. `EventQueries.getOwned(eventId, ownerId)` devolve ausência para evento alheio/inexistente; a query não deve carregar o evento antes para então ocultá-lo. `EventQueries.listPublished()` filtra diretamente no banco por `status='published'`. `EventQueries.getPublicById()` pode ser adicionada se um consumidor a solicitar, mas F03 não cria rota supérflua.

Disponibilidade é projeção `capacity - occupied_seats`, nunca entrada do cliente. Termos de compra incluem preço corrente e são valores/cópia, não referência mutável à entidade. Nenhuma consulta de catálogo carrega dados do proprietário.

## 7. Estratégia de Testes

### Seams públicos

1. Agregado/casos de uso de evento por saídas, erros e fakes nas portas, sem inspecionar VOs privados.
2. Fastify por `inject()` para status, corpo, autorização, atomicidade e neutralidade.
3. Prisma/PostgreSQL real para constraints, locks, publicação e atualização condicional.
4. `GetPurchaseEventTermsUseCase` como boundary público de F04, incluindo snapshot imutável.
5. BFF/Route Handler para repasse same-origin, cookies e ausência de URL interna.
6. Playwright para formulários, erros por campo, publicação, URL própria e catálogo.

### Unidade e domínio

| Arquivo | Funções/casos | Assertivas |
|---|---|---|
| `event.entity.spec.ts` | `creates draft with valid values`; `rejects past start`; `rejects zero capacity`; `rejects nonpositive price`; `publishes draft once`; `rejects capacity below occupied` | Estado, VOs, erro, sem mutação parcial |
| `create-event.usecase.spec.ts` | `creates event for organizer`; `rejects participant`; `forces draft regardless of input` | Autorização, owner, `draft` e preço |
| `update-event.usecase.spec.ts` | `updates own event`; `rejects foreign owner`; `rejects past start`; `accepts increase`; `rejects below occupied with minimum` | Acessos neutros e regra de capacidade |
| `publish-event.usecase.spec.ts` | `publishes own draft`; `rejects second publish`; `rejects cancelled`; `rejects foreign owner` | Transição e neutralidade |
| `get-purchase-event-terms.usecase.spec.ts` | `returns current immutable terms`; `keeps previous price after event update`; `rejects draft and cancelled` | Snapshot de preço e disponibilidade |

### Integração

| Arquivo | Funções/casos | Assertivas |
|---|---|---|
| `tests/integration/event-api.spec.ts` | `creates future draft`; `rejects each invalid required value`; `lists only own`; `masks foreign direct URL`; `blocks participant and visitor` | Status, corpo, filtros e `401/403/404` |
| `tests/integration/event-api.spec.ts` | `updates own event`; `returns minimum capacity`; `rejects past edit atomically` | Persistência integral ou nenhuma |
| `tests/integration/event-capacity.spec.ts` | `increases capacity with occupied seats`; `rejects capacity below occupied`; `keeps database constraint under racing updates` | Constraint e lock/condição |
| `tests/integration/event-publication.spec.ts` | `shows only published`; `publishes once`; `hides draft and cancelled`; `rejects publication after cancellation` | Catálogo e transição |
| `tests/integration/event-price-boundary.spec.ts` | `returns old captured terms unchanged after edit`; `returns edited price to next quote` | Fronteira histórica para F04 |
| `tests/integration/event-bff.spec.ts` | `forwards authenticated create`; `forwards Origin`; `does not expose backend URL` | Same-origin, headers/status/corpo |

### Frontend e E2E

| Arquivo | Cenário/função | Assertivas |
|---|---|---|
| `tests/e2e/event-management.e2e.spec.ts` | `creates event and opens stable management URL` | Formulário, URL, `draft`, recarga estável |
| `tests/e2e/event-management.e2e.spec.ts` | `publishes event explicitly and preserves published state on reload` | Ação explícita e catálogo |
| `tests/e2e/event-management.e2e.spec.ts` | `shows exact field error for past start` | Permanência em formulário e data inválida |
| `tests/e2e/event-management.e2e.spec.ts` | `reports minimum occupied capacity without partial update` | Mensagem mínima e campos persistidos |
| `tests/e2e/event-management.e2e.spec.ts` | `masks event of another organizer` | Nenhum nome/número local; no máximo ID da URL |
| `tests/e2e/event-catalog.e2e.spec.ts` | `shows only published and not cancelled events` | Lista pública correta sem dados do proprietário |
| `tests/e2e/event-catalog.e2e.spec.ts` | `updates public catalog after publication without realtime channel` | Recarregar observa novo estado |

### Tratamento de erros e segurança

| Situação | Resposta | Proteção |
|---|---|---|
| Shape/campo inválido | `422 invalid_request` com `fields` | Antes de persistência |
| Início presente/passado | `422 event_start_not_in_future` | Antes de save |
| Capacidade < 1/fração | `422 invalid_request` | Zod + domínio |
| Capacidade < ocupadas | `409 capacity_below_occupied` + mínimo | Transação sem mudança parcial |
| Preço ≤ 0/fração | `422 invalid_request` | Zod + VO de centavos |
| Participante | `403 forbidden` | Nenhum evento é carregado para retorno |
| Visitante | `401 unauthenticated` | Sem principal |
| Evento alheio/inexistente | `404 not_found` | Respostas indistinguíveis e sem números |
| Publish repetido/cancelled | `409 event_not_operable` | Sem efeitos duplicados |
| Origem inválida | `403 invalid_origin` | Sem mutação |
| Falha inesperada | `500 internal_error` | Sem SQL, stack, IDs alheios ou dados sensíveis |

### Protocolo de qualidade

Cada slice começa com teste red em seam público, implementa somente o necessário em DDD/Clean Architecture e termina verde no mesmo commit. Testes não acoplam DTOs a entidades e mocks nunca entram em módulos de produção. Integração usa PostgreSQL real e Fastify `inject()`; UI usa Playwright para somente jornadas críticas.

Todo slice executa testes focados, integração quando atravessar banco/BFF/browser, lint, typecheck, arquitetura, build e exercício do runtime alterado. Depois aplica `code-simplifier`, confirma o limite de 500 linhas produtivas, atualiza `docs/prd_progress.json` e `docs/F03-gestao-e-publicacao-de-eventos/implementation-progress.md`, cria commit Conventional Commit com hooks e aguarda revisão `code-review` Standards/Spec. O `evaluator` final roda em contexto separado; somente ele concede o veredito do contrato.
