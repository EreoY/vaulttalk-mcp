import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { PassThrough } from 'node:stream';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  DEFAULT_MCP_URL,
  forwardJsonRpcMessage,
  parseMcpHttpBody,
  runStdioBridge,
} from '../src/bridge.mjs';
import {
  SUPPORTED_CLIENTS,
  checkRemoteEndpoint,
  getSetupInstructions,
} from '../src/setup.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

test('parseMcpHttpBody parses plain JSON, batch JSON, and SSE frames', () => {
  assert.deepEqual(parseMcpHttpBody('application/json', '{"jsonrpc":"2.0","id":1,"result":{}}'), [
    { jsonrpc: '2.0', id: 1, result: {} },
  ]);

  const sse = 'event: message\ndata: {"jsonrpc":"2.0","id":2,"result":{"ok":true}}\n\ndata: [DONE]\n\n';
  assert.deepEqual(parseMcpHttpBody('text/event-stream', sse), [
    { jsonrpc: '2.0', id: 2, result: { ok: true } },
  ]);

  assert.deepEqual(parseMcpHttpBody('application/json', '   '), []);
});

test('stdio bridge forwards JSON-RPC over Streamable HTTP and tracks MCP-Protocol-Version', async () => {
  const seenHeaders = [];
  const server = http.createServer((req, res) => {
    seenHeaders.push({
      auth: req.headers.authorization,
      version: req.headers['mcp-protocol-version'],
    });
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      const msg = JSON.parse(body);
      if (msg.method === 'notifications/initialized') {
        res.writeHead(202, { 'MCP-Protocol-Version': '2025-06-18' });
        res.end();
        return;
      }
      if (msg.method === 'initialize') {
        res.writeHead(200, {
          'Content-Type': 'application/json',
          'MCP-Protocol-Version': '2025-06-18',
        });
        res.end(
          JSON.stringify({
            jsonrpc: '2.0',
            id: msg.id,
            result: { protocolVersion: '2025-06-18', serverInfo: { name: 'vaulttalk-mcp' } },
          }),
        );
        return;
      }
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'MCP-Protocol-Version': req.headers['mcp-protocol-version'] || '2025-03-26',
      });
      res.end(JSON.stringify({ jsonrpc: '2.0', id: msg.id, result: { tools: ['list_projects'] } }));
    });
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const url = `http://127.0.0.1:${port}/mcp`;

  try {
    const input = new PassThrough();
    const output = new PassThrough();
    const stderr = new PassThrough();
    const chunks = [];
    output.on('data', (c) => chunks.push(c.toString('utf8')));

    const done = runStdioBridge({ input, output, stderr, url, token: 'vt_mcp_test_token' });
    input.write(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} })}\n`);
    input.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
    input.write(`${JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} })}\n`);
    input.end();
    await done;

    const lines = chunks
      .join('')
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line));

    assert.equal(lines.length, 2);
    assert.equal(lines[0].id, 1);
    assert.equal(lines[0].result.protocolVersion, '2025-06-18');
    assert.equal(lines[1].id, 2);
    assert.deepEqual(lines[1].result.tools, ['list_projects']);
    assert.equal(seenHeaders[0].auth, 'Bearer vt_mcp_test_token');
    assert.equal(seenHeaders[2].version, '2025-06-18');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('forwardJsonRpcMessage returns clear JSON-RPC error on 401 unauthorized', async () => {
  const mockFetch = async () =>
    new Response(JSON.stringify({ error: 'unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });

  const { responses } = await forwardJsonRpcMessage(
    { jsonrpc: '2.0', id: 9, method: 'tools/list' },
    { url: DEFAULT_MCP_URL, token: 'vt_mcp_bad', fetchImpl: mockFetch },
  );
  assert.equal(responses.length, 1);
  assert.equal(responses[0].id, 9);
  assert.equal(responses[0].error.code, -32001);
  assert.match(responses[0].error.message, /VAULTTALK_MCP_TOKEN/);
});

test('setup instructions cover every supported client and reject unknown names', () => {
  const all = getSetupInstructions('all');
  assert.match(all, /https:\/\/vaulttalk\.fyi\/mcp/);
  for (const client of SUPPORTED_CLIENTS) {
    const snippet = getSetupInstructions(client);
    assert.ok(snippet && snippet.length > 20, `Missing snippet for ${client}`);
  }
  assert.equal(getSetupInstructions('nonexistent-client'), null);
});

test('checkRemoteEndpoint validates OAuth discovery metadata', async () => {
  const mockFetch = async (target) => {
    if (target.endsWith('/.well-known/oauth-protected-resource')) {
      return new Response(
        JSON.stringify({
          resource: 'https://vaulttalk.fyi/mcp',
          resource_name: 'VaultTalk',
          resource_documentation: 'https://vaulttalk.fyi/en/mcp-meeting-notes',
          scopes_supported: ['meetings:read', 'meetings:write', 'tasks:write'],
        }),
        { status: 200, headers: { 'access-control-allow-origin': '*' } },
      );
    }
    return new Response(
      JSON.stringify({ grant_types_supported: ['authorization_code', 'refresh_token'] }),
      { status: 200 },
    );
  };

  const info = await checkRemoteEndpoint(DEFAULT_MCP_URL, mockFetch);
  assert.equal(info.ok, true);
  assert.equal(info.resourceName, 'VaultTalk');
  assert.equal(info.cors, '*');
  assert.ok(info.grantTypes.includes('refresh_token'));
});

test('package.json and server.json stay aligned with Official MCP Registry schema', () => {
  const pkg = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const srv = JSON.parse(readFileSync(path.join(ROOT, 'server.json'), 'utf8'));

  assert.equal(pkg.name, 'vaulttalk-mcp');
  assert.equal(pkg.mcpName, srv.name);
  assert.equal(pkg.version, srv.version);
  assert.equal(srv.name, 'io.github.EreoY/vaulttalk-mcp');
  assert.equal(srv.repository.url, 'https://github.com/EreoY/vaulttalk-mcp');
  assert.equal(srv.remotes[0].type, 'streamable-http');
  assert.equal(srv.remotes[0].url, DEFAULT_MCP_URL);
  assert.equal(srv.packages[0].registryType, 'npm');
  assert.equal(srv.packages[0].identifier, pkg.name);
  assert.equal(srv.packages[0].version, pkg.version);
  assert.ok(srv.description.length <= 100, 'Official MCP Registry caps description at 100 chars');
});
