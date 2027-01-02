import http from "node:http";
import readline from "node:readline";
import { TOOLS, callTool } from "./tools.js";

export const SERVER_INFO = {
  name: "redbridge-mcp-server",
  version: "1.0.0",
  protocolVersion: "2025-03-26"
};

export async function handleJsonRpc(msg) {
  if (!msg || typeof msg !== "object") {
    return { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid Request" } };
  }
  const { id, method, params } = msg;
  // Notifications without id return null (no response frame)
  if (method === "notifications/initialized" || method === "notifications/cancelled") {
    return null;
  }

  try {
    if (method === "initialize") {
      return {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: SERVER_INFO.protocolVersion,
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: SERVER_INFO.name, version: SERVER_INFO.version }
        }
      };
    }
    if (method === "ping") {
      return { jsonrpc: "2.0", id, result: {} };
    }
    if (method === "tools/list") {
      return { jsonrpc: "2.0", id, result: { tools: TOOLS } };
    }
    if (method === "tools/call") {
      const toolName = params?.name;
      const toolArgs = params?.arguments || {};
      const data = await callTool(toolName, toolArgs);
      return {
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
          structuredContent: data,
          isError: false
        }
      };
    }
    return {
      jsonrpc: "2.0",
      id: id ?? null,
      error: { code: -32601, message: `Method not found: ${method}` }
    };
  } catch (err) {
    console.error("redbridge-mcp tool error:", err?.message || err);
    return {
      jsonrpc: "2.0",
      id: id ?? null,
      result: {
        content: [{ type: "text", text: `Error: ${err.message}` }],
        isError: true
      }
    };
  }
}

export function startStdioServer() {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const parsed = JSON.parse(trimmed);
      const reply = await handleJsonRpc(parsed);
      if (reply) process.stdout.write(JSON.stringify(reply) + "\n");
    } catch {
      process.stdout.write(JSON.stringify({
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Parse error" }
      }) + "\n");
    }
  });
}

export function createHttpServer(options = {}) {
  const bearerToken = options.bearerToken || process.env.MCP_BEARER_TOKEN || "";
  return http.createServer(async (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, Mcp-Session-Id");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");

    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    const pathname = (req.url || "/").split("?")[0];

    if (req.method === "GET" && (pathname === "/health" || pathname === "/" || pathname === "/mcp")) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        status: "ok",
        server: SERVER_INFO,
        transport: "streamable-http",
        endpoint: "/mcp",
        tools: TOOLS.map(t => ({ name: t.name, description: t.description })),
        claude_code_add: "claude mcp add --transport http redbridge https://redbridge-mcp-server.vercel.app/mcp",
        repository: "https://github.com/stevenfung23-dev/redbridge-mcp-server",
        studio: "https://redbridgestudio.com/mcp-sprint/"
      }));
      return;
    }

    if (req.method === "POST" && pathname === "/mcp") {
      if (bearerToken) {
        const auth = req.headers.authorization || "";
        if (auth !== `Bearer ${bearerToken}`) {
          res.writeHead(401, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "Unauthorized" }));
          return;
        }
      }
      let raw = "";
      for await (const chunk of req) raw += chunk;
      try {
        const payload = JSON.parse(raw);
        if (Array.isArray(payload)) {
          const replies = (await Promise.all(payload.map(handleJsonRpc))).filter(Boolean);
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify(replies));
        } else {
          const reply = await handleJsonRpc(payload);
          if (!reply) {
            res.writeHead(202);
            res.end();
          } else {
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify(reply));
          }
        }
      } catch (err) {
        console.error("redbridge-mcp parse error:", err?.message || err);
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }));
      }
      return;
    }

    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Not found. POST JSON-RPC 2.0 to /mcp" }));
  });
}

export default createHttpServer();
