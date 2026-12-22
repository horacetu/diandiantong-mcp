import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { INDUSTRIES } from '../src/industries.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const pkg = JSON.parse(read('package.json'));
const entry = JSON.parse(read('server.json'));

test('the directory entry points at exactly this package version', () => {
  assert.equal(entry.name, pkg.mcpName);
  assert.equal(entry.version, pkg.version);
  assert.ok([...entry.description].length <= 100);
  const [listed] = entry.packages;
  assert.equal(listed.identifier, pkg.name);
  assert.equal(listed.version, pkg.version);
  assert.deepEqual(listed.packageArguments[0].choices, INDUSTRIES.map((i) => i.id));
});

test('every service is documented and has both client examples', () => {
  const readme = read('README.md');
  const http = Object.values(JSON.parse(read('examples/mcp-http.json')).mcpServers).map((s) => s.url.split('/').pop());
  const stdio = Object.values(JSON.parse(read('examples/mcp-stdio.json')).mcpServers).map((s) => s.args.at(-1));
  for (const { id } of INDUSTRIES) {
    assert.ok(readme.includes(`https://gotoshop-ai.com/ddtclaw/mcp/${id}`), id);
    assert.ok(http.includes(id) && stdio.includes(id), id);
  }
});
