// Runs scripts/check-articles.mjs: the blog must pass the same gate the build runs (task ofzusg).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('check-articles passes on static/blog (titles, meta, canonicals, internal links, SRI, sitemap)', () => {
  const r = spawnSync(process.execPath, [join(root, 'scripts', 'check-articles.mjs'), '--quiet'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /0 error\(s\)/);
});
