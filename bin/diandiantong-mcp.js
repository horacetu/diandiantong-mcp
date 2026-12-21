#!/usr/bin/env node
// stdout carries the MCP protocol only; every message for people goes to stderr.
import { readFileSync } from 'node:fs';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { INDUSTRIES, resolveIndustry } from '../src/industries.js';
import { DEFAULT_BASE, endpointFor, connectRemote, createProxyServer } from '../src/proxy.js';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

const industryLines = INDUSTRIES.map((i) => `  ${i.id.padEnd(28)}${i.name}：${i.summary}`).join('\n');

const usage = `用法：diandiantong-mcp <行业>

把店店通开放平台的行业 MCP 服务接入只支持本地 stdio 的 AI 客户端。

行业（可写英文 ID 或中文名）：
${industryLines}

环境变量：
  DDT_API_KEY     开放平台 API Key（查看工具目录不需要；调用工具需要）
  DDT_OPEN_BASE   接口根地址，默认 ${DEFAULT_BASE}

示例：DDT_API_KEY=你的Key npx -y diandiantong-mcp catering
获取 API Key：https://gotoshop-ai.com/open-platform.html`;

const args = process.argv.slice(2);

if (args.includes('--help') || args.includes('-h')) {
  process.stdout.write(`${usage}\n`);
  process.exit(0);
}
if (args.includes('--version') || args.includes('-v')) {
  process.stdout.write(`${version}\n`);
  process.exit(0);
}
if (args.includes('--list')) {
  process.stdout.write(`${industryLines}\n`);
  process.exit(0);
}

const industry = resolveIndustry(args[0]);
if (!industry) {
  process.stderr.write(`${args[0] ? `不支持的行业：${args[0]}\n\n` : ''}${usage}\n`);
  process.exit(2);
}

const url = endpointFor(process.env.DDT_OPEN_BASE || DEFAULT_BASE, industry.id);

let remote;
try {
  remote = await connectRemote({ url, apiKey: process.env.DDT_API_KEY, version });
} catch (err) {
  process.stderr.write(`无法连接店店通 MCP 服务（${url}）：${err?.message ?? String(err)}\n`);
  process.exit(1);
}

const server = createProxyServer(remote);
const transport = new StdioServerTransport();
transport.onclose = () => {
  remote.close().finally(() => process.exit(0));
};
await server.connect(transport);
