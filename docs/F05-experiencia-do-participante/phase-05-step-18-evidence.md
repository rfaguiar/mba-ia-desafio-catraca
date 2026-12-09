# Evidência F05 fase 5 — step 18

## Execução

```text
npx playwright test tests/e2e/participant-storefront.e2e.spec.ts tests/e2e/ticket-purchase.e2e.spec.ts
```

- Data: 2026-12-09
- Resultado: 13/13 testes verdes
- Duração: 26,9 s
- Runtime: navegador Playwright, web/BFF, Fastify, PostgreSQL e worker reais

## Jornadas observadas

| Jornada | Casos Playwright observados |
|---|---|
| Visitante e catálogo | `returns the visitor to the chosen event after authentication`: somente o evento publicado fica no DOM, o destino seguro é preservado, login/cadastro concluem e nenhuma requisição de compra é emitida. |
| Compra `0001` | `purchases a pending ticket and recovers its confirmed state on reload`: o POST real retorna `202`, o primeiro card exibe **Pendente**, o cartão completo desaparece do DOM e o registro real é criado. |
| Sold out | `shows the exact sold-out message without a purchase action` e `converges a purchase race to the sold-out state`: snapshot zerado e `409 {"error":"sold_out"}` exibem exatamente **Ingressos esgotados**, sem CTA ou confirmação parcial. |
| Falha sem estado fabricado | `does not fabricate a ticket when the purchase response is lost`, `cleans an invalid card without partial confirmation`, `redirects an expired session to safe authentication`, `removes an event that becomes unavailable during purchase` e `keeps concurrent purchase recovery unresolved` mantêm estado local honesto e orientação para observar a fonte persistida. |
| Isolamento de recuperação | `keeps owned recovery when accounts share the browser` e `redirects when the session expires during recovery` preservam a posse pelo cookie e impedem recuperação visual entre contas. |

O caso de compra continua até observar o worker em 5 segundos, mas essa parte é
incidental ao boundary 18. A aceitação canônica de reload, identidade do código e
estado persistido será registrada no step 19.

Nenhuma mudança produtiva foi necessária neste boundary; a evidência confirma
os seams públicos já implementados pelos steps 9–12 e 17.
