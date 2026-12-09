# Evidência F05 fase 5 — step 19

## Execução focada

```text
npx playwright test tests/e2e/participant-tickets.e2e.spec.ts tests/e2e/ticket-purchase.e2e.spec.ts --grep "protects My tickets and renders the participant empty state|renders all owned ticket details with canonical status labels|replaces pending with the latest persisted status after reload|keeps owned recovery when accounts share the browser|does not fabricate a ticket when the purchase response is lost|redirects when the session expires during recovery"
```

- Data: 2026-12-09
- Resultado: 6/6 testes verdes
- Duração: 19,0 s
- Ambiente observado: `node --version` → `v24.20.0`; `npx playwright --version` → `Version 1.57.0`
- Saída relevante: `6 tests` / `6 passed (19.0s)`
- Runtime: navegador Playwright, web/BFF, Fastify, PostgreSQL e worker reais

## Jornadas observadas

| Jornada | Evidência |
|---|---|
| Proteção e estado vazio | `protects My tickets and renders the participant empty state`: visitante retorna ao login e o participante autenticado recebe a página vazia sem ingresso fabricado. |
| Cards e clipboard | `renders all owned ticket details with canonical status labels`: evento, status, preço, data e código aparecem; o botão acionado por teclado copia o código integral e anuncia fallback acessível quando a Clipboard API falha. |
| Reload após persistência dentro de 5 segundos | `replaces pending with the latest persisted status after reload`: a compra `0001` nasce `pending`; o polling persistido começa nesse instante, exige `confirmed` dentro de 5 segundos, aguarda o saldo do prazo quando necessário e só então recarrega, mantendo `ticketId`, código e isolamento. |
| Isolamento entre contas | `keeps owned recovery when accounts share the browser`: a troca de participante preserva apenas os dados da sessão atual e não recupera código de outra conta. O cenário de reload também mantém o ticket estrangeiro fora da lista. |
| Falha de rede | `does not fabricate a ticket when the purchase response is lost`: o backend persiste a compra, mas a resposta é interrompida depois; a UI limpa o cartão, não cria status local, orienta a observar Meus ingressos e somente consulta a fonte persistida. |
| Sessão expirada | `redirects when the session expires during recovery`: a recuperação após sessão inválida redireciona a login seguro sem expor ingresso ou identidade. |

A evidência cobre exclusivamente os seams públicos do step 19; nenhum status
foi alterado diretamente para simular a conclusão do worker. O limite de 5
segundos não foi afrouxado para tolerar confirmação posterior, pois isso
violaria o contrato e poderia mascarar regressão do gateway.
