# product-docs para OpenCode

Agente **produto** + skill **product-docs**. Lê uma pasta com vários repositórios (ex.: `home-repo/projects/*`) e gera um HTML com três abas:
- **Visão geral**: domínios, como se ligam e o progresso da doc.
- **Produto**: mapa do produto, jornadas, regras, ciclos de vida, glossário. Sem jargão.
- **Técnico**: arquitetura, serviços, contratos, fluxos e mapa de impacto.

## Instalar (global: não suja os repos da empresa)

```bash
mkdir -p ~/.config/opencode/skills ~/.config/opencode/agents
cp -r .opencode/skills/product-docs ~/.config/opencode/skills/
cp .opencode/agents/produto.md ~/.config/opencode/agents/
```

Só num projeto? Copie a pasta `.opencode/` para a raiz dele.
Precisa de Node 18+ (o script não tem dependências).

## Usar

Abra o OpenCode na raiz (ex.: `home-repo/`, com os repos em `projects/`), troque para o agente **produto** (Tab) e peça:

- `documente o produto`: primeira sessão. Roda o inventário (script, sem LLM), monta a Visão geral e pergunta o escopo e o primeiro domínio.
- `continua a doc`: documenta o próximo domínio. Uma sessão por domínio, pra caber no orçamento.
- `documente o domínio <nome>`: escolhe o domínio.
- `atualize a doc do produto`: só revisa o que mudou desde o último commit salvo.
- `vou mexer no <repo>, o que isso afeta?`: usa o mapa de impacto.
- `como funciona <coisa> no produto?`: responde da doc primeiro, código só se precisar.

Saída: `product-docs/index.html` (abre no navegador) e `product-docs/data/*.json`.

## Inventário na mão (sem LLM)

```bash
node ~/.config/opencode/skills/product-docs/scripts/inventory.mjs . product-docs/data/inventory.json
```

Acha repos até 3 níveis abaixo, lê stack, README, relatório do graphify e filas/tópicos citados.

## Gerar o HTML na mão

```bash
node ~/.config/opencode/skills/product-docs/scripts/build.mjs product-docs/data
```

## Ver o exemplo

```bash
node .opencode/skills/product-docs/scripts/build.mjs .opencode/skills/product-docs/examples/data /tmp/exemplo.html
```

## Testes

```bash
node --test tests/*.test.mjs                 # build e inventário (ou: npm test)
python3 tests/render.check.py /tmp/exemplo.html   # navegador: abas, busca, tema, celular (precisa de playwright)
```
