// Run against this draft or a directory containing both vendored modules.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const directory = process.argv[2];
const moduleUrl = name => directory ? pathToFileURL(resolve(directory, name)) : new URL(name, import.meta.url);
const { parseManifest } = await import(moduleUrl('parse-manifest.mjs'));
const { checkRuntime } = await import(moduleUrl('check-runtime.mjs'));
const cases = JSON.parse(readFileSync(new URL('fixtures/cases.json', import.meta.url), 'utf8'));
const parse = input => input === undefined ? undefined : parseManifest(input);

for (const item of cases) {
  const result = checkRuntime(parse(item.runtime), parse(item.capabilities));
  assert.equal(result.status, item.status, item.name);
  assert.deepEqual(result.missing, item.missing, item.name);
  const warns = ['missing', 'unknown', 'invalid'].includes(item.status);
  assert.equal(result.warnings.length, warns ? 1 : 0, item.name);
}
console.log('Passed ' + cases.length + ' Agent Runtime Manifest 0.1 fixtures.');
