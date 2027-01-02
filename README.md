# RedBridge MCP Server

[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](LICENSE)
[![MCP Spec](https://img.shields.io/badge/MCP-2025--03--26-blue.svg)](https://modelcontextprotocol.io)

A zero-dependency **Model Context Protocol (MCP `2025-03-26`)** server built by [RedBridge Studio](https://redbridgestudio.com/) supporting **both `stdio` and Remote Streamable HTTP (`/mcp`)** with optional Bearer token authentication.

---

## Included Tools

| Tool | Purpose |
| --- | --- |
| `estimate_ai_coding_roi` | Computes monthly API-equivalent cost, net savings, and subscription ROI multiplier across Claude Code (Max \$100/\$200), Codex CLI, and Cursor including prompt cache hit rates. |
| `audit_agentic_web_readiness` | Live-audits any public HTTPS domain for Open Agentic Web & MCP discovery endpoints (`/.well-known/agent.json`, `/agent-manifest.json`, `/agent-mcp.json`, `/llms.txt`). |
| `generate_mcp_client_config` | Emits copy-paste `claude mcp add` CLI commands and Cursor / Claude Desktop `mcp.json` configurations for stdio or Streamable HTTP servers. |
| `estimate_rednote_gtm_plan` | Produces a structured cross-border China / RedNote (Xiaohongshu) launch budget & KOC seeding plan for DTC brands. |

---

## Live Public Remote MCP Endpoint (Zero Install)

Connect directly to the hosted Streamable HTTP endpoint on Vercel Fluid Compute:
- **MCP Endpoint**: `https://redbridge-mcp-server.vercel.app/mcp`
- **Health Check**: `https://redbridge-mcp-server.vercel.app/health`

Add in one command (Claude Code):
```bash
claude mcp add --transport http redbridge https://redbridge-mcp-server.vercel.app/mcp
```

Or test immediately with `curl`:
```bash
curl -X POST https://redbridge-mcp-server.vercel.app/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

---

## Quick Start (Self-Hosted)

### 1. Run via `stdio` (Claude Code / Cursor / Claude Desktop)
```bash
git clone https://github.com/stevenfung23-dev/redbridge-mcp-server.git
cd redbridge-mcp-server
npm test
node ./bin/redbridge-mcp.js
```

Add to Cursor / Claude Desktop (`mcp.json`):
```json
{
  "mcpServers": {
    "redbridge": {
      "command": "node",
      "args": ["/path/to/redbridge-mcp-server/bin/redbridge-mcp.js"]
    }
  }
}
```

### 2. Run as a Remote Streamable HTTP MCP Server (`/mcp`)
```bash
MCP_BEARER_TOKEN=your-secret-token node ./bin/redbridge-mcp.js --http --port 8788
```

Verify health & list tools:
```bash
curl http://127.0.0.1:8788/health
curl -X POST http://127.0.0.1:8788/mcp \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer your-secret-token" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

---

## Need an Official Remote MCP Server for Your SaaS API?

RedBridge Studio ships production-hardened **Remote Streamable HTTP + OAuth + stdio MCP Servers** for SaaS & DevTools APIs in **72 hours flat (\$990)**:
- 👉 **Details & Booking**: [https://redbridgestudio.com/mcp-sprint/](https://redbridgestudio.com/mcp-sprint/)
- 👉 **Live macOS Token HUD (`TokPulse`)**: [https://redbridgestudio.com/tokpulse/](https://redbridgestudio.com/tokpulse/)
- 👉 **Free AI Coding ROI Calculator**: [https://redbridgestudio.com/tokpulse/calculator/](https://redbridgestudio.com/tokpulse/calculator/)

---

## License

MIT © 2026 RedBridge Studio
