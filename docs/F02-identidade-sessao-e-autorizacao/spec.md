# Especificação Técnica: Identidade, sessão e autorização

## 1. Visão Geral Técnica

### O que

F02 entrega identidade de participante, autenticação, sessões opacas persistidas e autorização por papel e propriedade. A implementação conecta o cadastro e o login do browser ao BFF same-origin do Next.js, encaminha os cookies somente no servidor, resolve a identidade no Fastify e expõe contratos reutilizáveis para as features que dependerão da sessão.

Os participantes podem cadastrar-se e iniciar sessão; organizadores usam somente as contas fornecidas pela seed de F01. Visitantes permanecem sem identidade e não recebem dados protegidos.

### Por quê

Sessões precisam ser a fonte única de identidade para fluxos web posteriores, sem colocar tokens em JavaScript, duplicar autenticação no BFF ou confiar em papel informado pelo cliente. A autorização de eventos precisa rejeitar acesso cruzado antes que uma feature consumidora carregue ou renderize dados, e deve admitir verificação isolada mesmo enquanto F03 ainda não está implementada.

### Escopo

**Incluído:**

- Cadastro de participante com nome, e-mail único e senha.
- Hash adaptativo de senha e comparação segura, sem persistir ou expor a senha em texto puro.
- Login e logout de participantes e organizadores.
- Sessões opacas, persistidas, expiradas e revogáveis, transportadas por cookie `HttpOnly`.
- Perfil autenticado com papel controlado pelo servidor.
- Middleware de autenticação no Fastify e autenticação/autorização no BFF.
- Regra de acesso por `role` e por proprietário do recurso.
- Páginas e formulários de cadastro, login e logout.
- Shell inicial de área do organizador, com listagem e URL de recurso protegidas por política F02.
- Probe de autorização F02-scoped, habilitado somente em teste/desenvolvimento e sustentado por fixture estática, para verificar a integração sem exigir a entidade de evento de F03.
- BFF same-origin com `Origin` validado para operações que alteram estado.
- Migração Prisma para sessões e índices/constraints PostgreSQL 16.
- TDD, testes unitários, integração Fastify/Prisma/BFF e E2E Playwright.

**Fora do escopo:**

- Cadastro de organizador.
- Entidades, criação, edição, publicação e listagem real de eventos de F03.
- Compra, ingresso, gateway e APIs de parceiro.
- Recuperação de senha, MFA, verificação de e-mail, OAuth, contas federadas e SSO.
- Rate limit distribuído, detecção de fraude ou observabilidade de produção.
- Atualização em tempo real.

### Complexidade e rastreabilidade

F02 é **complexa** por atravessar domínio, persistência, Fastify, BFF, cookies, formulários, E2E e uma política consumida por várias features. O escopo completo é assumido porque o PRD não divide `Core Scope` e `Full Scope additions`.

`Consumes` determina a dependência exclusiva de F01 para banco, seed, configuração e HTTP. `Provides` define os limites de identidade, sessão e autorização. `Capabilities` informa as regras de domínio e transporte; `Experience` informa fluxos e neutralidade das falhas; `Error Handling` define a resposta a duplicidade, credencial inválida, sessão inválida e tentativa de alterar papel. A aceitação funcional vem da seção 9 do PRD e o único critério cross-feature atribuído neste triple é a integração F01 → F02.

## 2. Impacto de Arquitetura

### Diagrama de contexto

```mermaid
flowchart LR
    V["Visitante ou usuário"] --> W["apps/web - Next.js"]
    W --> BFF["BFF same-origin"]
    BFF --> API["apps/backend - Fastify"]
    API --> MW["Middleware de sessão"]
    MW --> UC["Use cases de identidade"]
    UC --> DOM["Domain de identidade e sessão"]
    API --> REPO["Adaptadores Prisma"]
    REPO --> PG[("PostgreSQL 16")]
    W --> COOKIE["Cookie HttpOnly no browser"]
    DOM --> POLICY["Política papel + proprietário"]
    CONSUMERS["F03, F05, F07 e F08"] --> POLICY
    CONSUMERS --> MW
```

### Fronteiras e fluxo de dependências

O frontend cliente nunca lê o cookie nem armazena o token de sessão em estado, `localStorage`, `sessionStorage` ou variável pública. Uma Route Handler server-side recebe o pedido do browser na origem web, valida que a operação é same-origin, encaminha o cookie ao Fastify e devolve `Set-Cookie` e corpo sem expor a URL interna.

