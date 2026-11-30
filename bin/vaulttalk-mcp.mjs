#!/usr/bin/env node
/**
 * vaulttalk-mcp CLI
 *
 * Modes:
 *   npx -y vaulttalk-mcp                 Start stdio bridge to https://vaulttalk.fyi/mcp
 *                                        (uses direct Bearer bridge if VAULTTALK_MCP_TOKEN is set,
 *                                         otherwise launches mcp-remote for browser OAuth login)
 *   npx -y vaulttalk-mcp setup [client]  Print ready-to-paste config for CLI / IDE / Web AI clients
 *   npx -y vaulttalk-mcp check           Verify live VaultTalk MCP OAuth discovery & connectivity
 */

import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { DEFAULT_MCP_URL, runStdioBridge } from '../src/bridge.mjs';
import {
  GUIDE_URLS,
  SUPPORTED_CLIENTS,
  checkRemoteEndpoint,
  getSetupInstructions,
} from '../src/setup.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));

function printHelp() {
  console.log(`vaulttalk-mcp v${pkg.version} — VaultTalk Remote MCP CLI & stdio bridge

Usage:
  npx -y vaulttalk-mcp [--url <mcp-url>]
      Connect stdio MCP clients (Claude Desktop, Cursor, IDEs) to VaultTalk Remote MCP.
      - With VAULTTALK_MCP_TOKEN env var: uses built-in zero-dependency Streamable HTTP bridge.
      - Without VAULTTALK_MCP_TOKEN: launches mcp-remote for 1-click browser OAuth login.

  npx -y vaulttalk-mcp setup [client]
      Print ready-to-paste setup commands/configs.
      Clients: all, ${SUPPORTED_CLIENTS.join(', ')}

  npx -y vaulttalk-mcp check [--url <mcp-url>]
      Verify VaultTalk MCP discovery endpoints are reachable.

  npx -y vaulttalk-mcp --version | --help

Environment variables:
  VAULTTALK_MCP_URL      Override MCP endpoint (default: ${DEFAULT_MCP_URL})
  VAULTTALK_MCP_TOKEN    Optional Personal MCP Token (vt_mcp_...) for headless/CI Bearer auth

Docs:
  EN: ${GUIDE_URLS.en}
  TH: ${GUIDE_URLS.th}`);
}

function parseUrlFlag(args) {
  const idx = args.indexOf('--url');
  if (idx !== -1 && args[idx + 1]) {
    return args[idx + 1];
  }
  return process.env.VAULTTALK_MCP_URL || DEFAULT_MCP_URL;
}

function runOAuthBridge(url) {
  const npxCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  const child = spawn(npxCmd, ['-y', 'mcp-remote', url], {
    stdio: 'inherit',
  });
  child.on('error', (err) => {
    console.error(`[vaulttalk-mcp] Failed to launch mcp-remote: ${err.message}`);
    console.error(
      '[vaulttalk-mcp] Tip: Connect natively via Streamable HTTP at ' +
        url +
        ' or set VAULTTALK_MCP_TOKEN for zero-dependency Bearer mode.',
    );
    process.exit(1);
  });
  child.on('exit', (code) => {
    process.exit(code ?? 0);
  });
}

async function main() {
  const args = process.argv.slice(2);
  const cmd = args[0];

  if (cmd === '-h' || cmd === '--help' || cmd === 'help') {
    printHelp();
    return;
  }

  if (cmd === '-v' || cmd === '--version') {
    console.log(pkg.version);
    return;
  }

  const url = parseUrlFlag(args);

  if (cmd === 'setup') {
    const clientArg = args[1] && !args[1].startsWith('--') ? args[1] : 'all';
    const text = getSetupInstructions(clientArg, url);
    if (!text) {
      console.error(`Unknown client "${clientArg}". Supported: all, ${SUPPORTED_CLIENTS.join(', ')}`);
      process.exit(1);
    }
    console.log(text);
    return;
  }

  if (cmd === 'check') {
    try {
      const info = await checkRemoteEndpoint(url);
      console.log(`OK — ${info.resourceName} MCP reachable at ${info.resource}`);
      console.log(`Scopes: ${info.scopes.join(', ')}`);
      console.log(`Grants: ${info.grantTypes.join(', ')}`);
      console.log(`CORS:   ${info.cors || 'none'}`);
      console.log(`Docs:   ${info.documentation}`);
    } catch (err) {
      console.error(`FAIL — ${err.message}`);
      process.exit(1);
    }
    return;
  }

  const token = (process.env.VAULTTALK_MCP_TOKEN || '').trim();
  if (token) {
    await runStdioBridge({ url, token });
    return;
  }

  runOAuthBridge(url);
}

main().catch((err) => {
  console.error(`[vaulttalk-mcp] Fatal error: ${err.message}`);
  process.exit(1);
});
