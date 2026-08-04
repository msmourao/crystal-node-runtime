# Publicar `@crystal-node/runtime` no npm

**Nome do pacote:** `@crystal-node/runtime`  
(= scope `crystal-node` + nome `runtime`)

**Repositório GitHub alvo:** `https://github.com/msmourao/crystal-node-runtime`

## Criar o repositório com o nome correto

1. Crie o repo vazio `https://github.com/msmourao/crystal-node-runtime`
2. Copie **todo** o conteúdo desta pasta para lá (ver [copiar-para-repo.md](./copiar-para-repo.md))
3. Ative **GitHub Sponsors** no perfil `msmourao` (o ficheiro `.github/FUNDING.yml` já aponta para aí)
4. Publique no npm (abaixo)

## Pré-requisitos

1. Conta no [npmjs.com](https://www.npmjs.com/)
2. Scope/organização npm **`crystal-node`** (necessário para publicar `@crystal-node/...`)
3. Node.js **>= 14**
4. Sponsors (opcional mas recomendado): https://github.com/sponsors/msmourao

Criar organização no npm: https://www.npmjs.com/org/create

## Checklist antes do primeiro publish

```bash
cd crystal-node-runtime   # raiz do repo novo
npm test
npm run pack:dry
npm login
```

Confirme:

- `"name"` = `@crystal-node/runtime`
- `"version"` em `package.json` (atual: `1.0.0`)
- `repository` / `homepage` / `bugs` / `funding` apontam para `msmourao/crystal-node-runtime`
- `.github/FUNDING.yml` → `github: msmourao`

## Publicar

```bash
npm publish --access public
```

`publishConfig.access` já está `public`.

## Depois do publish

```bash
npm install @crystal-node/runtime
```

Tag Git sugerida:

```bash
git tag v1.0.0
git push origin main --tags
```

## Versionamento (SemVer)

| Mudança | Versão |
|---|---|
| Correção compatível | patch (`1.1.x`) |
| Nova API compatível | minor (`1.x.0`) |
| Quebra de contrato model/controller | major (`x.0.0`) |

```bash
npm version patch
npm publish --access public
git push && git push --tags
```

## O que entra no tarball

Campo `"files"` do `package.json`:

- `index.js`, `index.d.ts`, `lib/`
- `docs/`, `examples/`, `README.md`, `LICENSE`, `CHANGELOG.md`, `SPONSORS.md`

**Não** entram: `test/`, `.github/` (Sponsors continua no GitHub via `FUNDING.yml` no repo).

Peers (`puppeteer`, `vash`, `express`, `pdf-lib`) **não** são empacotados — a app hospedeira instala conforme [engines-pdf.md](./engines-pdf.md).

## Consumo a partir do Git

```bash
npm install git+https://github.com/msmourao/crystal-node-runtime.git
```

## Checklist final

1. Repo `msmourao/crystal-node-runtime` com **esta pasta como raiz**
2. `npm test` verde; `npm run pack:dry` ok
3. Scope npm `crystal-node` criado; conta com direito de publish
4. `npm login` → `npm publish --access public`
5. `git tag v1.0.0 && git push origin main --tags`
6. Confirmar https://www.npmjs.com/package/@crystal-node/runtime e botão **Sponsor** no GitHub
