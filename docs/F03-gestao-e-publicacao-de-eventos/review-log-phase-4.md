# F03 — Revisões da fase 4

## Escopo

Revisões Standards/Spec isoladas dos steps 13–17 executados nesta fase. Cada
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
| `31b7619` | `a140558` | revisão auditável do step 15 | 0 | 1 | colunas restauradas; cobertura literal ainda estava superestimada |
| `93710d3` | `31b7619` | qualificação da evidência | 0 | 0 | cenários passaram a declarar cobertura comportamental equivalente |
| `0ad276f` | `93710d3` | step 16 — gestão real | 1 | 0 | seed sobrescrevia estado persistido em reruns |
| `fbee3de` | `0ad276f` | seed insert-only | 1 | 1 | fixtures expiravam e cleanup original era destrutivo |
| `2f42194` | `fbee3de` | refresh condicional | 2 | 1 | setup/future branch e todos os campos não estavam cobertos |
| `f8b4394` | `2f42194` | isolamento de fixtures | 1 | 0 | janela de falha de setup ainda vazava estado |
| `f954a0e` | `f8b4394` | cleanup no setup | 1 | 0 | cleanup mascarava erro primário |
| `2e317aa` | `f954a0e` | agregação de falhas | 0 | 0 | erro original e cleanup ficaram auditáveis |
| `c1a02cf` | `2e317aa` | step 17 — edição | 1 | 1 | round-trip fora de UTC alterava o instante |
| `92439c1` | `c1a02cf` | timezone local | 2 | 1 | DST/segundos e restauração de TZ ainda falhavam |
| `c8f81cc` | `92439c1` | instante original | 1 documental | 0 | progresso global F03 não foi atualizado |
| `018c980` | `c8f81cc` | auditoria do step 17 | 1 | 1 | scope parou em step 15 e cobertura canônica foi superestimada |
| `6fb6469` | `018c980` | evidência de atomicidade | 1 | 0 | comparação cobria campos de negócio, mas não a linha completa |
| `c7eca5c` | `6fb6469` | correção final do step 17 | 0 | 0 | registro Prisma completo comparado antes/depois do conflito |
| `9105d15` | `0297be7` | correções da revisão do PR #14 | 0 | 1 | UTC/pending corrigidos; fallback por nome ainda executava após capturar UUID |
| `107bbe1` | `9105d15` | fallback somente sem ID | 1 documental | 0 | cleanup corrigido; hash ainda precisava ser registrado no diário |
| `3393f26` | `107bbe1` | auditoria das correções do PR #14 | 1 documental | 0 | hashes registrados; a linha ainda marcava o registro final como pendente |
| `e43ea8d` | `3393f26` | encerramento remoto prematuro | 2 | 2 | threads ainda não publicadas/resolvidas, timestamp futuro e cobertura sem qualificação |
| `49fc629` | `e43ea8d` | estado pré-publicação | 0 | 0 | registro factual antes do push; em seguida o PR avançou para este head e os três threads foram resolvidos |

## Evidência da correção final

O diff `6fb6469...c7eca5c` foi reavaliado em contextos Standards/Spec
separados e terminou em 0/0: a edição conflitante preserva a linha Prisma
integral, incluindo ID, propriedade, estado e timestamps. Todas as correções
anteriores também possuem hash, pai e disposition auditáveis acima.

## Runtime da fase

Após a inicialização do Docker Desktop, `npm run up` publicou migrations,
seed, backend, web e BFF reais. `npm run gates` passou com 12/12 testes
integrados e 17/17 Playwright; as suítes de workspace passaram com 247/247
backend e 37/37 web. Uma execução inicial de três testes Fastify expirou sob
carga paralela; o foco de 50/50 e a repetição integral 247/247 passaram depois.

Essas revisões não substituem o evaluator canônico da feature completa.
