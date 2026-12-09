# Evidência F05 fase 5 — step 18

## Execução

```text
npx playwright test tests/e2e/participant-storefront.e2e.spec.ts tests/e2e/ticket-purchase.e2e.spec.ts --grep "returns the visitor to the chosen event after authentication|purchases a pending ticket and recovers its confirmed state on reload|shows the exact sold-out message without a purchase action|converges a purchase race to the sold-out state"
```

- Data: 2026-12-09
- Resultado: 4/4 testes verdes
- Duração: 12,6 s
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

Nenhuma mudança produtiva foi necessária neste boundary; a evidência confirma
os seams públicos já implementados pelos steps 9–12 e 17.
