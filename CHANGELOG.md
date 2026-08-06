# Changelog

Todas as mudanças notáveis deste monorepo.

O formato segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/),
e este projeto adere a [SemVer](https://semver.org/lang/pt-BR/).

## [1.1.0] - 2026-08-06

### Changed

- Monorepo com pacotes publicados separadamente:
  - `@crystal-node/core`
  - `@crystal-node/controller`
  - `@crystal-node/engine-puppeteer`
  - `@crystal-node/engine-wkhtmltopdf`
  - `@crystal-node/engine-weasyprint`
  - `@crystal-node/engine-devbox`
  - `@crystal-node/routes`
  - `@crystal-node/runtime` (meta-pacote / umbrella, API compatível)
- Documentação HTML para GitHub Pages em `docs/*.html`
- Script `npm run publish:all` para publicar na ordem de dependência

### Fixed

- (heranado de 1.0.1) peer `vash` em `>=0.12.4`

## [1.0.1] - 2026-08-05

### Fixed

- Peer `vash` corrigido de `>=1.20` (versão inexistente) para `>=0.12.4`

## [1.0.0] - 2026-08-04

### Added

- Primeira publicação monolítica `@crystal-node/runtime`

[1.1.0]: https://github.com/msmourao/crystal-node-runtime/releases/tag/v1.1.0
[1.0.1]: https://github.com/msmourao/crystal-node-runtime/releases/tag/v1.0.1
[1.0.0]: https://github.com/msmourao/crystal-node-runtime/releases/tag/v1.0.0
