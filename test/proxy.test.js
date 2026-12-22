import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { ListToolsRequestSchema, CallToolRequestSchema } from '@modelcontextprotocol/sdk/types.js';

const BIN = fileURLToPath(new URL('../bin/diandiantong-mcp.js', import.meta.url));

// A stand-in for one industry endpoint: stateless streamable HTTP, like the real service.
const seen = { paths: [], auth: [], calls: [] };
let httpServer;
let base;

function buildMockServer(authorization) {
  const server = new Server(
    { name: 'mock-retail', title: '模拟零售服务', version: '9.9.9' },
    { capabilities: { tools: {} }, instructions: '模拟服务说明' },
  );
  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [
      { name: 'echo', title: '回显', description: '原样返回参数', inputSchema: { type: 'object', properties: { text: { type: 'string' } } } },
      { name: 'fail', title: '失败', description: '总是返回业务错误', inputSchema: { type: 'object', properties: {} } },
    ],
  }));
  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    seen.calls.push({ name: req.params.name, authorization });
    if (!authorization) {
      return { isError: true, content: [{ type: 'text', text: '调用失败（HTTP 401）：API Key 缺失或无效。' }] };
    }
    if (req.params.name === 'fail') {
      return { isError: true, content: [{ type: 'text', text: '模拟业务错误' }] };
    }
    return { content: [{ type: 'text', text: JSON.stringify({ echo: req.params.arguments?.text ?? null }) }] };
  });
  return server;
}

before(async () => {
  httpServer = http.createServer(async (req, res) => {
    seen.paths.push(req.url);
    seen.auth.push(req.headers.authorization ?? null);
    if (req.method !== 'POST' || req.url !== '/ddtclaw/mcp/retail') {
      res.writeHead(404).end();
      return;
    }
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    const server = buildMockServer(req.headers.authorization);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on('close', () => { transport.close(); server.close(); });
    await server.connect(transport);
    await transport.handleRequest(req, res, body);
  });
  await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${httpServer.address().port}/ddtclaw`;
});

after(() => {
  httpServer.closeAllConnections();
  httpServer.close();
});

async function connectProxy(industry, env) {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [BIN, industry],
    env: { PATH: process.env.PATH, DDT_OPEN_BASE: base, ...env },
    stderr: 'pipe',
  });
  const client = new Client({ name: 'test-client', version: '0.0.1' });
  await client.connect(transport);
  return client;
}

test('forwards server info, tool list and calls with the API key header', async () => {
  seen.calls.length = 0;
  const client = await connectProxy('retail', { DDT_API_KEY: 'test-key' });
  try {
    assert.equal(client.getServerVersion().title, '模拟零售服务');
    assert.equal(client.getInstructions(), '模拟服务说明');
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map((t) => t.name), ['echo', 'fail']);
    assert.equal(tools[0].title, '回显');
    const result = await client.callTool({ name: 'echo', arguments: { text: '静安大悦城' } });
    assert.equal(result.isError, undefined);
    assert.deepEqual(JSON.parse(result.content[0].text), { echo: '静安大悦城' });
    assert.deepEqual(seen.calls, [{ name: 'echo', authorization: 'Bearer test-key' }]);
  } finally {
    await client.close();
  }
});

test('without a key it sends no Authorization header and passes the service guidance through', async () => {
  seen.calls.length = 0;
  const client = await connectProxy('retail', {});
  try {
    const { tools } = await client.listTools();
    assert.equal(tools.length, 2);
    const result = await client.callTool({ name: 'echo', arguments: { text: 'x' } });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /API Key 缺失/);
    assert.deepEqual(seen.calls, [{ name: 'echo', authorization: undefined }]);
  } finally {
    await client.close();
  }
});

test('passes tool-level errors through unchanged', async () => {
  const client = await connectProxy('retail', { DDT_API_KEY: 'test-key' });
  try {
    const result = await client.callTool({ name: 'fail', arguments: {} });
    assert.equal(result.isError, true);
    assert.equal(result.content[0].text, '模拟业务错误');
  } finally {
    await client.close();
  }
});

test('accepts the Chinese industry name as an alias of the industry id', async () => {
  seen.paths.length = 0;
  const client = await connectProxy('零售', { DDT_API_KEY: 'test-key' });
  try {
    await client.listTools();
    assert.ok(seen.paths.every((p) => p === '/ddtclaw/mcp/retail'));
  } finally {
    await client.close();
  }
});

test('turns a lost connection during a call into a tool error instead of crashing', async () => {
  const client = await connectProxy('retail', { DDT_API_KEY: 'test-key' });
  try {
    await client.listTools();
    const port = httpServer.address().port;
    httpServer.closeAllConnections();
    await new Promise((resolve) => httpServer.close(resolve));
    const result = await client.callTool({ name: 'echo', arguments: { text: 'x' } });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /调用店店通 MCP 服务失败/);
    await new Promise((resolve) => httpServer.listen(port, '127.0.0.1', resolve));
  } finally {
    await client.close();
  }
});

test('rejects an unknown industry and lists the valid ones', () => {
  const r = spawnSync(process.execPath, [BIN, 'hotel'], { encoding: 'utf8', env: { PATH: process.env.PATH } });
  assert.equal(r.status, 2);
  assert.equal(r.stdout, '');
  for (const id of ['catering', 'retail', 'auto-service', 'hardware-building-materials', 'mall']) {
    assert.match(r.stderr, new RegExp(id));
  }
});

test('exits with an error when the service cannot be reached at startup', () => {
  const r = spawnSync(process.execPath, [BIN, 'retail'], {
    encoding: 'utf8',
    input: '',
    timeout: 20000,
    env: { PATH: process.env.PATH, DDT_OPEN_BASE: 'http://127.0.0.1:9/ddtclaw' },
  });
  assert.equal(r.status, 1);
  assert.equal(r.stdout, '');
  assert.match(r.stderr, /无法连接店店通 MCP 服务/);
});

test('--list prints the industries and exits cleanly', () => {
  const r = spawnSync(process.execPath, [BIN, '--list'], { encoding: 'utf8' });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /catering\s+餐饮/);
  assert.match(r.stdout, /hardware-building-materials\s+五金建材/);
  assert.match(r.stdout, /mall\s+商场/);
});
