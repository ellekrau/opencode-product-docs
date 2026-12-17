# Formato dos dados

Três arquivos em `product-docs/data/`. O `build.mjs` junta tudo num HTML.
Campo vazio = seção some do HTML. Não invente pra preencher.

Toda afirmação que veio do código leva **fonte** e **confiança**:

```json
{ "text": "Boleto vence em 3 dias úteis se ninguém informar a data", "source": "billing-api/src/due-date.ts:42", "confidence": "alta" }
```

- `alta`: está escrito no código ou em teste, sem ambiguidade.
- `media`: deduzido juntando mais de um lugar.
- `baixa`: palpite. Também vira item em `openQuestions`.

Listas aceitam string simples ou objeto `{ text, source, confidence }`.

---

## meta.json

```json
{
  "product": "Nome do produto",
  "oneLiner": "Uma frase que uma pessoa de fora entende.",
  "updatedAt": "2026-12-17",
  "commit": "abc1234 (opcional; vários repos: deixe vazio e use repos[].commit)",
  "repos": [{ "name": "billing-api", "commit": "abc1234" }]
}
```

## product.json (sem jargão técnico)

```json
{
  "overview": {
    "problem": "Que dor o produto resolve.",
    "value": "O que ele entrega.",
    "notDoes": "O que ele NÃO faz (evita confusão).",
    "howItWorks": [{ "title": "Cliente pede a cobrança", "desc": "..." }]
  },

  "blueprint": {
    "summary": "opcional",
    "stages": [{
      "name": "Emitir",
      "color": "opcional; sem isso cada etapa ganha uma cor da paleta, em ordem",
      "goal": "Cliente cria a cobrança",
      "journey": "j-emitir",
      "customer":   ["Preenche valor e vencimento"],
      "frontstage": ["Tela de nova cobrança", "E-mail com o boleto"],
      "backstage":  ["Valida dados", "Registra no banco"],
      "systems":    ["billing-api", "Banco parceiro"],
      "pains":      ["Registro no banco pode demorar"]
    }]
  },

  "personas": [{ "name": "Lojista", "type": "Cliente", "goal": "...", "pains": ["..."] }],

  "journeys": [{
    "id": "j-emitir",
    "name": "Emitir uma cobrança",
    "actor": "Lojista",
    "goal": "Receber de um cliente",
    "techFlow": "f-emitir",
    "steps": [{ "title": "...", "who": "Lojista | Sistema", "desc": "...", "source": "..." }],
    "rules": [{ "text": "...", "source": "...", "confidence": "alta" }],
    "exceptions": [{ "text": "Se o banco recusar, a cobrança fica como Recusada", "source": "..." }]
  }],

  "lifecycles": [{
    "id": "lc-cobranca",
    "entity": "Cobrança",
    "desc": "...",
    "states": [{ "name": "Criada" }, { "name": "Paga", "kind": "final" }, { "name": "Cancelada", "kind": "ended" }, { "name": "Recusada", "kind": "error" }],
    "transitions": [{ "from": "Criada", "to": "Paga", "trigger": "Banco avisa o pagamento", "source": "...", "confidence": "alta" }]
  }],

  "features": [{ "id": "ft-...", "name": "...", "summary": "...", "whoUses": "...", "rules": [] }],
  "integrations": [{ "name": "Banco parceiro", "whatFor": "Registra e liquida os boletos", "source": "..." }],
  "glossary": [{ "term": "Liquidação", "meaning": "Quando o dinheiro cai de fato.", "techName": "settlement" }],
  "faq": [{ "q": "...", "a": "...", "source": "..." }],
  "openQuestions": ["O que acontece com boleto pago depois de cancelado?"]
}
```

## tech.json (aqui o jargão é liberado)

