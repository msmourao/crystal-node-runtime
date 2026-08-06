#!/usr/bin/env node
'use strict';

/**
 * Publica os pacotes @crystal-node/* na ordem de dependência.
 *
 * Uso (na raiz do monorepo, já logado no npm):
 *   npm run publish:all
 *
 * Ou manualmente:
 *   npm publish -w @crystal-node/core --access public
 *   ...
 */

const { spawnSync } = require('child_process');

const ORDER = [
  '@crystal-node/core',
  '@crystal-node/controller',
  '@crystal-node/engine-wkhtmltopdf',
  '@crystal-node/engine-puppeteer',
  '@crystal-node/engine-weasyprint',
  '@crystal-node/engine-devbox',
  '@crystal-node/routes',
  '@crystal-node/runtime'
];

function run(cmd, args) {
  console.log('\n>', cmd, args.join(' '));
  const r = spawnSync(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32' });
  if (r.status !== 0) {
    process.exit(r.status == null ? 1 : r.status);
  }
}

console.log('CrystalNode — publish all packages in dependency order');
run('npm', ['test']);

ORDER.forEach(function (pkg) {
  run('npm', ['publish', '-w', pkg, '--access', 'public']);
});

console.log('\nOK — todos publicados.');
console.log('Confira: https://www.npmjs.com/org/crystal-node');
