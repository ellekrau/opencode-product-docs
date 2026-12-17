# product-docs para OpenCode

Agente **produto** + skill **product-docs**. Lê um ou vários repositórios e gera um HTML com duas abas:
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

Abra o OpenCode na pasta que tem os repos, troque para o agente **produto** (Tab) e peça:

- `documente o produto`: primeira vez, gera tudo.
- `atualize a doc do produto`: só revisa o que mudou desde o último commit salvo.
- `vou mexer no <repo>, o que isso afeta?`: usa o mapa de impacto.
- `como funciona <coisa> no produto?`: responde da doc primeiro, código só se precisar.

Saída: `product-docs/index.html` (abre no navegador) e `product-docs/data/*.json`.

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
node --test tests/*.test.mjs                 # build: validações, erros, escape de HTML
python3 tests/render.check.py /tmp/exemplo.html   # navegador: abas, busca, tema, celular (precisa de playwright)
```
