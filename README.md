# VaultTalk MCP Server (`vaulttalk-mcp`)

[![Website](https://img.shields.io/badge/Website-vaulttalk.fyi-F04E3D)](https://vaulttalk.fyi/)
[![MCP Endpoint](https://img.shields.io/badge/Remote%20MCP-Streamable%20HTTP-242722)](https://vaulttalk.fyi/en/mcp-meeting-notes)
[![npm version](https://img.shields.io/npm/v/vaulttalk-mcp)](https://www.npmjs.com/package/vaulttalk-mcp)
[![Glama MCP Server](https://glama.ai/mcp/servers/EreoY/vaulttalk-mcp/badges/score.svg)](https://glama.ai/mcp/servers/EreoY/vaulttalk-mcp)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

Connect **ChatGPT**, **Claude**, **Gemini**, **Cursor**, **Claude Code**, **Codex**, **VS Code**, and **Windsurf** directly to your **VaultTalk** AI meeting transcripts, summaries, project folders, and Kanban Action Cards via **Model Context Protocol (MCP)**.

- **Remote MCP Server URL:** `https://vaulttalk.fyi/mcp` (Streamable HTTP · OAuth 2.1 + PKCE + Dynamic Client Registration)
- **Cost to use MCP tools:** **0 VaultTalk credits** on every plan, including Free (new accounts start with a 400-credit / 200-minute welcome bonus + 120 free weekly credits for transcription)
- **Privacy:** Your audio, transcripts, and summaries stay private to your project folders and are never used to train public AI models.
- **Full Guides:** [English MCP Setup Guide](https://vaulttalk.fyi/en/mcp-meeting-notes) · [คู่มือเชื่อมต่อ MCP (ภาษาไทย)](https://vaulttalk.fyi/guides/chatgpt-claude-mcp) · [Download Bot-Free Desktop App](https://vaulttalk.fyi/download)

---

## Quick Start

### Option 1: Direct Remote MCP (Recommended — No Local Install Needed)

Most modern MCP clients connect directly to `https://vaulttalk.fyi/mcp` with 1-click OAuth:

- **ChatGPT:** Install the [VaultTalk ChatGPT Plugin](https://chatgpt.com/plugins/plugin_asdk_app_6afda2676f348191bf3964855e715fd6) and sign in with your VaultTalk account.
- **Claude Web (`claude.ai`):** Go to **Customize → Connectors → Add custom connector**, name it `VaultTalk`, paste `https://vaulttalk.fyi/mcp`, and authorize via OAuth.
- **Claude Code (CLI):**
  ```bash
  claude mcp add --transport http vaulttalk https://vaulttalk.fyi/mcp
  ```
- **Cursor (`~/.cursor/mcp.json` or `.cursor/mcp.json`):**
  ```json
  {
    "mcpServers": {
      "vaulttalk": {
        "url": "https://vaulttalk.fyi/mcp"
      }
    }
  }
  ```
- **VS Code (`.vscode/mcp.json`):**
  ```json
  {
    "servers": {
      "vaulttalk": {
        "type": "http",
        "url": "https://vaulttalk.fyi/mcp"
      }
    }
  }
  ```
- **OpenAI Codex CLI (`~/.codex/config.toml`):**
  ```toml
  [mcp_servers.vaulttalk]
  url = "https://vaulttalk.fyi/mcp"
  ```
- **Windsurf (`~/.codeium/windsurf/mcp_config.json`):**
  ```json
  {
    "mcpServers": {
      "vaulttalk": {
        "serverUrl": "https://vaulttalk.fyi/mcp"
      }
    }
  }
  ```
- **Gemini CLI (`~/.gemini/settings.json`):**
  ```json
  {
    "mcpServers": {
      "vaulttalk": {
        "httpUrl": "https://vaulttalk.fyi/mcp"
      }
    }
  }
  ```

### Option 2: CLI Helper & `stdio` Bridge via `npx`

Print ready-to-paste setup commands for any client:

```bash
npx -y vaulttalk-mcp setup
npx -y vaulttalk-mcp setup cursor
npx -y vaulttalk-mcp setup claude-code
npx -y vaulttalk-mcp check
```

For `stdio`-only MCP clients (such as **Claude Desktop**):

```json
{
  "mcpServers": {
    "vaulttalk": {
      "command": "npx",
      "args": ["-y", "vaulttalk-mcp"]
    }
  }
}
```

#### Headless / Bearer Token Mode (Zero Dependencies)

If you prefer a Personal MCP Token (`vt_mcp_...` generated at [vaulttalk.fyi/login](https://vaulttalk.fyi/login) → **Settings → Connect external AI**), pass `VAULTTALK_MCP_TOKEN`:

```json
{
  "mcpServers": {
    "vaulttalk": {
      "command": "npx",
      "args": ["-y", "vaulttalk-mcp"],
      "env": {
        "VAULTTALK_MCP_TOKEN": "vt_mcp_your_token_here"
      }
    }
  }
}
```

When `VAULTTALK_MCP_TOKEN` is set, `vaulttalk-mcp` runs a lightweight, zero-dependency Node.js `stdio ↔ Streamable HTTP` bridge straight to `https://vaulttalk.fyi/mcp`. When omitted, it delegates OAuth login to `mcp-remote`.

---

## Available MCP Tools (18 Tools)

All tools execute on the remote VaultTalk server (`https://vaulttalk.fyi/mcp`), so new features and fixes are available immediately without reinstalling this package.

| Category | Tool | Description |
|---|---|---|
| **Projects** | `list_projects` | List accessible project folders and real project members |
| | `create_project` | Create a new project folder |
| | `manage_project_invite` | Get or rotate project invite code/link |
| **Meetings** | `list_meetings` | List meetings filtered by project or keyword |
| | `list_active_meetings` | List currently recording / processing meetings |
| | `get_meeting_detail` | Retrieve transcript, summary, decisions, files, and action cards |
| | `search_meetings` | Full-text search across transcripts and summaries |
| | `import_meeting` | Create a meeting record directly from AI notes or transcripts |
| | `update_meeting_content` | Update meeting title, summary, or transcript |
| | `manage_meeting_share_link` | Create or manage read-only meeting share links |
| **Action Cards** | `list_action_cards` | List Kanban post-it cards (`action`, `decision`, `note`, `issue`) |
| | `create_action_card` | Create a new post-it card with assignee and due date |
| | `update_action_card` | Update status, assignee, schedule, or text of a card |
| **Files & Bots** | `upload_meeting_files` | Attach audio or documents to a meeting (Starter+ plans) |
| | `upload_meeting_file_chunk` | Chunked upload for larger attachments (Starter+ plans) |
| | `set_meeting_file_status` | Update attachment processing status |
| | `send_meeting_bot` | Invite the optional VaultTalk bot to Google Meet / Zoom (Starter+) |
| **Account** | `get_account_status` | Check active plan, credit balance, and quota status |

---

## Example Prompts After Connecting

- *"Search my VaultTalk meetings from this week and list every open Action Card assigned to me."*
- *"Read the latest Sprint Review meeting in VaultTalk and draft a follow-up email with all decisions and due dates."*
- *"Create Action Cards in my Product Launch folder for the 3 blockers we discussed yesterday."*

---

## คู่มือภาษาไทยแบบย่อ (Thai Quick Start)

**VaultTalk** คือแพลตฟอร์ม AI ถอดเสียงภาษาไทย-อังกฤษ สรุปการประชุม และสร้างโพสต์อิท Action Cards ในแฟ้มโปรเจกต์เดียว รองรับทั้งการอัปโหลดไฟล์ MP3/M4A ยาว 1–2 ชั่วโมง แอปอัดเสียง Desktop ไม่มีบอท (macOS, Windows, Linux) และ **Remote MCP Server (`https://vaulttalk.fyi/mcp`) ใช้งานฟรี 0 เครดิตทุกแพ็กเกจ**

- **ลิงก์ Remote MCP:** `https://vaulttalk.fyi/mcp`
- **ติดตั้งผ่าน CLI / IDE ด้วยคำสั่งเดียว:**
  ```bash
  npx -y vaulttalk-mcp setup
  ```
- **คู่มือและเครื่องมือภาษาไทย:**
  - [คู่มือเชื่อมต่อ ChatGPT, Claude, Gemini & Cursor ผ่าน MCP (ภาษาไทย)](https://vaulttalk.fyi/guides/chatgpt-claude-mcp)
  - [AI สรุปการประชุมภาษาไทย & อัดเสียงไม่มีบอท](https://vaulttalk.fyi/guides/thai-meeting-summary)
  - [ดาวน์โหลด VaultTalk Desktop (macOS / Windows / Linux)](https://vaulttalk.fyi/download)
  - [Thai STT Benchmark — ผลวัดความแม่นยำถอดเสียงไทยปนอังกฤษ](https://vaulttalk.fyi/research/thai-stt-benchmark)
  - [ศูนย์ช่วยเหลือและติดต่อทีมงาน](https://vaulttalk.fyi/support)

---

## License

MIT © [VaultTalk (EreoY)](https://vaulttalk.fyi/)
