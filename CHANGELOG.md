# Changelog

Todas as mudanças notáveis deste pacote.

O formato segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/),
e este projeto adere a [SemVer](https://semver.org/lang/pt-BR/).

## [1.0.1] - 2026-08-05

### Fixed

- Peer `vash` corrigido de `>=1.20` (versão inexistente) para `>=0.12.4`, para permitir `npm install`

## [1.0.0] - 2026-08-04

### Added

- Controllers comercial e dotnetrequest
- `crystal-functions-runtime`
- Engines: devbox, puppeteer, wkhtmltopdf, weasyprint
- `pdf-chrome-suppress` (suppress por página + merge PDF)
- `report-routes-runtime` (descoberta `*Report`)
- Estimativa de `marginTop` por faixa de chrome (`estimateChromeBandMarginMm` / `resolveMarginTopForChromeGroup`)
- WeasyPrint: `@top-left` / `@bottom-left` com `width: 100%`; remoção de secções suppressed no page-plan
- Puppeteer: inline de CSS com seletores `[data-section=…]` no `headerTemplate`
- Metadados npm `funding` (GitHub Sponsors) e estrutura de repo pronta para publish
- Documentação e exemplos

### Fixed

- Margem superior das páginas do QUADRO RESUMO (não reservar altura de CLAUSULAS)
- Clip do rótulo `PG` no chrome (overflow em caixas apertadas)
- WeasyPrint: header da pág. 2+ mostrando só o contador de página

[1.0.1]: https://github.com/msmourao/crystal-node-runtime/releases/tag/v1.0.1
[1.0.0]: https://github.com/msmourao/crystal-node-runtime/releases/tag/v1.0.0
