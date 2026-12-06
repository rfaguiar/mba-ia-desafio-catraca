# F03 — Revisões da fase 3

## Escopo

Revisões Standards/Spec isoladas para os steps 9–12. Cada diff usa o pai
imediato do commit; achados acionáveis bloquearam o step até correção e nova
revisão.

| Boundary | Pai | Diff revisado | Standards | Spec | Disposição |
|---|---|---|---|---|---|
| `c4effdb` | `a02d716` | `a02d716...c4effdb` | 1 hard | 0 | faltava integração Prisma/UoW da publicação |
| `1e7f052` | `c4effdb` | `c4effdb...1e7f052` | 0 | 0 | integração transacional da publicação materializada |
| `b2c4a28` | `1e7f052` | `1e7f052...b2c4a28` | 1 medium | 1 medium | read model usava gateway e carregava dados do proprietário |
| `dd622f6` | `b2c4a28` | `b2c4a28...dd622f6` | 0 | 0 | porta Queries específica e `select` mínimo |
| `713f952` | `dd622f6` | `dd622f6...713f952` | 1 medium | 0 | faltava integração real de HTTP/Prisma |
| `d635df2` | `713f952` | `713f952...d635df2` | 1 medium | 1 medium | cleanup não isolava falhas e contrato de criação estava incompleto |
| `b2eed1b` | `d635df2` | `d635df2...b2eed1b` | 1 medium | 0 | 201 inesperado em payload inválido ainda podia vazar estado |
| `20abed1` | `b2eed1b` | `b2eed1b...20abed1` | 0 | 0 | cleanup registra qualquer ID aceito indevidamente |
| `65ed750` | `20abed1` | `20abed1...65ed750` | 0 | 2 medium | ID inválido chegava ao Prisma; visitante podia receber `invalid_origin` antes de 401 |
| `2cb6afa` | `65ed750` | `65ed750...2cb6afa` | 1 medium | 0 | faltava regressão de ID malformado em PATCH/POST |
| `9f1323b` | `2cb6afa` | `2cb6afa...9f1323b` | 0 | 0 | GET/PATCH/POST rejeitam ID inválido sem chamar casos de uso |
| `173dbe7` | `f703302` | `f703302...173dbe7` | 0 | 0 | papel é validado antes do UUID; ID criado é registrado antes das asserções |
| `9bbc4bf` | `c6264be` | `c6264be...9bbc4bf` | 3 medium | 0 | política duplicada, faltava teste próprio e detalhe próprio não normalizava |
| `805d4df` | `9bbc4bf` | `9bbc4bf...805d4df` | 0 | 0 | preflight centralizado/testado e canonicalização completa dos UUIDs |
| cumulativo PR #13 | `c6264be` | `c6264be...805d4df` | 0 | 0 | revisão final conjunta dos três comentários do PR |

## Revisão cumulativa

Os commits funcionais finais de cada step não têm achado acionável. O
`code-simplifier` reinspecionou os diffs sem exigir alteração de
comportamento; os testes focados, lint, typecheck, arquitetura, build,
`git diff --check` e scan de segredos estão verdes.

## Bloqueios de ambiente

As integrações Prisma e HTTP foram materializadas e descobertas pela suíte,
mas o host não expõe PostgreSQL/Docker. `npm run gates` terminou em todos os
gates estáticos e falhou somente no `smoke:runtime`; os testes HTTP receberam
`ECONNREFUSED 127.0.0.1:4000`. Isso é bloqueio de execução, não waiver de
requisito.

## Encerramento

Essas revisões não substituem o evaluator canônico da feature completa.
F03 permanece `implementing` até as fases 4–5 e os prerequisites de
browser/fixtures.
