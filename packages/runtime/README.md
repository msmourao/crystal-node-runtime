# @crystal-node/runtime

Meta-pacote que reexporta todos os módulos CrystalNode (API compatível com 1.0).

Instala automaticamente:

- `@crystal-node/core`
- `@crystal-node/controller`
- `@crystal-node/engine-devbox`
- `@crystal-node/engine-puppeteer`
- `@crystal-node/engine-wkhtmltopdf`
- `@crystal-node/engine-weasyprint`
- `@crystal-node/routes`

```bash
npm install @crystal-node/runtime
# + peers do engine que for usar (puppeteer/vash/express/…)
```

Para instalar **só** um engine, use o pacote específico (ex.: `@crystal-node/engine-puppeteer`).

Docs: [site do projeto](https://msmourao.github.io/crystal-node-runtime/) · [Sponsors](https://github.com/sponsors/msmourao)
