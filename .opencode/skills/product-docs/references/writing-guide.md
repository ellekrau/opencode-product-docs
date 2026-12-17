# Como escrever a aba Produto

Leitor: alguém novo no time, de produto ou de engenharia, que quer entender o que o produto faz antes de abrir o código.

## Regras

1. **Fale do que acontece, não de como foi feito.**
   - Ruim: "O worker consome a fila e persiste no Postgres."
   - Bom: "Assim que o banco confirma, a cobrança passa para Paga."
2. **Uma ideia por frase.** Frases curtas. Voz ativa: quem faz o quê.
3. **Use as palavras do negócio.** O nome técnico vai no glossário (`techName`), não no texto.
4. **Sem jargão.** Proibido no produto: endpoint, payload, fila, lambda, handler, deploy, schema, API, webhook, enum, microsserviço. O build avisa.
5. **Regra de negócio é verificável.** Tem número, condição ou consequência.
   - Ruim: "O sistema valida o valor."
   - Bom: "Cobrança abaixo de R$ 5,00 é recusada na hora."
6. **Exceção diz o que o usuário vê.** "Se o banco recusar, o cliente recebe e-mail e a cobrança fica Recusada."
7. **Não sabe? Não invente.** Vai para `openQuestions`, com confiança baixa.
8. **Nomes de estado iguais em todo lugar.** O ciclo de vida, as jornadas e o blueprint usam os mesmos nomes.

## Tom

Direto e claro. Português do Brasil. Sem marketing ("solução robusta", "experiência fluida").

## Mapa do produto (blueprint)

- 4 a 8 etapas. Mais que isso é jornada demais junta: agrupe.
- Cada etapa responde: o que o cliente faz, o que ele vê, o que acontece por trás, quais sistemas entram.
- "Pontos de atenção" é onde mais dá problema: erros comuns, esperas, dependência de parceiro.
