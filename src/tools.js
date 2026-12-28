// Core MCP Tool definitions and deterministic handlers for RedBridge MCP Server

const MODEL_RATES = {
  "claude-sonnet-4.6": { input: 3.0, output: 15.0, cacheRead: 0.30 },
  "claude-opus-4.6": { input: 15.0, output: 75.0, cacheRead: 1.50 },
  "codex-gpt5": { input: 2.5, output: 10.0, cacheRead: 0.25 },
  "gemini-2.5-pro": { input: 1.25, output: 10.0, cacheRead: 0.31 }
};

export const TOOLS = [
  {
    name: "estimate_ai_coding_roi",
    description: "Calculate monthly API-equivalent cost, net savings, and subscription ROI multiplier for Claude Code, Codex CLI, and Cursor plans (including prompt caching).",
    inputSchema: {
      type: "object",
      properties: {
        model: {
          type: "string",
          enum: Object.keys(MODEL_RATES),
          description: "Primary frontier coding model",
          default: "claude-sonnet-4.6"
        },
        plan_monthly_usd: {
          type: "number",
          description: "Monthly subscription price per seat in USD (e.g. 20, 100, 200)",
          default: 200
        },
        seats: { type: "integer", minimum: 1, default: 1 },
        active_days_per_month: { type: "integer", minimum: 1, maximum: 31, default: 22 },
        turns_per_day: { type: "integer", minimum: 1, default: 140 },
        avg_context_k_tokens: { type: "number", minimum: 1, default: 55 },
        cache_hit_ratio: { type: "number", minimum: 0, maximum: 0.98, default: 0.82 }
      }
    }
  },
  {
    name: "audit_agentic_web_readiness",
    description: "Audit any public HTTPS domain for Open Agentic Web & MCP discovery files (/.well-known/agent.json, /agent-manifest.json, /llms.txt, /.well-known/mcp.json).",
    inputSchema: {
      type: "object",
      required: ["domain"],
      properties: {
        domain: {
          type: "string",
          description: "Domain or URL to audit (e.g. redbridgestudio.com)"
        },
        timeout_ms: { type: "integer", minimum: 500, maximum: 15000, default: 5000 }
      }
    }
  },
  {
    name: "generate_mcp_client_config",
    description: "Generate ready-to-paste MCP client configuration JSON for Claude Code, Cursor, Claude Desktop, and Windsurf (stdio or Remote Streamable HTTP).",
    inputSchema: {
      type: "object",
      required: ["server_name", "transport"],
      properties: {
        server_name: { type: "string", description: "Unique slug for the MCP server (e.g. acme-crm)" },
        transport: { type: "string", enum: ["stdio", "streamable-http"] },
        endpoint_url: { type: "string", description: "HTTPS endpoint URL (required for streamable-http)" },
        npx_package: { type: "string", description: "npm package name (required for stdio)" },
        auth_header: { type: "boolean", default: true }
      }
    }
  },
  {
    name: "estimate_rednote_gtm_plan",
    description: "Generate a structured cross-border China / RedNote (Xiaohongshu) launch plan and budget breakdown for Western DTC brands.",
    inputSchema: {
      type: "object",
      required: ["category", "monthly_budget_usd"],
      properties: {
        category: { type: "string", description: "Brand vertical (e.g. skincare, supplements, pet wellness, specialty coffee)" },
        monthly_budget_usd: { type: "number", minimum: 500, description: "Target monthly GTM budget in USD" },
        has_china_entity: { type: "boolean", default: false }
      }
    }
  }
];

