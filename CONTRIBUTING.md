# Contributing

Obrigado por contribuir com `@crystal-node/runtime`.

## Desenvolvimento

```bash
git clone https://github.com/msmourao/crystal-node-runtime.git
cd crystal-node-runtime
npm test
```

Não há dependências de produção obrigatórias; peers (`puppeteer`, `vash`, `express`, `pdf-lib`) são da app hospedeira.

## Escopo deste repositório

Inclui apenas o **runtime Node** (controllers, funções Crystal, engines PDF, rotas).

Não inclui:

- gerador `.rpt` → Node (`crystal-node-generator`)
- CrystalNode Studio

## Pull requests

1. Branch a partir de `main`
2. Inclua ou atualize testes em `test/` quando alterar comportamento
3. Rode `npm test`
4. Descreva o impacto por engine (devbox / puppeteer / wkhtmltopdf / weasyprint) se for o caso

## Reportar bugs

Abra uma issue com:

- engine usado
- trecho de HTML de header/footer se for chrome
- páginas PNG original × gerado quando possível

## Apoiar o projeto

https://github.com/sponsors/msmourao — detalhes em [SPONSORS.md](./SPONSORS.md).
