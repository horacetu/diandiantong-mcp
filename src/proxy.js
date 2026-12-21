import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { ListToolsRequestSchema, CallToolRequestSchema } from '@modelcontextprotocol/sdk/types.js';

export const DEFAULT_BASE = 'https://gotoshop-ai.com/ddtclaw';
const CALL_TIMEOUT_MS = 120_000;

export function endpointFor(base, industryId) {
  return `${base.replace(/\/+$/, '')}/mcp/${industryId}`;
}

// Connects to the remote HTTP service. Without a key no Authorization header is sent:
// the tool catalog is public, and the service itself answers tool calls with guidance.
export async function connectRemote({ url, apiKey, version }) {
  const headers = apiKey ? { Authorization: `Bearer ${apiKey}` } : {};
  const transport = new StreamableHTTPClientTransport(new URL(url), { requestInit: { headers } });
  const client = new Client({ name: 'diandiantong-mcp', version });
  await client.connect(transport);
  return client;
}

// A stdio server that mirrors the remote one: same identity, instructions and tools.
export function createProxyServer(remote) {
  const info = remote.getServerVersion() ?? {};
  const server = new Server(
    { name: info.name ?? 'diandiantong', title: info.title, version: info.version ?? '0.0.0' },
    { capabilities: { tools: {} }, instructions: remote.getInstructions() },
  );

  server.setRequestHandler(ListToolsRequestSchema, (request) => remote.listTools(request.params));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    try {
      return await remote.callTool(request.params, undefined, { timeout: CALL_TIMEOUT_MS });
    } catch (err) {
      // Transport failures become a tool error the assistant can read and report.
      return {
        isError: true,
        content: [{ type: 'text', text: `调用店店通 MCP 服务失败：${err?.message ?? String(err)}` }],
      };
    }
  });

  return server;
}