```json
{
  "architecture": {
    "summary": "...",
    "diagram": "flowchart LR\n  A[billing-api] -->|SQS cobranca-criada| B[worker]",
    "decisions": [{ "text": "...", "source": "..." }]
  },
  "services": [{
    "id": "s-billing-api", "name": "billing-api", "repo": "billing-api", "stack": "Node/Nest",
    "responsibility": "...", "inputs": ["POST /charges"], "outputs": ["SNS charge-created"],
    "dataStores": ["Postgres charges"], "source": "billing-api/README.md"
  }],
  "contracts": [{
    "id": "c-charge-created", "type": "SNS|SQS|HTTP|Lambda|Kafka|Cron", "name": "charge-created",
    "producer": "billing-api", "consumers": ["notifier"], "purpose": "...",
    "payload": { "chargeId": "uuid", "amount": 1000 }, "source": "...", "confidence": "alta"
  }],
  "flows": [{
    "id": "f-emitir", "name": "Emitir cobrança", "journey": "j-emitir", "desc": "...",
    "diagram": "sequenceDiagram\n  participant C as Cliente\n  ...", "notes": [], "source": "..."
  }],
  "impactMap": [{
    "repo": "billing-api", "journeys": ["j-emitir"],
    "rules": ["Cálculo de vencimento"], "watchOut": "Mudou status? Avise o notifier.",
    "risk": "alto | médio | baixo   (alto = mexe em dinheiro, contrato externo ou muitos consumidores)"
  }],
  "data": [{ "store": "Postgres charges", "kind": "SQL", "owner": "billing-api", "entities": ["charge", "payer"] }],
  "infra": ["Terraform em infra-billing; filas criadas lá"],
  "runbook": [{ "text": "Subir dependências", "cmd": "docker compose up -d" }],
  "risks": [{ "text": "...", "source": "..." }]
}
```

## Ligações (o build avisa se quebrar)

- `journeys[].techFlow` → `flows[].id`
- `flows[].journey` e `impactMap[].journeys[]` → `journeys[].id`
- `blueprint.stages[].journey` → `journeys[].id`
- `blueprint.stages[].systems[]` com o mesmo nome de `services[].name` vira link
- Diagramas em Mermaid (`flowchart`, `sequenceDiagram`, `stateDiagram-v2`). Sem internet, aparecem como texto.

## Cores (automáticas)

- Cada etapa do `blueprint` tem uma cor. Ela se repete em todo lugar: jornada (pela etapa ligada a ela), serviço (pela etapa onde aparece em `systems`) e mapa de impacto.
- Estado `kind`: vazio = etapa normal (colorida), `final` = verde, `ended` = cinza tracejado (fim sem sucesso, ex.: cancelado), `error` = vermelho tracejado.
- O menu lateral mostra contadores e, na aba Técnico, a **qualidade da doc**: regras com fonte, contratos com confiança alta e repos no mapa de impacto. Isso é calculado dos dados: não preencha à mão.

## system.json (Visão geral do sistema)

Quando existe, o HTML abre na aba **Visão geral**.

```json
{
  "title": "Como tudo se liga (opcional)",
  "summary": "opcional",
  "domains": [
    { "id": "cobranca", "name": "Cobrança", "desc": "Monta a cobrança e calcula juros.",
      "repos": ["charges-api"], "status": "ok | parcial | falta",
      "anchor": "j-emitir (opcional: id da jornada ou seção que o clique abre)",
      "column": 1 },
    { "id": "banco", "name": "Banco parceiro", "desc": "Registra boletos.", "external": true }
  ],
  "connections": [
    { "from": "cobranca", "to": "pagamentos", "what": "cobrança criada", "how": "SNS | SQS | HTTP | Lambda | Kafka",
      "confidence": "alta | media | baixa", "source": "arquivo:linha ou inventory: <recurso>" }
  ],
  "columns": ["Entrada", "Núcleo", "Processamento", "Saída"]
}
```

- `what` em linguagem de negócio ("pagamento recebido"), sem jargão.
- Colunas: sem `column`, o HTML calcula pela ordem das conexões (pode dar muitas colunas). Use `column` (0, 1, 2…) para agrupar em 3 a 5 colunas legíveis.
- `status` alimenta o **Progresso da doc** no menu e a "próxima sessão".
- `inventory.json` é gerado pelo `inventory.mjs`: não edite à mão.

## meta.json (campos para várias sessões)

```json
{ "scope": "o que entrou no escopo, em uma frase",
  "repos": [{ "name": "charges-api", "path": "projects/charges-api", "commit": "abc1234" }] }
```
