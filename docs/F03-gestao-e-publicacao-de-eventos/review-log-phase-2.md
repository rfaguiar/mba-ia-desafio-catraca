# F03 — Revisões da fase 2

## Escopo

Revisões isoladas Standards/Spec sobre os commits da fase 2. Cada linha fixa
o pai do boundary e o diff `pai...commit`; achados acionáveis bloquearam o
avanço até receber correção e nova leitura.

| Boundary | Pai | Diff revisado | Standards | Spec | Disposição |
|---|---|---|---|---|---|
| `1480f67` | `fb741e7` | `fb741e7...1480f67` | 0 | 0 | listagem própria; HTTP deferido ao step 11 |
| `c606bfe` | `1480f67` | `1480f67...c606bfe` | 0 | 0 | detalhe próprio e `not_found` neutro |
| `9ef6c9e` | `c606bfe` | `c606bfe...9ef6c9e` | 0 hard | 0 acionável | um smell duplicado de papel foi não bloqueante; capacidade/snapshot foram localizados nos steps 8/10 |
| `7ea6fdb` | `9ef6c9e` | `9ef6c9e...7ea6fdb` | 0 | 0 | update condicional e mínimo de capacidade |
| `7dd944e` | `7ea6fdb` | `7ea6fdb...7dd944e` | 0 | achados documentais | headline forte, regressão e branch corrigidos em `6ba6e99` |
| `6ba6e99` | `7dd944e` | `7dd944e...6ba6e99` | 0 | 0 | branch e claims de runtime/regressão alinhados às evidências |
| `96fb95b` | `6ba6e99` | `6ba6e99...96fb95b` | 0 | 0 | output serializa ocupação persistida após update condicional; teste de corrida real continua bloqueado pelo host |
| `9e49c31` | `96fb95b` | `96fb95b...9e49c31` | 0 | 0 | revisão do corretivo registrada sem overclaim de PostgreSQL |
| `87efc08` | `092c73d` | `092c73d...87efc08` | 1 judgment | 0 | `FOR UPDATE` ainda permitia fallback ao cliente base; corrigido em `328515b` |
| `328515b` | `87efc08` | `87efc08...328515b` | 0 | 0 | lock falha explicitamente fora da Unit of Work |

## Correção do reviewer final

O reviewer externo identificou a saída obsoleta de `occupiedSeats` e
`availableSeats`. `96fb95b` releu o agregado na mesma Unit of Work antes de
serializar a resposta; o teste reproduziu o estado antigo `0/12` e passou com
o estado persistido `3/9`. `9e49c31` registrou esse boundary e suas revisões.

## Revisão deste log

O diff staged que cria este log e atualiza o diário foi revisado
exclusivamente como documentação contra `AGENTS.md`, os guias de Git/revisão
e os hashes/pais reais do histórico. Resultado final da pré-revisão:
Standards 0 / Spec 0. Nenhum runtime, migration ou claim canônico foi
inventado.

## Encerramento

Os zero achados acima são revisões pós-commit dos boundaries; não substituem
o evaluator canônico da feature completa. O PostgreSQL/runtime segue
explicitamente bloqueado neste host porque Docker não está disponível.
