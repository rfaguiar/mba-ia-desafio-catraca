# F03 — Revisões da fase 4

## Escopo

Revisões Standards/Spec isoladas dos steps 13–15 executados nesta fase. Cada
diff usa o pai imediato; achados acionáveis bloquearam o próximo slice até
correção e nova revisão.

| Boundary | Pai | Diff revisado | Standards | Spec | Disposição |
|---|---|---|---|---|---|
| `0476a4b` | `47c92e6` | step 13 — catálogo público | 0 | 0 | query publicada e rota pública completas |
| `d551d48` | `0476a4b` | step 14 — cliente BFF | 1 hard + 1 julgamento | 2 | faltavam runtime, parser comum, bodyless publish e `minCapacity` |
| `c012d84` | `d551d48` | correção do BFF | 0 | 0 | publicação sem JSON vazio; erro estruturado e bloqueio Docker registrados |
| `cf0d98a` | `c012d84` | step 15 — formulário | 1 hard | 1 | faltavam progresso e destino F03 real |
| `b32c66a` | `cf0d98a` | destino e publicação | 2 | 2 | pending rearmava cedo; faltavam TDD/hash; preço/detail vazavam; cancelled era draft |
| `c2fe7e3` | `b32c66a` | estado da publicação | 1 | 0 | transição/estado corretos, porém faltava teste interativo |
| `5f2c453` | `c2fe7e3` | jornada Playwright | 2 | 2 | limpeza, recarga draft, data dinâmica e vazamentos incompletos |
| `4df81be` | `5f2c453` | robustez da jornada | 1 | 2 | faltavam hash do commit e URL/token/hash reais |
| `a27bffb` | `4df81be` | sigilo da jornada | 1 | 0 | sessão persistida não era removida |
| `f2c8546` | `a27bffb` | teardown de sessão | 1 | 0 | login que falhasse antes do registro ainda vazava sessão |
| `e02559a` | `f2c8546` | teardown derivado do contexto | 0 comportamental | 0 | correção funcional revisada; restante era atribuição documental |
| `a140558` | `e02559a` | registro do step 15 | 2 | 1 | tabela perdeu coluna/critério e o review ainda não estava referenciado |

## Evidência da correção final

O diff `f2c8546...e02559a` foi reavaliado em contextos Standards/Spec
separados. Spec terminou sem achados; Standards não encontrou problema no
teardown, somente a omissão do hash deste commit no diário. Esta entrada
documental fecha essa atribuição e restaura as colunas auditáveis.

## Runtime da fase

Após a inicialização do Docker Desktop, `npm run up` publicou migrations,
seed, backend, web e BFF reais. A suite integrada passou com 10/10 testes, o
backend com 246/246 e o Playwright com 17/17; a jornada F03 foi executada em
2,6s. Uma execução inicial de três testes Fastify expirou sob carga paralela;
o foco de 50/50 e a repetição integral 246/246 passaram depois.

Essas revisões não substituem o evaluator canônico da feature completa.