No backend, entidades e VOs de identidade, sessão e propriedade ficam em `domain/`; casos de uso dependem somente das portas de domínio; handlers validam shape e chamam casos de uso; adaptadores Prisma, cookies e Fastify ficam em `infra/`; `main.ts` realiza a composição. A autenticação ocorre na fronteira HTTP. A autorização depende do estado do recurso e ocorre nos casos de uso ou em uma porta de autorização chamada por eles, nunca por confiança no payload.

O token opaco bruto existe somente no cookie de resposta/entrada e em memória durante sua criação e hash. PostgreSQL armazena somente o hash de token, o usuário e o ciclo de vida da sessão. A expiração é verificada em consulta autenticada e em toda requisição protegida.

### Componentes afetados

| Área | Componente | Impacto |
|---|---|---|
| Identidade | Cadastro, login e perfil | Modela participante, papel e credenciais |
| Sessão | Emissão, resolução, expiração e revogação | Mantém autenticação opaca e persistida |
| Autorização | Papel e propriedade | Permite o acesso somente aos recursos próprios |
| Fastify | Middleware, handlers, schemas e rotas | Expõe autenticação e políticas sem conhecimento do banco |
| Prisma/PostgreSQL | Usuários e sessões | Adiciona persistência segura, constraints e índices |
| Next.js | Páginas, ações de formulário e BFF | Mantém origem única e fronteira Server/Client estreita |
| Fixtures/testes | Contas, recursos autorizáveis e mocks | Permite exercício sem implementar F03 |
| Composition | `apps/backend/src/main.ts` | Liga adaptadores reais, políticas e serviços |

## 3. Decisões Técnicas e Assumptions

| Decisão | Abordagem escolhida | Alternativa considerada | Trade-off aceito |
|---|---|---|---|
| Formato da sessão | Token aleatório opaco; somente hash SHA-256 no banco | JWT assinado | Revogação e expiração imediatas sem duplicar estado no token |
| Transporte | Cookie `HttpOnly`, `SameSite=Lax`, `Path=/`; `Secure` fora de HTTP local | Token no corpo ou armazenamento web | O browser não acessa o token; cookies exigem defesa CSRF |
| Hash de senha | Argon2id com parâmetros de produção explícitos e adaptáveis | bcrypt ou scrypt | Dependência nativa moderada em troca de recomendação atual |
| Normalização de e-mail | `trim` + lowercase e unicidade case-insensitive | Comparação sensível a caixa | Uma identidade canônica evita contas duplicadas |
| Identidade | `role` vem exclusivamente da linha persistida/seed; payload de cadastro fixa participante | `role` recebido e filtrado | Não há promoção de papel pelo cliente |
| Autorização | Regra composta `role=organizer && actorId=ownerId` em caso de uso | Filtro somente na query ou somente na UI | Consulta defensiva mais resposta neutra; maior cobertura entre camadas |
| Resposta de acesso alheio | `404` com corpo `{"error":"not_found"}` para organização | `403` detalhado | Não revela existência, nome ou números do recurso |
| BFF | Route Handler de servidor, repasse estrito de headers/cookie | Chamada browser direta ao Fastify ou proxy externo | Menos infraestrutura, exige allowlist e não encaminhar headers sensíveis |
| CSRF | Validação de `Origin` para login, cadastro, logout e demais mutações same-origin | Token CSRF duplicado | Adequado ao BFF same-origin e `SameSite=Lax`; exige configuração de origem |
| Princípio de UI | Server Components para sessão inicial; Client Components mínimos para formulários | Toda página cliente | Menor bundle e token mantido no servidor |
| Preparation Pattern | Recursos A/B em fixture estática e probe fechado por `F02_AUTHZ_PROBE_ENABLED` | Dependência antecipada de F03 | O contrato de F02 é exercitável sem simular F03 |

### Assumptions