export async function callTool(name, args = {}) {
  switch (name) {
    case "estimate_ai_coding_roi": {
      const model = MODEL_RATES[args.model] ? args.model : "claude-sonnet-4.6";
      const rates = MODEL_RATES[model];
      const plan = Number(args.plan_monthly_usd ?? 200);
      const seats = Math.max(1, Number(args.seats ?? 1));
      const days = Math.min(31, Math.max(1, Number(args.active_days_per_month ?? 22)));
      const turns = Math.max(1, Number(args.turns_per_day ?? 140));
      const ctxK = Math.max(1, Number(args.avg_context_k_tokens ?? 55));
      const cache = Math.min(0.98, Math.max(0, Number(args.cache_hit_ratio ?? 0.82)));

      const monthlyTurns = seats * days * turns;
      const inputM = (monthlyTurns * ctxK) / 1000;
      const outputM = (monthlyTurns * 1.45) / 1000;
      const apiEquivalentUsd = inputM * (1 - cache) * rates.input + inputM * cache * rates.cacheRead + outputM * rates.output;
      const subTotalUsd = seats * plan;
      const roiMultiplier = subTotalUsd > 0 ? Number((apiEquivalentUsd / subTotalUsd).toFixed(2)) : 0;
      const verdict = roiMultiplier >= 2 ? "STRONG_PAYBACK" : roiMultiplier >= 1 ? "BREAK_EVEN" : "OVERPAYING_USE_API";

      return {
        model,
        seats,
        monthly_tokens_millions: Number((inputM + outputM).toFixed(2)),
        api_equivalent_usd: Number(apiEquivalentUsd.toFixed(2)),
        subscription_cost_usd: Number(subTotalUsd.toFixed(2)),
        net_savings_usd: Number((apiEquivalentUsd - subTotalUsd).toFixed(2)),
        roi_multiplier: roiMultiplier,
        verdict,
        live_macos_hud: "https://redbridgestudio.com/tokpulse/",
        interactive_calculator: "https://redbridgestudio.com/tokpulse/calculator/"
      };
    }

    case "audit_agentic_web_readiness": {
      const raw = String(args.domain || "").trim();
      if (!raw) throw new Error("domain is required");
      const base = raw.startsWith("http") ? raw.replace(/\/+$/, "") : `https://${raw.replace(/\/+$/, "")}`;
      const timeoutMs = Math.min(15000, Math.max(500, Number(args.timeout_ms ?? 5000)));
      const probes = [
        "/.well-known/agent.json",
        "/.well-known/nsdeploy-agent.json",
        "/agent-manifest.json",
        "/agent-mcp.json",
        "/.well-known/mcp.json",
        "/llms.txt"
      ];
      const checks = [];
      for (const path of probes) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
          const res = await fetch(`${base}${path}`, {
            method: "GET",
            headers: { "User-Agent": "RedBridge-MCP-Auditor/1.0" },
            signal: controller.signal
          });
          checks.push({ path, status: res.status, ok: res.status >= 200 && res.status < 300 });
        } catch (err) {
          checks.push({ path, status: 0, ok: false, error: err.name || "network_error" });
        } finally {
          clearTimeout(timer);
        }
      }
      const passed = checks.filter(c => c.ok).length;
      return {
        target: base,
        score_out_of_100: Math.round((passed / probes.length) * 100),
        discovered_endpoints: checks.filter(c => c.ok).map(c => `${base}${c.path}`),
        checks,
        need_official_mcp_server: passed === 0 ? "https://redbridgestudio.com/mcp-sprint/" : null
      };
    }

    case "generate_mcp_client_config": {
      const serverName = String(args.server_name || "my-mcp-server").trim();
      const transport = args.transport;
      if (transport === "streamable-http") {
        const url = args.endpoint_url || `https://mcp.${serverName}.com/mcp`;
        const entry = { type: "http", url };
        if (args.auth_header !== false) {
          entry.headers = { Authorization: "Bearer ${API_TOKEN}" };
        }
        return {
          transport: "streamable-http",
          claude_code_cli: `claude mcp add --transport http ${serverName} ${url}`,
          cursor_mcp_json: { mcpServers: { [serverName]: entry } }
        };
      }
      const pkg = args.npx_package || `@${serverName}/mcp-server`;
      return {
        transport: "stdio",
        claude_code_cli: `claude mcp add ${serverName} -- npx -y ${pkg}`,
        cursor_mcp_json: { mcpServers: { [serverName]: { command: "npx", args: ["-y", pkg] } } }
      };
    }

    case "estimate_rednote_gtm_plan": {
      const category = String(args.category || "DTC consumer brand");
      const budget = Math.max(500, Number(args.monthly_budget_usd || 2000));
      const hasEntity = Boolean(args.has_china_entity);
      return {
        category,
        monthly_budget_usd: budget,
        recommended_channel: hasEntity ? "Official Brand Account + Tmall/RedNote Store" : "Cross-Border KOC Seeding + Daigou/Bonded Warehouse Demand Capture",
        budget_allocation: {
          koc_seeding_notes: Math.round(budget * 0.5),
          localized_content_and_seo: Math.round(budget * 0.3),
          trend_monitoring_and_analytics: Math.round(budget * 0.2)
        },
        expected_monthly_seeding_notes: Math.max(8, Math.round((budget * 0.5) / 65)),
        studio_contact: "https://redbridgestudio.com/"
      };
    }

    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}
