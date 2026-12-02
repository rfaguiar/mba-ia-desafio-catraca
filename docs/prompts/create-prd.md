# Prompt inicial: criação do PRD da Catraca

Ative a skill local `prd-writer` definida em [`.agents/skills/prd-writer/SKILL.md`](../../.agents/skills/prd-writer/SKILL.md) e execute o fluxo completo de 5 fases, sem pular a exploração do repositório, a clarificação, a validação interna nem a gravação do arquivo de progresso.

## Parâmetros

- `PROJECT_NAME`: Catraca
- `OUTPUT_FOLDER`: `docs`
- `PRD_PATH`: `docs/PRD.md`
- `PROGRESS_PATH`: `docs/prd_progress.json`
- `PRODUCT_DESCRIPTION`: todo o conteúdo de [`DESAFIO.md`](../../DESAFIO.md), complementado pelas diretrizes deste prompt

## Contexto e objetivo

Crie o PRD do MVP da Catraca, um sistema de venda e gestão de ingressos para eventos pequenos. A fonte de verdade do comportamento esperado é o documento `DESAFIO.md`. Preserve e traduza seus requisitos para um produto coerente, implementável, testável e rastreável.

Não implemente código nesta execução. O resultado deve ser o PRD em português do Brasil e o arquivo de progresso correspondente.

Para esta execução, a diretriz localizada da skill que exige um PRD integralmente em inglês fica sobrescrita. Preserve todos os demais formatos, processos, seções e regras da skill.

Todo o conteúdo textual do PRD deve ser produzido em português do Brasil, incluindo:

- título e resumos;
- nomes e descrições das features;
- histórias de usuário;
- capacidades, experiências e tratamento de erros;
- critérios de aceite;
- objetivos e métricas;
- seções de escopo, dependências e waves.

Mantenha em inglês apenas identificadores técnicos, nomes próprios de tecnologias, bibliotecas, protocolos, comandos, caminhos, códigos de status e termos cujo uso em inglês seja necessário para preservar precisão técnica.

## Leitura obrigatória

Antes de iniciar a entrevista, leia e analise:

1. [`DESAFIO.md`](../../DESAFIO.md), na íntegra;
2. A skill [`prd-writer`](../../.agents/skills/prd-writer/SKILL.md), na íntegra;
3. [`AGENTS.md`](../../AGENTS.md) e [`.github/copilot-instructions.md`](../../.github/copilot-instructions.md);
4. O conteúdo relevante de [`.agents/skills/clean-arch`](../../.agents/skills/clean-arch), especialmente os templates de backend, web e Docker;
5. As demais skills e templates locais relevantes para especificação, implementação, avaliação, testes e containerização.

Caso algum arquivo esteja vazio, incompleto ou conflitante com `DESAFIO.md`, trate `DESAFIO.md` como fonte de verdade para requisitos funcionais e as skills locais como orientação de processo e arquitetura.

## Decisão de tecnologia, linguagem, frameworks e bibliotecas

Antes de propor as features, verifique tecnicamente quais tecnologias e bibliotecas são mais adequadas ao desafio. Não escolha uma stack apenas por preferência pessoal ou popularidade.

### Candidatas a avaliar

Considere, no mínimo:

- **Linguagem:** TypeScript em Node.js versus JavaScript simples;
- **Frontend:** Next.js com React versus alternativas de menor peso;
- **Backend HTTP:** Fastify versus Express versus framework full-stack, considerando o contrato fixo da API;
- **Persistência:** PostgreSQL versus alternativas em memória ou SQLite;
- **ORM ou camada SQL:** Prisma versus Drizzle versus driver SQL e consultas explícitas;
- **Validação:** Zod ou alternativa compatível com TypeScript;
- **Autenticação:** sessões opacas em cookie HTTP-only versus JWT para este produto;
- **Processamento assíncrono:** worker em processo, fila persistida no PostgreSQL, Redis/BullMQ ou alternativa;
- **Testes:** Vitest, testes de integração contra containers e Playwright;
- **Empacotamento:** npm workspaces, Docker e Docker Compose.

### Critérios da avaliação

Compare as opções segundo:

1. Cumprimento da restrição de ambiente: Linux ou macOS, Docker, Git e Node.js LTS;
2. Subida completa a partir de um clone limpo com um único comando;
3. Facilidade para garantir concorrência correta em R07;
4. Suporte a transações, invariantes e bloqueios atômicos no banco;
5. Persistência e confiabilidade das respostas assíncronas do gateway simulado;
6. Capacidade de impedir que uma resposta tardia reabra ou altere ingressos de evento cancelado;
7. Testabilidade por unidades, integrações, API e browser;
8. Simplicidade operacional do ambiente local e do harness;
9. Compatibilidade entre o fluxo web e a API de parceiros;
10. Adequação ao clean architecture e à separação entre domínio, casos de uso e infraestrutura;
11. Reuso dos templates e skills já disponíveis neste repositório;
12. Manutenção, documentação, adoção e compatibilidade atuais entre as versões;
13. Tempo provável de implementação em 8 a 12 horas;
14. Quantidade mínima de serviços externos, evitando infraestrutura desnecessária.

### Recomendação inicial a validar

Use a recomendação abaixo como hipótese de trabalho, não como decisão obrigatória:

- TypeScript com Node.js LTS;
- npm workspaces, com aplicações de web e backend separadas;
- Next.js e React para a interface;
- Fastify para as rotas HTTP e a API de parceiros;
- PostgreSQL como fonte de verdade;
- Prisma como candidato preferencial, devido aos templates locais, mas confirme se oferece a precisão transacional necessária para R07;
- Zod para validação de entrada e configuração;
- Senhas com hash robusto e sessões opacas persistidas em cookie `HttpOnly`, evitando JWT enquanto não houver necessidade de autenticação distribuída;
- Gateway simulado atrás de uma porta de infraestrutura, com processamento assíncrono persistido e revalidado por status do evento;
- PostgreSQL como candidato preferencial para persistência dos trabalhos assíncronos, para evitar Redis/BullMQ se a solução customizada for simples e comprovável;
- Vitest para testes unitários e de integração;
- Playwright para testes E2E da interface;
- Docker Compose para web, backend e PostgreSQL;
- GitHub Actions opcionalmente, desde que o comando local de gates permaneça a fonte única de verdade.

Pesquise documentação oficial ou informações atuais quando necessário para confirmar compatibilidade e evitar combinações obsoletas. Não introduza bibliotecas apenas porque são populares: cada escolha deve resolver uma necessidade concreta.

Incorpore a decisão tecnológica no PRD sem criar uma décima seção. Registre-a nas funcionalidades de fundação, capacidades, experiência de desenvolvimento, dependências, métricas e critérios verificáveis quando relevante. A estrutura de 9 seções da skill deve ser preservada exatamente.

## Requisitos obrigatórios do PRD

O PRD precisa:

- Conter ao menos 5 features com IDs sequenciais `F01`, `F02` etc.;
- Tratar como uma feature de fundação a infraestrutura compartilhada, caso isso seja necessário para a organização das dependências;
- Cobrir todos os perfis: visitante, participante, organizador e parceiro;
- Cobrir as regras R01 a R13;
- Modelar status, transições e compra assíncrona dos ingressos;
- Modelar reserva concorrente de vagas sem overselling;
- Modelar cancelamento irreversível e respostas tardias do gateway;
- Modelar o painel com os contadores e a receita histórica por preço de compra;
- Modelar os três endpoints fixos da API de parceiros e seus erros;
- Declarar `Consumes` e `Provides` entre features;
- Gerar um grafo topológico coerente e exatamente reproduzido no Mermaid;
- Produzir waves determinísticas, incluindo uma wave posterior à fundação com pelo menos duas features paralelizáveis;
- Criar critérios de aceite específicos por feature, cobrindo sucesso e falha;
- Criar pelo menos um critério cross-feature para cada dependência funcional;
- Citar explicitamente cada regra de R01 a R13 em pelo menos um critério de aceite;
- Incluir fora de escopo exatamente conforme o desafio, sem reintroduzir itens excluídos;
- Produzir critérios mensuráveis e observáveis por comando, resposta HTTP, banco ou interface;
- Tratar o harness, a seed, os gates, os relatórios de avaliação e o estado do projeto como partes entregáveis do fluxo.

Todos os artefatos textuais gerados pelo `prd-writer` nesta execução, incluindo o PRD e os valores descritivos do arquivo de progresso que não sejam códigos ou identificadores, devem estar em português do Brasil.

## Diretrizes para a decomposição em features

As features devem ser orientadas a valor e, ao mesmo tempo, permitir implementação paralela sem acoplamento excessivo. Evite uma feature monolítica que contenha todo o backend.

Como candidatos, avalie necessidades equivalentes a:

- Fundação da plataforma e harness;
- Identidade, sessão e autorização;
- Eventos e publicação;
- Compra, vagas e pagamento;
- Experiência do participante;
- Check-in e painel;
- Cancelamento e estorno;
- API de parceiros;
- Avaliação, estado e entrega.

Não é obrigatório usar exatamente essa lista. Refatore os limites quando isso resultar em menor acoplamento, melhor fluxo de dados e waves realmente executáveis em paralelo.

## Entrevista

Siga a fase de clarificação da skill:

- Faça uma pergunta por vez;
- Não pergunte novamente algo já definido de forma inequívoca em `DESAFIO.md`;
- Resolva primeiro as dependências entre decisões;
- Apresente opções quando houver escolha técnica relevante;
- Explique brevemente custos e consequências de cada alternativa;
- Após confirmar as premissas técnicas, exiba um resumo consolidado;
- Peça a confirmação do entendimento antes de gerar o PRD.

Se o documento já esclarecer suficientemente um ponto, não transforme uma decisão inferível em uma pergunta desnecessária. Registre a inferência na entrevista apenas quando ela puder alterar arquitetura, concorrência, testes ou a divisão em features.

## Validação específica

Além do checklist da skill, valide antes de salvar:

- Todos os IDs das regras R01 a R13 aparecem nos critérios;
- Os números e tempos do desafio não foram alterados:
  - lotação 5 no teste concorrente;
  - 30 compras simultâneas;
  - exatamente 5 respostas `202` e 25 respostas `409`;
  - respostas rápidas em 2–5 segundos;
  - respostas lentas em 30–40 segundos;
  - conclusão do cancelamento em até 10 segundos;
- Nenhum critério permite overselling;
- A resposta do gateway só altera ingressos ainda elegíveis para aquela transição;
- Os preços históricos de compra preservam a receita correta;
- Compras da vitrine e da API convergem para as mesmas invariantes;
- Nenhuma tecnologia extrapola as restrições de ambiente do avaliador;
- A saída do PRD contém exatamente 9 seções e nenhum conteúdo extra.

## Saída

Gere:

1. `docs/PRD.md`;
2. `docs/prd_progress.json`.

Ao finalizar:

- Leia os dois arquivos novamente;
- Confirme que o PRD começa pelo título do produto e contém as seções 1 e 9;
- Confirme que o JSON é válido e contém todas as features atuais;
- Relate apenas os dois caminhos gerados e eventuais bloqueios objetivos.