1. Esta execução é de planejamento; F01 e seu triple são o contrato planejado, mas nenhum manifest/script de produto está implementado. F02 deve consumir essas convenções sem afirmar que o código já existe.
2. A release planejada do Prisma deve ser exatamente a versão 8 fixada por F01; esta spec não assume uma versão menor específica antes da implementação de F01.
3. São adotados nome de 2 a 120 caracteres, senha de 8 a 128 caracteres e e-mail RFC razoável de até 320 caracteres. Essas regras são shape mínimo e podem ser endurecidas por futuras regras documentadas, não relaxadas silenciosamente.
4. O cookie será chamado `catraca_session`; o TTL padrão será 604800 segundos (7 dias), configurável. Sliding renewal não faz parte de F02.
5. A expiração é absoluta a partir da criação; logout e rotação após autenticação invalida a sessão anterior. Login bem-sucedido cria uma nova sessão.
6. A resposta pública nunca inclui `passwordHash`, `tokenHash`, identificador do token ou dados privados de outro recurso.
7. As contas da seed de F01 são `organizer-a@catraca.local`, `organizer-b@catraca.local` e `participant@catraca.local`. F02 não redefine credenciais; reutiliza as convenções planejadas.
8. Estado persistente seguirá `apps/backend/prisma/seed.ts`; fixtures estáticas viverão em `tests/fixtures/`; configuração de teste em `.env.test`; mocks em `tests/mocks/`, conforme F01.
9. Como não há manifests/scripts de produto, `## Quality gates` é omitido do contrato. O plano exige descobrir e executar os scripts oficiais quando F01 estiver implementado.
10. O BFF e o web compartilham a origem pública. A URL do Fastify permanece somente em variável de servidor.
11. O probe de autorização e seus recursos estáticos existem somente para provar o contrato F02 e para servir como test seam; não são produto de eventos e são desabilitados em produção.
12. Nenhum critério de integração de F02 com F03–F08 é antecipado neste contrato. Somente a integração F01 → F02, atribuída a este ownership, entra no manifest.

## 4. Visão de Componentes

### Banco, seed e configuração

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/backend/prisma/schema.prisma` | Modificado | Modelo de identidade/sessão | Evoluir usuário de F01 e definir sessões e relações |
| `apps/backend/prisma/migrations/<timestamp>_identity_sessions/migration.sql` | Novo | Migração PostgreSQL | Criar sessões, constraints, índices e normalização da identidade |
| `apps/backend/prisma/seed.ts` | Modificado | Estado reproduzível | Preservar upserts e contas de organizador/participante |
| `apps/backend/src/config/env.ts` | Modificado | Configuração | Validar TTL, cookie, custo Argon2id, origem e flag do probe |
| `.env.example` | Modificado | Configuração documentada | Declarar defaults locais sem segredo |
| `.env.test` | Modificado | Configuração de testes | Habilitar origem/cookie/probe determinísticos |

### Domínio e casos de uso

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/backend/src/domain/identity/email.vo.ts` | Novo | E-mail | Normalizar e validar formato |
| `apps/backend/src/domain/identity/password.vo.ts` | Novo | Senha | Validar política antes do hash |
| `apps/backend/src/domain/identity/password-hasher.gateway.ts` | Novo | Porta de senha | Abstrair hash adaptativo e comparação |
| `apps/backend/src/domain/identity/user-id.vo.ts` | Novo | Identificador tipado | Impedir troca de IDs entre agregados |
| `apps/backend/src/domain/identity/user.entity.ts` | Novo | Agregado de usuário | Recriar conta, papel e estado confiáveis |
| `apps/backend/src/domain/identity/user.repository.ts` | Novo | Escrita de usuário | Buscar por e-mail, carregar por ID e salvar |
| `apps/backend/src/domain/identity/role.ts` | Novo | Papel | Limitar papéis do domínio |
| `apps/backend/src/domain/identity/errors.ts` | Novo | Erros | Duplicidade, credencial e papel inválidos |
| `apps/backend/src/domain/session/session-id.vo.ts` | Novo | ID de sessão | Identificador persistido |
| `apps/backend/src/domain/session/session.entity.ts` | Novo | Sessão | Criar, verificar expiração e revogar |
| `apps/backend/src/domain/session/session.repository.ts` | Novo | Escrita de sessão | Buscar por hash, salvar e revogar |
| `apps/backend/src/domain/session/session-token.gateway.ts` | Novo | Token opaco | Gerar token e derivar hash sem expor detalhe |
| `apps/backend/src/domain/session/errors.ts` | Novo | Erros de sessão | Sessão ausente, inválida ou expirada |
| `apps/backend/src/domain/authorization/identity.principal.ts` | Novo | Principal | Representar identidade e papel confiáveis |
| `apps/backend/src/domain/authorization/event-ownership.authorizer.ts` | Novo | Porta de propriedade | Decidir papel + proprietário sem carregar framework |
| `apps/backend/src/domain/authorization/errors.ts` | Novo | Erros de acesso | Recusar acesso sem revelar recurso |
| `apps/backend/src/usecase/identity/register-participant.usecase.ts` | Novo | Cadastro | Criar participante, hashear e iniciar sessão |
| `apps/backend/src/usecase/identity/register-participant.dto.ts` | Novo | Contrato do cadastro | Entrada/saída serializável |
| `apps/backend/src/usecase/identity/authenticate.usecase.ts` | Novo | Login | Comparar senha genericamente e emitir sessão |
| `apps/backend/src/usecase/identity/authenticate.dto.ts` | Novo | Contrato do login | Entrada/saída serializável |
| `apps/backend/src/usecase/session/resolve-session.usecase.ts` | Novo | Resolução | Validar token, expiração, revogação e usuário |
| `apps/backend/src/usecase/session/resolve-session.dto.ts` | Novo | Identidade de saída | Forma pública sem hash/token |
| `apps/backend/src/usecase/session/revoke-session.usecase.ts` | Novo | Logout | Revogar a sessão corrente |
| `apps/backend/src/usecase/authorization/authorize-event-owner.usecase.ts` | Novo | Propriedade | Aplicar papel e igualdade do proprietário |
| `apps/backend/src/usecase/authorization/authorize-event-owner.dto.ts` | Novo | Contrato de autorização | Receber ator e proprietário confiáveis |

