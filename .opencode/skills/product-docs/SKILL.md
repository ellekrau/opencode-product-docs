---
name: product-docs
description: Gera ou atualiza a documentação do produto em HTML (aba Produto sem jargão + aba Técnico), lendo um ou vários repositórios. Use quando pedirem para documentar o produto, entender o produto ponta a ponta, mapa do produto, jornadas, regras de negócio ou mapa de impacto.
license: MIT
compatibility: opencode
---

# product-docs

Você escreve **dados** (JSON). O script `scripts/build.mjs` monta o HTML.
Nunca escreva HTML à mão. Nunca mude o `assets/template.html` sem pedido.

Antes de escrever, leia:
- `references/schema.md`: formato exato dos dados.
- `references/writing-guide.md`: como escrever a aba Produto.
- Exemplo completo (fictício), só se tiver dúvida de formato: `examples/data/`.

## Onde fica

- Pasta com vários repos (workspace): `product-docs/` na raiz dessa pasta.
- Um repo só: pergunte antes de criar a pasta dentro dele (pode não poder commitar).
- Saída: `product-docs/data/{meta,product,tech}.json` e `product-docs/index.html`.

## Orçamento de tokens (importante)

O orçamento é curto. Regras:
- **Procure antes de ler.** `grep`/`glob` primeiro; leia só o trecho que importa.
- Não leia inteiro arquivo com mais de 300 linhas. Leia por faixa.
- Ignore: `node_modules`, `dist`, `build`, `bin`, `obj`, lockfiles, migrations antigas, arquivos gerados.
- Se existir `graphify-out/` (ou `GRAPH_REPORT.md`), leia isso antes do código.
- Um subagente por repo (ex.: `explore`), que devolve no máximo 40 linhas no formato do passo 2. O contexto principal só recebe resumos.
- Atualização: só revisite o que mudou (passo 0).

## Passo 0: criar ou atualizar?

- Se `product-docs/data/meta.json` existe: modo **atualizar**.
  Para cada repo: `git -C <repo> log --oneline <commit-salvo>..HEAD --name-only`.
  Só revise as partes ligadas aos arquivos que mudaram. Atualize `commit` e `updatedAt`.
- Senão: modo **criar**, do passo 1 em diante.

## Passo 1: inventário (barato)

Liste os repos. Para cada um, só isto:
- `README*`, `package.json` / `*.csproj` / `go.mod` (nome, scripts, dependências que dizem algo: SDK da AWS, Kafka, ORM).
- Pontos de entrada: rotas HTTP, handlers de fila/tópico, Lambdas, crons.
  Dica de grep: `router\.|@(Get|Post|Put|Delete)|app\.(get|post)|\[Http(Get|Post)\]|handler|SQSEvent|subscribe|consumer|cron`.
- Nomes de filas, tópicos e URLs: `grep -rE "(sqs|sns|queue|topic|arn:aws)" --include=*.{ts,js,cs,tf,yml,yaml,json}`.
- Terraform: só nomes de recursos (`resource "aws_sqs_queue"`, `aws_sns_topic`, `aws_lambda_function`).

## Passo 2: fatos por repo (subagente)

Peça a cada subagente este formato, e nada mais:

```
REPO: <nome> | STACK: <linguagem/framework>
FAZ: <1 frase>
ENTRA: <rotas, filas, eventos que recebe>
SAI: <eventos que publica, chamadas que faz>
DADOS: <bancos/tabelas principais>
ESTADOS: <enums/status de entidades + onde mudam, arquivo:linha>
REGRAS: <regra -> arquivo:linha>   (máx. 15, as mais importantes)
DÚVIDAS: <o que não ficou claro>
```

**Melhor fonte de regra de negócio: nomes de teste.**
`grep -rhE "(it|test|describe|should|Fact|Theory)\(" <repo>/test* <repo>/src --include=*.{spec,test}.* | head -150`
Um teste "não deve emitir boleto abaixo de 5 reais" é uma regra pronta.

## Passo 3: tech.json primeiro

Monte os fatos: serviços, contratos (quem publica → quem consome), fluxos (Mermaid), dados, infra, mapa de impacto.
Ligue os contratos entre repos pelo nome da fila/tópico/rota. Ligação não confirmada = `confidence: "media"`.

## Passo 4: product.json (tradução)

Traduza os fatos para a linguagem do negócio, nesta ordem:
1. `overview` e `meta.oneLiner`: o que é, para quem, que problema resolve.
2. `blueprint`: 4 a 8 etapas, o produto inteiro numa tela.
3. `journeys`: uma por objetivo de usuário, com regras e exceções. `techFlow` aponta o fluxo técnico.
4. `lifecycles`: a partir dos ESTADOS.
5. `features`, `integrations`, `glossary` (com `techName`), `faq`.
   No `tech.json`, preencha `impactMap[].risk` (alto, médio, baixo).
6. Tudo que for dúvida ou confiança baixa vai para `openQuestions`.

## Passo 5: gerar e checar

```bash
node <pasta-desta-skill>/scripts/build.mjs product-docs/data
```

O script valida (sem LLM): links quebrados, regra sem fonte, jargão na aba Produto.
Corrija os avisos e rode de novo. Pode sobrar aviso de jargão quando não houver outra palavra.

O HTML é um arquivo só. Fontes e diagramas Mermaid vêm de CDN; sem internet, o layout continua e o diagrama aparece como texto.

## Passo 6: responder

Curto:
- caminho do `index.html`;
- a linha de contagem que o script imprime;
- as 3 a 5 perguntas em aberto mais importantes, para levar ao time de produto.

## Não faça

- Não invente regra para preencher seção. Seção vazia some do HTML.
- Não copie segredo, token, URL interna com credencial, nem dado de cliente para os JSONs.
- Não commite nada sem pedido.
