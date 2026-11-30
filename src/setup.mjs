/**
 * Ready-to-paste setup snippets and live endpoint health checks for VaultTalk MCP.
 */

import { DEFAULT_MCP_URL } from './bridge.mjs';

export const CHATGPT_PLUGIN_URL =
  'https://chatgpt.com/plugins/plugin_asdk_app_6afda2676f348191bf3964855e715fd6';

export const GUIDE_URLS = Object.freeze({
  en: 'https://vaulttalk.fyi/en/mcp-meeting-notes',
  th: 'https://vaulttalk.fyi/guides/chatgpt-claude-mcp',
  support: 'https://vaulttalk.fyi/support',
});

export const SUPPORTED_CLIENTS = Object.freeze([
  'claude-code',
  'cursor',
  'claude-desktop',
  'codex',
  'vscode',
  'windsurf',
  'gemini',
  'claude-web',
  'chatgpt',
]);

export function getSetupInstructions(client = 'all', url = DEFAULT_MCP_URL) {
  const key = String(client || 'all').toLowerCase().trim();

  const snippets = {
    'claude-code': [
      '# Claude Code (CLI) — 1-command Remote MCP setup (OAuth)',
      `claude mcp add --transport http vaulttalk ${url}`,
    ].join('\n'),

    cursor: [
      '# Cursor (~/.cursor/mcp.json or .cursor/mcp.json)',
      JSON.stringify(
        {
          mcpServers: {
            vaulttalk: {
              url,
            },
          },
        },
        null,
        2,
      ),
    ].join('\n'),

    'claude-desktop': [
      '# Claude Desktop (claude_desktop_config.json)',
      JSON.stringify(
        {
          mcpServers: {
            vaulttalk: {
              command: 'npx',
              args: ['-y', 'vaulttalk-mcp'],
            },
          },
        },
        null,
        2,
      ),
      '# Tip: Or set env { "VAULTTALK_MCP_TOKEN": "vt_mcp_..." } for zero-dependency Bearer mode.',
    ].join('\n'),

    codex: [
      '# OpenAI Codex CLI (~/.codex/config.toml)',
      '[mcp_servers.vaulttalk]',
      `url = "${url}"`,
    ].join('\n'),

    vscode: [
      '# VS Code (.vscode/mcp.json)',
      JSON.stringify(
        {
          servers: {
            vaulttalk: {
              type: 'http',
              url,
            },
          },
        },
        null,
        2,
      ),
    ].join('\n'),

    windsurf: [
      '# Windsurf (~/.codeium/windsurf/mcp_config.json)',
      JSON.stringify(
        {
          mcpServers: {
            vaulttalk: {
              serverUrl: url,
            },
          },
        },
        null,
        2,
      ),
    ].join('\n'),

    gemini: [
      '# Gemini CLI (~/.gemini/settings.json)',
      JSON.stringify(
        {
          mcpServers: {
            vaulttalk: {
              httpUrl: url,
            },
          },
        },
        null,
        2,
      ),
    ].join('\n'),

    'claude-web': [
      '# Claude Web (claude.ai)',
      '1. Open Customize -> Connectors -> Add custom connector',
      '2. Name: VaultTalk',
      `3. Remote MCP Server URL: ${url}`,
      '4. Click Connect and authorize with your VaultTalk account (0 credits).',
    ].join('\n'),

    chatgpt: [
      '# ChatGPT',
      `1. Open the VaultTalk ChatGPT Plugin: ${CHATGPT_PLUGIN_URL}`,
      '2. Click Connect and sign in with your VaultTalk account via OAuth (0 credits).',
    ].join('\n'),
  };

  if (key === 'all') {
    return [
      `VaultTalk Remote MCP Server: ${url}`,
      `Docs (EN): ${GUIDE_URLS.en}`,
      `Docs (TH): ${GUIDE_URLS.th}`,
      '',
      ...SUPPORTED_CLIENTS.map((name) => snippets[name]),
    ].join('\n\n');
  }

  if (!snippets[key]) {
    return null;
  }

  return snippets[key];
}

export async function checkRemoteEndpoint(url = DEFAULT_MCP_URL, fetchImpl = globalThis.fetch) {
  const origin = new URL(url).origin;
  const prmUrl = `${origin}/.well-known/oauth-protected-resource`;
  const asUrl = `${origin}/.well-known/oauth-authorization-server`;

  const [prmRes, asRes] = await Promise.all([fetchImpl(prmUrl), fetchImpl(asUrl)]);
  if (!prmRes.ok) {
    throw new Error(`Protected resource metadata returned HTTP ${prmRes.status} (${prmUrl})`);
  }
  if (!asRes.ok) {
    throw new Error(`Authorization server metadata returned HTTP ${asRes.status} (${asUrl})`);
  }

  const prm = await prmRes.json();
  const asMeta = await asRes.json();
  return {
    ok: true,
    resource: prm.resource || url,
    resourceName: prm.resource_name || 'VaultTalk',
    documentation: prm.resource_documentation || GUIDE_URLS.en,
    scopes: prm.scopes_supported || [],
    grantTypes: asMeta.grant_types_supported || [],
    cors: prmRes.headers.get('access-control-allow-origin') || '',
  };
}