### Infraestrutura e HTTP

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/backend/src/infra/gateway/argon2-password.gateway.ts` | Novo | Adapter Argon2id | Hash e comparação de senha com limites |
| `apps/backend/src/infra/gateway/crypto-session-token.gateway.ts` | Novo | Adapter de token | Entropia, hash SHA-256 e timing seguro |
| `apps/backend/src/infra/repository/identity/user.prisma-repository.ts` | Novo | Usuários | Mapear entidade, normalização e unicidade |
| `apps/backend/src/infra/repository/identity/user.mapper.ts` | Novo | Mapper | Converter Prisma row e agregado |
| `apps/backend/src/infra/repository/session/session.prisma-repository.ts` | Novo | Sessões | Persistir hash, expiração e revogação |
| `apps/backend/src/infra/repository/session/session.mapper.ts` | Novo | Mapper | Converter sessão e row |
| `apps/backend/src/infra/http/middleware/auth.ts` | Modificado | Autenticação | Ler cookie, resolver principal e preencher request |
| `apps/backend/src/infra/http/middleware/same-origin.ts` | Novo | CSRF | Validar `Origin` das mutações web |
| `apps/backend/src/infra/http/identity/register-participant.handler.ts` | Novo | Cadastro HTTP | Validar shape e mapear saída/cookie |
| `apps/backend/src/infra/http/identity/authenticate.handler.ts` | Novo | Login HTTP | Validar e emitir resposta genérica |
| `apps/backend/src/infra/http/identity/get-session.handler.ts` | Novo | Perfil | Devolver identidade autenticada |
| `apps/backend/src/infra/http/identity/revoke-session.handler.ts` | Novo | Logout HTTP | Revogar e expirar cookie |
| `apps/backend/src/infra/http/identity/identity.routes.ts` | Novo | Rotas | Registrar o boundary público de identidade |
| `apps/backend/src/infra/http/authorization/f02-authorization-probe.handler.ts` | Novo | Probe F02 | Expor recursos estáticos apenas em teste/desenvolvimento |
| `apps/backend/src/infra/http/authorization/authorization-probe.routes.ts` | Novo | Rotas de probe | Registrar listagem e URL direta protegidas |
| `apps/backend/src/infra/http/cookies/session-cookie.ts` | Novo | Cookie | Centralizar nome, atributos e expiração |
| `apps/backend/src/infra/http/error-handler.ts` | Modificado | Erros | Mapear acesso, duplicidade, autenticação e CSRF |
| `apps/backend/src/infra/http/index.ts` | Modificado | Registro | Acoplar rotas ao composition root |
| `apps/backend/src/main.ts` | Modificado | Composition root | Instanciar adapters, use cases e middleware |

### Next.js e BFF

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `apps/web/app/api/[...path]/route.ts` | Modificado | BFF | Encaminhar cookie e `Origin`; ocultar URL do backend |
| `apps/web/lib/backend.ts` | Modificado | Cliente server-side | Resolver backend e permitir cabeçalhos estritos |
| `apps/web/lib/session.ts` | Novo | Sessão server-side | Consultar `/api/auth/session` e não expor token |
| `apps/web/app/register/page.tsx` | Novo | Cadastro | Renderizar formulário e regras visíveis |
| `apps/web/app/login/page.tsx` | Novo | Login | Renderizar login genérico e retorno seguro |
| `apps/web/app/register/register-form.tsx` | Novo | Client Component | Submeter campos e manter dados não sensíveis |
| `apps/web/app/login/login-form.tsx` | Novo | Client Component | Submeter e mostrar erro genérico |
| `apps/web/components/logout-button.tsx` | Novo | Client Component | Acionar logout e atualizar navegação |
| `apps/web/app/organizer/page.tsx` | Novo | Área organizador | Shell protegido e listagem do probe até F03 |
| `apps/web/app/organizer/events/[eventId]/page.tsx` | Novo | URL protegida | Não revelar dados alheios |
| `apps/web/app/organizer/organizer-layout.tsx` | Novo | Shell | Exigir principal organizador |
| `apps/web/lib/navigation.ts` | Novo | Redirecionamentos | Validar retorno local e evitar open redirects |

### Fixtures e testes

| Caminho | Novo/Modificado | Propósito | Responsabilidades principais |
|---|---|---|---|
| `tests/fixtures/f02/authorization-resources.json` | Novo | Fixture estática | Mapear IDs neutros a organizadores A/B sem entidade F03 |
| `tests/mocks/password-hasher.mock.ts` | Novo | Isolamento de hash | Tornar testes unitários determinísticos sem mock em produção |
| `apps/backend/src/usecase/identity/register-participant.usecase.spec.ts` | Novo | TDD de cadastro | Cobrir participante, duplicidade e hash |
| `apps/backend/src/usecase/identity/authenticate.usecase.spec.ts` | Novo | TDD de login | Cobrir identidade genérica |
| `apps/backend/src/usecase/session/resolve-session.usecase.spec.ts` | Novo | TDD de sessão | Cobrir token válido, expirado e revogado |
| `apps/backend/src/usecase/authorization/authorize-event-owner.usecase.spec.ts` | Novo | TDD de propriedade | Cobrir próprio, alheio, participante e visitante |
| `tests/integration/auth-api.spec.ts` | Novo | Integração HTTP | Exercitar cadastro, login, sessão e logout |
| `tests/integration/session-persistence.spec.ts` | Novo | Integração Prisma | Exercitar expiração, revogação e hash opaco |
| `tests/integration/authorization-api.spec.ts` | Novo | Integração de acesso | Exercitar listagem e URL neutras |
| `tests/integration/bff-session.spec.ts` | Novo | Integração BFF | Exercitar repasse de cookie e encapsulamento |
| `tests/e2e/identity-flow.e2e.spec.ts` | Novo | E2E identidade | Exercitar browser, erros e persistência de sessão |
| `tests/e2e/authorization-flow.e2e.spec.ts` | Novo | E2E autorização | Exercitar organizadores, participante e visitante |

## 5. Contratos de API, UI e Serviço

### Convenções

- JSON usa `application/json`.
- Mutação web exige `Origin` permitido; origem ausente não é aceita pelo boundary browser.
- Erros têm formato JSON mínimo `{"error":"codigo_estavel"}`; erros de formulário podem acrescentar `fields` sem vazar detalhes internos.
- Senhas, tokens, hashes, `DATABASE_URL`, stack e SQL nunca aparecem em resposta ou log.
- Papel nunca é aceito de body, query, cookie cliente ou parâmetro de rota.
- O BFF encaminha `Cookie`, `Origin`, `Content-Type` e método permitidos; `Set-Cookie` retorna ao browser, marcado `HttpOnly`.

### `POST /api/auth/register`

- **Autenticação:** nenhuma.
- **Resposta de sucesso:** `201`.

| Campo | Tipo | Obrigatório | Validação |
|---|---|---:|---|
| `name` | string | sim | 2–120 caracteres após trim |
| `email` | string | sim | e-mail válido, até 320, normalizado |
| `password` | string | sim | 8–128 caracteres; transmitida somente por HTTPS/localhost |

```json
{
  "name": "Ana Silva",
  "email": "ana@example.com",
  "password": "SenhaSegura123"
}
```

```json
{
  "user": {
    "id": "usr_01HXYZ",
    "name": "Ana Silva",
    "email": "ana@example.com",
    "role": "participant"
  }
}
```

O header `Set-Cookie` cria a sessão nova. Erros:

| Código | HTTP | Condição |
|---|---:|---|
| `invalid_request` | 422 | Shape/campo inválido |
| `email_taken` | 409 | E-mail já existe após normalização |
| `invalid_origin` | 403 | Mutação fora da origem |
| `internal_error` | 500 | Falha inesperada sanitizada |

### `POST /api/auth/login`

- **Autenticação:** nenhuma.
- **Resposta de sucesso:** `200`.

```json
{
  "email": "ana@example.com",
  "password": "SenhaSegura123"
}
```

```json
{
  "user": {
    "id": "usr_01HXYZ",
    "name": "Ana Silva",
    "email": "ana@example.com",
    "role": "participant"
  }
}
```

Erro para usuário inexistente ou senha incorreta: `401 {"error":"invalid_credentials"}`. A mensagem da UI é genérica: **E-mail ou senha inválidos**. Nenhum ramo revela se o e-mail existe e o tempo de comparação deve usar hash fictício/dummy quando o usuário não existe.

### `GET /api/auth/session`

- **Autenticação:** cookie de sessão válido.
- **Resposta de sucesso:** `200`.

```json
{
  "user": {
    "id": "usr_01HXYZ",
    "name": "Ana Silva",
    "email": "ana@example.com",
    "role": "participant"
  }
}
```

Sem sessão, inválida, revogada ou expirada: `401 {"error":"unauthenticated"}`.

### `POST /api/auth/logout`

- **Autenticação:** sessão válida.
- **Resposta de sucesso:** `204`, sem corpo.

O servidor revoga a sessão corrente e devolve `Set-Cookie` com valor vazio, `Max-Age=0` e mesmos atributos de path. Sessão inválida também resulta em revogação local do cookie, com resposta idempotente `204`; origem inválida permanece `403`.

### Contrato de serviço consumido por features posteriores

`ResolveSessionUseCase` recebe token opaco do boundary e devolve principal com ID, nome, e-mail e papel. Nunca devolve token, hash ou senha. `AuthorizeEventOwnerUseCase` recebe principal e `ownerId` recuperado por uma fonte confiável; permite somente `role=organizer` e igualdade de IDs, rejeitando visitante, participante ou proprietário diferente. Os consumidores futuros não recebem permissão por payload.

### Probe F02 de autorização

Ativo somente quando `F02_AUTHZ_PROBE_ENABLED=true`:

- `GET /api/f02/authorization/events` devolve somente recursos da fixture cujo `ownerId` coincide com o organizador autenticado.
- `GET /api/f02/authorization/events/:eventId` devolve `200` para proprietário ou `404 {"error":"not_found"}` para recurso inexistente/alheio.
- Visitante e participante recebem `401`/`403` sem conteúdo dos recursos.
- Participante que envia papel em query/body não altera o papel persistido.

Esse boundary é explicitamente de preparação e de teste de F02. F03 substituirá a fonte fixture por eventos PostgreSQL sem redefinir a política.

### UI

- `/register`: mantém nome e e-mail após erro; nunca mantém senha; após sucesso, segue para destino local ou `/`.
- `/login`: usa mensagem genérica, preserva e-mail em falha e aceita destino local validado.
- botão de logout: invalidates sessão corrente antes de redirecionar para `/login` ou `/`.
- `/organizer`: permite apenas organizador e mostra somente seus recursos do probe enquanto F03 não existe.
- `/organizer/events/:eventId`: organizador proprietário vê conteúdo do recurso; visitante/participante são direcionados ao login; organizador alheio recebe página neutra que contém no máximo o ID da própria URL.

## 6. Modelo de Dados

### Evolução de `users`

F01 já planeja a tabela `users`. F02 preserva suas contas seedadas e formaliza o uso de:

| Coluna | Tipo | Nulo | Default | Descrição |
|---|---|---:|---|---|
| `id` | UUID | não | gerado no domínio | Identificador opaco |
| `name` | `varchar(120)` | não | — | Nome exibível |
| `email` | `varchar(320)` | não | — | E-mail normalizado em lowercase |
| `password_hash` | text | não | — | Hash Argon2id |
| `role` | `varchar(20)` | não | — | `organizer` ou `participant` |
| `created_at` | timestamptz | não | `now()` | Criação |
| `updated_at` | timestamptz | não | `now()` | Última atualização |

| Índice/constraint | Tipo | Definição | Propósito |
|---|---|---|---|
| `pk_users` | PRIMARY KEY | `id` | Identidade |
| `uq_users_email_normalized` | UNIQUE btree | `lower(email)` ou coluna já normalizada | E-mail único |
| `ck_users_role` | CHECK | `role IN ('organizer','participant')` | Impedir papéis arbitrários |
| `ck_users_email_not_empty` | CHECK | `length(trim(email)) > 0` | Integridade mínima |

### Tabela `sessions`

| Coluna | Tipo | Nulo | Default | Descrição |
|---|---|---:|---|---|
| `id` | UUID | não | gerado no domínio | ID interno da sessão |
| `user_id` | UUID | não | — | Dono autenticado |
| `token_hash` | `char(64)` | não | — | SHA-256 hexadecimal do token opaco |
| `expires_at` | timestamptz | não | — | Expiração absoluta |
| `revoked_at` | timestamptz | sim | null | Revogação pelo logout/rotação |
| `created_at` | timestamptz | não | `now()` | Criação |

| Índice/constraint | Tipo | Definição | Propósito |
|---|---|---|---|
| `pk_sessions` | PRIMARY KEY | `id` | Identidade interna |
| `fk_sessions_user` | FOREIGN KEY | `user_id REFERENCES users(id) ON DELETE CASCADE` | Remover sessões com a conta |
| `uq_sessions_token_hash` | UNIQUE btree | `token_hash` | Lookup opaco sem colisão |
| `ix_sessions_user_created` | btree | `(user_id, created_at DESC)` | Administração e diagnóstico |
| `ix_sessions_active_expiry` | btree parcial | `(expires_at) WHERE revoked_at IS NULL` | Resolver/limpar sessões ativas |
| `ck_sessions_expiry_after_creation` | CHECK | `expires_at > created_at` | Ciclo de vida válido |

O hash do token é derivado pelo gateway criptográfico. Nenhuma coluna guarda o token bruto e nenhum log consulta `token_hash` como valor.

### Migração e transações

A migração adiciona `sessions` e garante que as constraints da tabela `users` aceitem as três contas de F01 sem reexecutar dados destrutivos. Cadastro e criação de sessão ocorrem na mesma transação: uma falha na sessão não deixa conta parcialmente criada. Logout atualiza `revoked_at` condicionalmente; repetição não duplica efeito.

Login cria sessão somente depois da comparação de senha bem-sucedida. Sessões são resolvidas por `token_hash` com filtro de expiração/revogação; remoções e consultas permanecem curtas para aproveitar os índices previstos.

## 7. Estratégia de Testes

### Seams públicos

1. Casos de uso de cadastro/autenticação/sessão, observados por saídas e fakes nas portas públicas.
2. API Fastify via `inject()` para status, corpo, cookie, idempotência e erros.
3. Prisma/PostgreSQL real para hash, constraints, expiração e revogação.
4. BFF e Next.js Route Handlers para origem, cookie `HttpOnly` e ausência de URL interna.
5. Serviço de autorização consumido por F03/F05/F07/F08.
6. Playwright para formulários, redirecionamentos, logout e acesso não autorizado.

### Unitários e domínio

| Arquivo | Funções/casos | Assertivas |
|---|---|---|
| `register-participant.usecase.spec.ts` | `registers participant and creates session`; `rejects normalized duplicate email`; `never accepts organizer role from input` | Conta participante, saída pública, hash e falha atômica |
| `authenticate.usecase.spec.ts` | `authenticates organizer from seed`; `authenticates participant`; `returns same error for unknown email and wrong password` | Principal correto, mensagem uniforme e nova sessão |
| `resolve-session.usecase.spec.ts` | `resolves active session`; `rejects expired session`; `rejects revoked session`; `rejects unknown token` | Principal ou erro sem vazar token |
| `authorize-event-owner.usecase.spec.ts` | `allows owner`; `denies foreign organizer`; `denies participant`; `denies visitor` | Decisão booleana/erro neutro |
| `email.vo.spec.ts` | `normalizes valid email`; `rejects malformed and oversized email` | Canonicalização e limite |
| `password.vo.spec.ts` | `accepts valid boundaries`; `rejects short and oversized password` | Política de senha antes do hash |

### Integração

| Arquivo | Funções/casos | Assertivas |
|---|---|---|
| `tests/integration/auth-api.spec.ts` | `registers and sets HttpOnly cookie`; `rejects duplicate email`; `logs in with generic failure`; `logs out idempotently` | Status, `Set-Cookie`, corpo e sessão |
| `tests/integration/session-persistence.spec.ts` | `stores only token hash`; `expires session`; `revokes current session`; `cascades on user removal` | Dados persistidos e constraints |
| `tests/integration/authorization-api.spec.ts` | `lists only own fixture resources`; `masks foreign direct URL`; `blocks participant and visitor` | Corpo neutro e nenhuma informação alheia |
| `tests/integration/origin-policy.spec.ts` | `accepts configured origin`; `rejects foreign origin on register/login/logout` | `403 invalid_origin` sem alteração |
| `tests/integration/bff-session.spec.ts` | `forwards cookie server-side`; `returns Set-Cookie`; `does not expose backend URL or token` | Headers, body e bundle/DOM observável |
| `tests/integration/seed-authentication.spec.ts` | `logs in each F01 seed account`; `keeps roles immutable` | Integração F01 → F02 sem configuração extra |

### E2E

| Arquivo | Cenário/função | Assertivas |
|---|---|---|
| `tests/e2e/identity-flow.e2e.spec.ts` | `registers participant and remains authenticated after reload` | Form, cookie `HttpOnly`, perfil e sessão persistente |
| `tests/e2e/identity-flow.e2e.spec.ts` | `preserves only non-sensitive fields on invalid registration` | Nome/e-mail mantidos; senha ausente |
| `tests/e2e/identity-flow.e2e.spec.ts` | `uses generic invalid-login message` | Mesmo texto para e-mail inexistente e senha errada |
| `tests/e2e/identity-flow.e2e.spec.ts` | `logs out and cannot access protected area again` | Revogação e navegação |
| `tests/e2e/authorization-flow.e2e.spec.ts` | `organizer sees only own resource` | Lista/URL sem dados do outro organizador |
| `tests/e2e/authorization-flow.e2e.spec.ts` | `participant and visitor cannot enter organizer area` | Redirecionamento/negação sem dados |

### Estratégia TDD, qualidade e runtime

Cada slice começa com teste comportamental red em um seam público, implementa o mínimo necessário em DDD/Clean Architecture e termina verde no mesmo commit. Não existe commit red. Mocks ficam apenas em testes; integração usa PostgreSQL 16, Prisma, Fastify `inject()` e BFF real. Playwright cobre somente jornadas críticas.

Todo slice executa testes focados, integração quando houver banco/HTTP/BFF, lint, typecheck, arquitetura, build e exercício de runtime do boundary alterado. Em seguida executa `code-simplifier`, confirma no máximo 500 linhas produtivas adicionadas/modificadas, atualiza `docs/prd_progress.json` e `implementation-progress.md`, cria commit convencional e aguarda revisão isolada Standards/Spec.

### Tratamento de erros e segurança

| Situação | Resposta | Proteção |
|---|---|---|
| E-mail duplicado | `409 email_taken` | Não altera a conta existente |
| Shape inválido | `422 invalid_request` | Falha antes da persistência |
| Login inválido | `401 invalid_credentials` | Mesma mensagem e custo comparável |
| Sessão ausente/expirada/revogada | `401 unauthenticated` | Sem principal parcial |
| Papel insuficiente | `403 forbidden` | Sem dados do recurso |
| Recurso alheio ou inexistente | `404 not_found` | Resposta neutra |
| `Origin` inválido | `403 invalid_origin` | Sem mudança de estado |
| Erro inesperado | `500 internal_error` | Sem senha, hash, token, SQL ou stack |
| Payload tenta papel/proprietário | Ignorar/campo inválido | Nenhuma elevação por entrada cliente |

