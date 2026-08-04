# Copiar esta pasta para o repositório público

Objetivo: o conteúdo desta pasta vira a **raiz** de  
`https://github.com/msmourao/crystal-node-runtime`.

Pacote npm: `@crystal-node/runtime`.

## O que copiar

Copie **tudo** dentro desta pasta, incluindo ficheiros ocultos:

```
.github/          # FUNDING.yml + CI
.gitignore
.npmignore
CHANGELOG.md
CONTRIBUTING.md
LICENSE
README.md
SPONSORS.md
package.json
index.js
index.d.ts
docs/
examples/
lib/
test/
```

Não copie a monorepo do converter (`crystalreports-to-devbox-converter`).

## Depois de criar o repo

```bash
mkdir crystal-node-runtime && cd crystal-node-runtime
# colar os ficheiros
git init
git add .
git commit -m "Initial import of @crystal-node/runtime 1.0.0"
git branch -M main
git remote add origin git@github.com:msmourao/crystal-node-runtime.git
git push -u origin main
```

1. Em GitHub → Settings → Sponsors: garantir perfil `msmourao` ativo (botão Sponsor)
2. Seguir [docs/publicacao-npm.md](./docs/publicacao-npm.md) para o npm

## Sincronização com o converter

Na monorepo do converter, os JS canónicos dos engines também vivem em `RuntimeAssets/`.  
Ao trazer correções do converter, copie os `report-engine-*.js` / `pdf-chrome-suppress.js` / controllers para `lib/` antes de publicar uma nova versão.
