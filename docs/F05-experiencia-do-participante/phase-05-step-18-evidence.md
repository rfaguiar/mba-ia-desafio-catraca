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

O caso de compra continua até observar o worker em 5 segundos, e os arquivos
também exercitam regressões de rede/isolamento. Essas observações são
incidentais ao boundary 18; a aceitação canônica de reload, identidade do
código, falha de rede e isolamento será registrada no step 19.

Os 13 casos executados foram:

1. `returns the visitor to the chosen event after authentication`;
2. `purchases a pending ticket and recovers its confirmed state on reload`;
3. `cleans an invalid card without partial confirmation`;
4. `keeps purchase independent from optional reconciliation`;
5. `redirects an expired session to safe authentication`;
6. `removes an event that becomes unavailable during purchase`;
7. `allows another purchase after a declined ticket is reloaded`;
8. `keeps owned recovery when accounts share the browser`;
9. `shows the exact sold-out message without a purchase action`;
10. `converges a purchase race to the sold-out state`;
11. `does not fabricate a ticket when the purchase response is lost`;
12. `redirects when the session expires during recovery`;
13. `keeps concurrent purchase recovery unresolved`.

Nenhuma mudança produtiva foi necessária neste boundary; a evidência confirma
os seams públicos já implementados pelos steps 9–12 e 17.
