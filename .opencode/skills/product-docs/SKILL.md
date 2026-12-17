---
name: product-docs
description: Gera, continua ou atualiza a documentação do produto em HTML (Visão geral do sistema, aba Produto sem jargão e aba Técnico, com upstream e downstream de cada aplicação nos dados), lendo uma pasta com vários repositórios. Use quando pedirem para documentar o produto ou uma aplicação, continuar a doc, ver como tudo se liga, jornadas, regras de negócio, upstream/downstream ou mapa de impacto.
license: MIT
compatibility: opencode
---

# product-docs

Você escreve **dados** (JSON). Os scripts fazem o resto:
- `scripts/inventory.mjs`: levanta os repos sem LLM.
- `scripts/build.mjs`: valida os dados e monta o HTML.

Nunca escreva HTML à mão. Nunca mude `assets/template.html` sem pedido.

Leia antes de escrever dados: `references/schema.md` (formato) e `references/writing-guide.md` (como escrever para produto).
Exemplo completo e fictício, só se tiver dúvida: `examples/data/`.

## Onde fica

- Raiz = a pasta onde o OpenCode foi aberto (ex.: `home-repo/`, com os repos em `projects/`).
- Saída: `product-docs/data/*.json` e `product-docs/index.html` na raiz. Nunca dentro de um repo.
- `<skill>` abaixo = a pasta desta skill (onde está este arquivo).

## Orçamento de tokens (importante)

O orçamento é curto e a pasta pode ter **todos os repos da empresa**.
- Nunca leia todos os repos. Trabalhe por **domínio**, um por sessão.
- Ordem de leitura de um repo: relatório do graphify → README → grep → trecho de código. Pare quando tiver o que precisa.
- Não leia arquivo com mais de 300 linhas inteiro. Ignore `node_modules`, `dist`, `bin`, `obj`, lockfiles, arquivos gerados.
- Um subagente por repo (ex.: `explore`), que devolve no máximo 50 linhas no formato do passo D2.

## Qual modo?

Leia só `product-docs/data/meta.json` (se existir) e decida:

| Situação | Modo |
|---|---|
| Não existe `product-docs/data/` | **A. Mapa macro** |
| Existe, e algum domínio em `system.json` não está `ok` | **D. Documentar um domínio** (o próximo, ou o que pedirem) |
| Pediram uma aplicação específica | **D** só com esse repo |
| Todos `ok` e pediram atualizar | **U. Atualizar** |

Pedidos comuns: `documente o produto` (A, depois pergunta o domínio), `continua a doc` (D, próximo domínio), `documente o domínio X` ou `documente a aplicação Y` (D), `atualize a doc` (U).

## A. Mapa macro (primeira sessão, barata)

1. Rode o inventário (sem LLM):
   ```bash
   node <skill>/scripts/inventory.mjs . product-docs/data/inventory.json
   ```
   Ele acha repos até 3 níveis abaixo (ex.: `projects/<repo>`) e registra stack, linha do README, graphify, commit e filas/tópicos citados. `links` = repos que citam o mesmo recurso (candidatos a conexão).
2. Leia **só** o `inventory.json`. Se tiver muitos repos, leia por partes.
3. Pergunte o escopo, uma vez: tudo que for do produto, ou só alguns domínios? Repos de outros times ficam de fora.
4. Agrupe os repos do escopo em **domínios** (4 a 10), pelo nome, README e `links`. Repos de infra (`infra: true`) não viram domínio: só confirmam conexões.
5. Escreva `system.json`: domínios (`status: "falta"`), parceiros de fora (`external: true`) e conexões a partir de `links` (`confidence: "media"`, `source: "inventory: <recurso>"`).
6. Escreva `meta.json` (com `scope` e `repos`) e um `product.json` mínimo (`overview` e `oneLiner`).
7. Rode o build (passo F). Responda com o caminho do HTML e a lista de domínios. Pergunte qual documentar primeiro (sugira o mais central).

## D. Documentar um domínio (uma sessão por domínio)

1. Pegue o domínio (pedido ou o próximo de `system.json` que não está `ok`; `parcial` antes de `falta`).
2. Para cada repo do domínio, um subagente com esta instrução:
   - Leia primeiro o relatório do graphify (`inventory.json` → `graphify`), se houver.
   - Depois README e grep. Código só para confirmar regra ou contrato.
   - Regras de negócio: os nomes de teste são a melhor fonte:
     `grep -rhE "(it|test|describe|should|Fact|Theory)\(" <repo> --include=*.{spec,test}.* | head -150`
   - Upstream = quem chama ou manda mensagem para este repo. Downstream = para quem ele chama ou publica. Para cada um: nome, como (HTTP, SNS, SQS, Lambda, Kafka, cron, banco compartilhado), o que vai, arquivo:linha.
   - Devolva só isto:
   ```
   REPO: <nome> | STACK: <stack>
   FAZ (produto): <1-2 frases sem jargão>
   FAZ (técnico): <1 frase>
   UPSTREAM: <quem -> como -> o que vem -> arquivo:linha>
   DOWNSTREAM: <quem -> como -> o que vai -> arquivo:linha>
   DADOS: <bancos/tabelas principais e se é dono ou só lê>
   ESTADOS: <status de entidades + onde mudam, arquivo:linha>
   REGRAS: <regra -> arquivo:linha>   (máx. 15)
   RODAR: <comandos para subir local>
   CUIDADOS: <o que quebra fácil, quem é afetado>
   DÚVIDAS: <o que não ficou claro>
   ```
3. **Junte** (não sobrescreva) nos JSONs:
   - `tech.json` → `services[]`: **uma entrada completa por aplicação** (ver `schema.md`), com `upstream` e `downstream`. Também contratos, fluxos e mapa de impacto (com `risk`).
   - `product.json`: jornadas, etapas do `blueprint`, ciclos de vida, regras, glossário, perguntas em aberto.
   - `system.json`: confirme ou corrija as conexões do domínio (`confidence: "alta"` com `source` real) e mude `status` para `ok` (ou `parcial`).
   - `meta.json`: `repos[].commit` dos repos lidos e `updatedAt`.
4. Rode o build (passo F). Responda: o que foi documentado, as 3 a 5 perguntas em aberto mais importantes e o próximo domínio (`continua a doc`).

## U. Atualizar

Para cada repo em `meta.json`: `git -C <path> log --oneline <commit>..HEAD --name-only`.
Só revise o que mudou. Rode o inventário de novo se entrou repo novo. Atualize commits e `updatedAt`.

## F. Gerar e checar

```bash
node <skill>/scripts/build.mjs product-docs/data
```

O script valida sem LLM: links quebrados, regra sem fonte, conexão com domínio inexistente, jargão no texto de produto.
A aba Aplicações ainda não existe no HTML: os dados de `services[]` (upstream, downstream etc.) já ficam salvos e aparecem quando ela chegar.
Corrija os avisos e rode de novo. Pode sobrar aviso de jargão sem palavra melhor.
O HTML é um arquivo só. Fontes e diagramas Mermaid vêm de CDN; sem internet, o diagrama aparece como texto.

## Não faça

- Não invente regra, conexão nem upstream/downstream. Dúvida vai para `openQuestions` ou `services[].questions`.
- Não copie segredo, token, URL com credencial ou dado de cliente para os JSONs.
- Não commite nada sem pedido.
