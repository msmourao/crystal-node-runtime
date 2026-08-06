# Publicar pacotes `@crystal-node/*` no npm

O repo é um **monorepo** (npm workspaces). A raiz não é publicada; cada pasta em `packages/` é um pacote.

Versão alinhada atual: **1.1.0**

## Ordem de publish

1. `@crystal-node/core`
2. `@crystal-node/controller`
3. `@crystal-node/engine-wkhtmltopdf`
4. `@crystal-node/engine-puppeteer`
5. `@crystal-node/engine-weasyprint`
6. `@crystal-node/engine-devbox`
7. `@crystal-node/routes`
8. `@crystal-node/runtime` (meta-pacote por último)

## Comandos

```bash
cd crystal-node-runtime
npm install
npm test
npm login
npm run publish:all
```

Manual:

```bash
npm publish -w @crystal-node/core --access public
npm publish -w @crystal-node/controller --access public
npm publish -w @crystal-node/engine-wkhtmltopdf --access public
npm publish -w @crystal-node/engine-puppeteer --access public
npm publish -w @crystal-node/engine-weasyprint --access public
npm publish -w @crystal-node/engine-devbox --access public
npm publish -w @crystal-node/routes --access public
npm publish -w @crystal-node/runtime --access public
```

## GitHub Pages

Pasta `docs/` com `index.html` e páginas HTML. Em Settings → Pages, escolha branch `main` e folder `/docs`.

## Consumo

Ver [instalacao.html](./instalacao.html) ou o README da raiz.
