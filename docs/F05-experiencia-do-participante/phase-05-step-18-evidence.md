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

- visitante visualiza somente eventos publicáveis e segue para login/cadastro
  sem criar compra;
- compra autenticada com cartão final `0001` retorna e exibe primeiro o estado
  `pending`;
- o worker real conclui a decisão, mantendo código e identidade do ingresso;
- evento sem vaga e corrida de reserva convergem para
  **Ingressos esgotados** sem ação ou ingresso parcial;
- resposta perdida, cartão inválido, sessão expirada, evento indisponível e
  recuperação concorrente não fabricam estado local nem expõem dados sensíveis.

Nenhuma mudança produtiva foi necessária neste boundary; a evidência confirma
os seams públicos já implementados pelos steps 9–12 e 17.
