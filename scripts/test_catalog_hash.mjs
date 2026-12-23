import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';

// Include the focused interaction regressions in the existing PR test entrypoint.
import './test_cerulean_interactions.mjs';

// Compile the actual TypeScript module with the project's existing compiler.
// Its exported pure helpers take explicit hashes, so these tests need no DOM.
const require = createRequire(import.meta.url);
const source = readFileSync(new URL('../src/hooks/useRouterState.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const mod = { exports: {} };
new Function('require', 'module', 'exports', compiled)(require, mod, mod.exports);
const { DEFAULT_FILTER, parseHash, restoreCatalogFilter, buildCatalogHash } = mod.exports;

test('catalog hashes round-trip all sort choices with combined filters', () => {
  for (const sort of ['date_desc', 'date_asc', 'rating_desc', 'comment_len']) {
    const filter = { ...DEFAULT_FILTER, q: '昭和 & 电影', country: '日本', onlyComments: true, sort };
    const hash = buildCatalogHash(filter);
    assert.deepEqual(restoreCatalogFilter(parseHash(hash)), filter);
    assert.equal(new URLSearchParams(hash.split('?')[1]).has('sort'), sort !== DEFAULT_FILTER.sort);
  }
});

test('opening bare catalog link clears prior search and sort', () => {
  const old = restoreCatalogFilter(parseHash('#catalog?q=先前&sort=rating_desc'));
  assert.notDeepEqual(old, DEFAULT_FILTER);
  assert.deepEqual(restoreCatalogFilter(parseHash('#catalog')), DEFAULT_FILTER);
  assert.equal(buildCatalogHash(DEFAULT_FILTER), '#catalog');
});

test('unknown sort does not poison state', () => {
  assert.equal(restoreCatalogFilter(parseHash('#catalog?sort=unrecognized')).sort, 'date_desc');
});

test('non-catalog hashes do not reset the saved catalog filter', () => {
  assert.equal(restoreCatalogFilter(parseHash('#essays/coming-of-age')), null);
  assert.equal(restoreCatalogFilter(parseHash('#film/123')), null);
  assert.equal(restoreCatalogFilter(parseHash('#magazine')), null);
});
