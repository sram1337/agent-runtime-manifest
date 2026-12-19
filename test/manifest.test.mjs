import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import Ajv from 'ajv/dist/2020.js';
import { checkRuntime } from '../check-runtime.mjs';
import { parseManifest, MAX_MANIFEST_BYTES } from '../parse-manifest.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = path => readFileSync(new URL('../' + path, import.meta.url));
const json = path => JSON.parse(read(path).toString());
const cli = (...args) => JSON.parse(execFileSync(process.execPath, ['cli.mjs', ...args], { cwd: root }));
const validAgent = { version: '0.1', requires: [] };
const validHost = { version: '0.1', capabilities: [] };
const ajv = new Ajv();
const isAgent = ajv.compile(json('schemas/runtime.schema.json'));
const isHost = ajv.compile(json('schemas/capabilities.schema.json'));

test('all shared conformance examples', () => {
  execFileSync(process.execPath, ['conformance.mjs'], { cwd: root });
});

test('both schemas agree with the checker on each present input', () => {
  for (const fixture of json('fixtures/cases.json')) {
    if (fixture.runtime !== undefined) {
      const agent = parseManifest(fixture.runtime);
      assert.equal(isAgent(agent), checkRuntime(agent, validHost).status !== 'invalid', fixture.name);
    }
    if (fixture.capabilities !== undefined) {
      const host = parseManifest(fixture.capabilities);
      assert.equal(isHost(host), checkRuntime(validAgent, host).status !== 'invalid', fixture.name);
    }
  }
});

test('ID and array boundaries and exact spelling', () => {
  const ids = Array.from({ length: 256 }, (_, i) => 'service.op' + i);
  const fixtures = [
    [[], true], [ids, true], [[...ids, 'service.extra'], false],
    [['a.' + 'x'.repeat(126)], true], [['a.' + 'x'.repeat(127)], false],
    [['org.example.new-tool2', 'web.v2.read'], true],
    ...['Web.read', 'web', 'web..read', '.web.read', 'web.2read', 'web.read\n',
        'web.read ', ' web.read', 'web.*', 'web.read-', 'web.--read',
        'web.é', 'a.foo--bar', 'a_b.get', null, 1, false, {}].map(id => [[id], false])
  ];
  for (const [list, ok] of fixtures) {
    const agent = { ...validAgent, requires: list };
    const host = { ...validHost, capabilities: list };
    assert.equal(isAgent(agent), ok);
    assert.equal(isHost(host), ok);
    assert.equal(checkRuntime(agent, host).status, ok ? 'ok' : 'invalid');
  }
});

test('accept UTF-8, block/flow syntax and JSON, reject unsafe or oversized inputs', () => {
  const text = 'version: "0.1"\nrequires: []\n';
  const bytes = Buffer.from(text.padEnd(MAX_MANIFEST_BYTES));
  assert.deepEqual(parseManifest(bytes), validAgent);
  assert.deepEqual(parseManifest('\uFEFF---\n' + text + '# comment\n...\n'), validAgent);
  assert.deepEqual(parseManifest(JSON.stringify(validAgent)), validAgent);
  assert.deepEqual(parseManifest('version: "0.1"\nrequires:\n  - web.read\n').requires, ['web.read']);
  for (const bad of [
    bytes.toString() + ' ', Buffer.concat([bytes, Buffer.from(' ')]),
    Buffer.concat([Buffer.from(text + '# '), Buffer.of(0xff)]),
    'version: "0.1"\nrequires: [*unknown]', '%YAML 1.1\n---\n' + text,
    'version: "0.1"\nrequires: !madeup [web.read]', '---\n[]', 'null', undefined, 1
  ]) assert.equal(parseManifest(bad), null);
});

test('invalid inputs never invent missing IDs or echo hidden values', () => {
  for (const [agent, host, file] of [
    [null, undefined, 'runtime.yaml'],
    [{ ...validAgent, hidden: 'hidden-value' }, null, 'runtime.yaml'],
    [validAgent, { ...validHost, capabilities: ['hidden-value'] }, 'capabilities.yaml']
  ]) {
    const result = checkRuntime(agent, host);
    assert.equal(result.status, 'invalid');
    assert.deepEqual(result.missing, []);
    assert.ok(result.warnings[0].includes(file));
    assert.ok(!JSON.stringify(result).includes('hidden-value'));
  }
});

test('pure comparator keeps the agent order and leaves both inputs intact', () => {
  const agent = Object.freeze({ version: '0.1', requires: Object.freeze(['web.search', 'web.read']) });
  const host = Object.freeze({ version: '0.1', capabilities: Object.freeze(['browser.open']) });
  const first = checkRuntime(agent, host);
  assert.deepEqual(first.missing, agent.requires);
  assert.deepEqual(checkRuntime(agent, host), first);
});

test('CLI keeps every compatibility result advisory', () => {
  const agent = 'examples/loam/runtime.yaml';
  const host = 'examples/host/capabilities.yaml';
  assert.equal(cli(agent, host).status, 'ok');
  assert.deepEqual(cli(agent, 'examples/offline/capabilities.yaml').missing, ['web.search', 'web.read']);
  assert.equal(cli('absent.yaml', host).status, 'undeclared');
  assert.equal(cli(agent, 'absent.yaml').status, 'unknown');
  assert.equal(cli(agent, 'package.json').status, 'invalid');
  assert.equal(spawnSync(process.execPath, ['cli.mjs'], { cwd: root }).status, 2);
});
