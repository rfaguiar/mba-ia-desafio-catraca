# Evidência F06 fase 5 — step 18

## Execução

```text
npx playwright test tests/e2e/partner-api.e2e.spec.ts
```

- Data: 2026-12-10
- Resultado: 3/3 testes verdes
- Duração: 8,7 s
- Runtime: Fastify, PostgreSQL e worker reais; a falha sanitizada usa um
  Fastify adicional em socket real com injeção limitada ao boundary de teste

## Jornadas observadas

| Jornada | Evidência |
|---|---|
| Catálogo e compra | `lists, purchases, observes the worker transition and reads any channel`: a listagem devolve somente campos públicos e eventos publicáveis; a compra retorna exatamente `202/ticketId/code/pending`, persiste ticket/job antes da resposta, normaliza o comprador, mantém `participantId=null` e não cria conta |
| Estado e cross-canal | a consulta imediata devolve `pending`; o worker real converte o ticket para `confirmed` sem mudar ID/código; a consulta do ingresso `web-ticket` retorna os mesmos cinco campos |
| Precedência | `authenticates before parsing and resolves valid precedence`: chave ausente/inválida domina parser e recurso nas três rotas; com chave, JSON inválido produz `422` antes do ID inexistente e body válido produz `404 event_not_available` |
| Sanitização | `sanitizes an injected internal failure over a real Fastify socket`: a falha controlada produz somente `500 {"error":"internal_error"}` e log correlacionado sem chave, cartão, e-mail, URL, stack ou credencial |

## Gates

- `npm run gates`: verde.
- Integração: 76/76.
- E2E completo: 41/41, incluindo os 3 casos F06.
- Lint, typecheck, build, arquitetura, dependências, scan de segredos e
  smoke/runtime: verdes.
- `git diff --check`: verde.

Nenhuma mudança produtiva foi necessária: a evidência acrescenta o seam E2E
independente solicitado pelo step 18 sobre o boundary já entregue nas fases
anteriores.
