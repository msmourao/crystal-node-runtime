# @crystal-node/core

Núcleo compartilhado do CrystalNode Runtime:

- helpers Crystal para templates Vash (`crystal-functions-runtime`)
- utilitários de chrome/header/footer e suppress por página (`pdf-chrome-suppress`)

```bash
npm install @crystal-node/core
```

```js
const { crystalFunctionsRuntime, pdfChromeSuppress } = require('@crystal-node/core');
// ou subpaths:
// require('@crystal-node/core/crystal-functions-runtime')
// require('@crystal-node/core/pdf-chrome-suppress')
```

`pdf-lib` é peer opcional (só para merge/suppress avançado).

Docs: [site do projeto](https://msmourao.github.io/crystal-node-runtime/) · [Sponsors](https://github.com/sponsors/msmourao)
