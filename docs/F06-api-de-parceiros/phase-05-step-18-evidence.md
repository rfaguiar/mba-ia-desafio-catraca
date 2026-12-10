# Evidência F06 fase 5 — step 18

## Execução

```text
npx playwright test tests/e2e/partner-api.e2e.spec.ts
```

- Data: 2026-12-10
- Resultado: 7/7 testes verdes
- Duração: 7,5 s
- Runtime: Fastify, PostgreSQL e worker reais; a falha sanitizada usa o mesmo
  handler/use case/query de produção em socket real e indisponibiliza a tabela
  somente durante o cenário, com restauração no `finally`

## Jornadas observadas

| Jornada | Evidência |
|---|---|
| Catálogo | `lists only publishable events with the partner contract`: a listagem devolve somente campos públicos e eventos publicáveis |
| Compra e estado | `purchases pending and observes the worker confirmation`: a compra retorna exatamente `202/ticketId/code/pending`; um trigger local adia o job, permitindo observar `pending` antes do oráculo persistido; depois a alteração de `availableAt` libera o worker real, que converte para `confirmed` sem mudar ID/código |
| Cross-canal | `reads a ticket originally created by the web channel`: a consulta do ingresso web retorna os mesmos cinco campos |
| Precedência | chave ausente/inválida domina parser e recurso nas três rotas; com chave, JSON inválido produz `422` antes do ID inexistente e body válido produz `404 event_not_available` |
| Sanitização | `sanitizes an injected internal failure over a real Fastify socket`: a falha controlada produz somente `500 {"error":"internal_error"}` e log correlacionado sem chave, cartão, e-mail, URL literal ou percent-encoded, stack, SQL ou credencial |

## Gates

- `npm run gates`: verde.
- Integração: 76/76.
- E2E completo: 45/45, incluindo os 7 casos F06.
- Lint, typecheck, build, arquitetura, dependências, scan de segredos e
  smoke/runtime: verdes.
- `git diff --check`: verde.

Nenhuma mudança produtiva foi necessária: a evidência acrescenta o seam E2E
independente solicitado pelo step 18 sobre o boundary já entregue nas fases
anteriores. As duas revisões pós-commit separaram as jornadas, restringiram o
PostgreSQL ao oráculo de efeitos persistidos explicitamente exigido pelo
contrato e trocaram o colaborador mockado por falha Prisma real através do
handler, caso de uso e query de produção.

O PR #31 acrescentou duas verificações finais: o job é retido por trigger antes
da observação HTTP `pending`, depois liberado para a mesma transição real do
worker; e o teste de sanitização inclui a forma percent-encoded da URL enviada.
O `try/finally` cobre inclusive falhas parciais na criação da função/trigger,
preservando o isolamento do banco.
