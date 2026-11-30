/**
 * Thin zero-dependency stdio <-> Streamable HTTP bridge for VaultTalk Remote MCP.
 *
 * Used automatically when VAULTTALK_MCP_TOKEN (Personal MCP Token) is provided.
 * All business logic, tools, and auth stay on https://vaulttalk.fyi/mcp so clients
 * always receive server updates immediately without reinstalling this package.
 */

import readline from 'node:readline';

export const DEFAULT_MCP_URL = 'https://vaulttalk.fyi/mcp';
export const DEFAULT_PROTOCOL_VERSION = '2025-03-26';

/**
 * Parse a single HTTP response body (JSON or text/event-stream) into an array
 * of JSON-RPC message objects.
 */
export function parseMcpHttpBody(contentType, rawText) {
  const text = (rawText || '').trim();
  if (!text) return [];

  if ((contentType || '').toLowerCase().includes('text/event-stream')) {
    const messages = [];
    for (const block of text.split(/\r?\n\r?\n/)) {
      const dataLines = block
        .split(/\r?\n/)
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5).trim())
        .filter(Boolean);
      if (!dataLines.length) continue;
      const joined = dataLines.join('\n');
      if (joined === '[DONE]') continue;
      try {
        messages.push(JSON.parse(joined));
      } catch {
        // Ignore non-JSON SSE keepalive/comment frames.
      }
    }
    return messages;
  }

  const parsed = JSON.parse(text);
  return Array.isArray(parsed) ? parsed : [parsed];
}

/**
 * Build a JSON-RPC error object for transport/auth failures when a request id exists.
 */
export function makeJsonRpcError(id, code, message, data) {
  const err = { code, message };
  if (data !== undefined) err.data = data;
  return { jsonrpc: '2.0', id, error: err };
}

/**
 * Forward one JSON-RPC message over Streamable HTTP to the VaultTalk Remote MCP server.
 */
export async function forwardJsonRpcMessage(
  message,
  {
    url = DEFAULT_MCP_URL,
    token,
    protocolVersion = DEFAULT_PROTOCOL_VERSION,
    fetchImpl = globalThis.fetch,
  } = {},
) {
  if (!token) {
    throw new Error('VAULTTALK_MCP_TOKEN is required for direct bearer mode.');
  }

  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
    Authorization: `Bearer ${token}`,
  };
  if (protocolVersion) {
    headers['MCP-Protocol-Version'] = protocolVersion;
  }

  const res = await fetchImpl(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(message),
  });

  const echoedVersion = res.headers.get('mcp-protocol-version') || protocolVersion;

  if (res.status === 202 || res.status === 204) {
    return { responses: [], protocolVersion: echoedVersion };
  }

  const rawText = await res.text();
  if (res.status === 401) {
    const authHint =
      'Unauthorized (401): VAULTTALK_MCP_TOKEN is invalid or revoked. Generate a new Personal MCP Token at https://vaulttalk.fyi/login (Settings -> Connect external AI).';
    if (message && Object.prototype.hasOwnProperty.call(message, 'id') && message.id !== null) {
      return {
        responses: [makeJsonRpcError(message.id, -32001, authHint)],
        protocolVersion: echoedVersion,
      };
    }
    return { responses: [], protocolVersion: echoedVersion };
  }

  if (!res.ok) {
    const detail = rawText.slice(0, 400);
    if (message && Object.prototype.hasOwnProperty.call(message, 'id') && message.id !== null) {
      return {
        responses: [makeJsonRpcError(message.id, -32000, `VaultTalk MCP HTTP ${res.status}`, detail)],
        protocolVersion: echoedVersion,
      };
    }
    return { responses: [], protocolVersion: echoedVersion };
  }

  const contentType = res.headers.get('content-type') || '';
  const responses = parseMcpHttpBody(contentType, rawText);
  return { responses, protocolVersion: echoedVersion };
}

/**
 * Run a newline-delimited JSON-RPC stdio loop connected to VaultTalk Remote MCP.
 */
export function runStdioBridge({
  input = process.stdin,
  output = process.stdout,
  stderr = process.stderr,
  url = DEFAULT_MCP_URL,
  token,
  fetchImpl = globalThis.fetch,
} = {}) {
  let protocolVersion = DEFAULT_PROTOCOL_VERSION;
  const rl = readline.createInterface({ input, crlfDelay: Infinity });
  let chain = Promise.resolve();

  const handleLine = async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;

    let msg;
    try {
      msg = JSON.parse(trimmed);
    } catch (err) {
      stderr.write(`[vaulttalk-mcp] Ignoring invalid JSON on stdin: ${err.message}\n`);
      return;
    }

    try {
      const result = await forwardJsonRpcMessage(msg, {
        url,
        token,
        protocolVersion,
        fetchImpl,
      });
      protocolVersion = result.protocolVersion || protocolVersion;
      for (const reply of result.responses) {
        output.write(`${JSON.stringify(reply)}\n`);
      }
    } catch (err) {
      stderr.write(`[vaulttalk-mcp] Request error: ${err.message}\n`);
      if (msg && Object.prototype.hasOwnProperty.call(msg, 'id') && msg.id !== null) {
        output.write(`${JSON.stringify(makeJsonRpcError(msg.id, -32603, err.message))}\n`);
      }
    }
  };

  rl.on('line', (line) => {
    chain = chain.then(() => handleLine(line));
  });

  return new Promise((resolve) => {
    rl.on('close', () => {
      chain.finally(() => resolve());
    });
  });
}
