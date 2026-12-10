# Evidência F06 fase 5 — step 18

## Execução

```text
npx playwright test tests/e2e/partner-api.e2e.spec.ts
```

- Data: 2026-12-10
- Resultado: 7/7 testes verdes
- Duração: 9,0 s
- Runtime: Fastify, PostgreSQL e worker reais; a falha sanitizada usa um
  Fastify adicional em socket real com injeção limitada ao boundary de teste

## Jornadas observadas

| Jornada | Evidência |
|---|---|
| Catálogo | `lists only publishable events with the partner contract`: a listagem devolve somente campos públicos e eventos publicáveis |
| Compra e estado | `purchases pending and observes the worker confirmation`: a compra retorna exatamente `202/ticketId/code/pending`; a consulta imediata devolve `pending`; o worker real converte para `confirmed` sem mudar ID/código |
| Cross-canal | `reads a ticket originally created by the web channel`: a consulta do ingresso web retorna os mesmos cinco campos |
| Precedência | chave ausente/inválida domina parser e recurso nas três rotas; com chave, JSON inválido produz `422` antes do ID inexistente e body válido produz `404 event_not_available` |
| Sanitização | `sanitizes an injected internal failure over a real Fastify socket`: a falha controlada produz somente `500 {"error":"internal_error"}` e log correlacionado sem chave, cartão, e-mail, URL, stack ou credencial |

## Gates

- `npm run gates`: verde.
- Integração: 76/76.
- E2E completo: 45/45, incluindo os 7 casos F06.
- Lint, typecheck, build, arquitetura, dependências, scan de segredos e
  smoke/runtime: verdes.
- `git diff --check`: verde.

Nenhuma mudança produtiva foi necessária: a evidência acrescenta o seam E2E
independente solicitado pelo step 18 sobre o boundary já entregue nas fases
anteriores. A revisão pós-commit removeu inspeções Prisma diretas, separou as
jornadas por comportamento e ampliou o verificador de sanitização para padrões
de SQL, URL e e-mail.
