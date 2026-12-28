import test from "node:test";
import assert from "node:assert/strict";
import { handleJsonRpc, createHttpServer } from "../src/server.js";

test("initialize and tools/list conform to MCP 2025-03-26", async () => {
  const init = await handleJsonRpc({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} });
  assert.equal(init.result.protocolVersion, "2025-03-26");
  assert.equal(init.result.serverInfo.name, "redbridge-mcp-server");

  const list = await handleJsonRpc({ jsonrpc: "2.0", id: 2, method: "tools/list" });
  assert.equal(list.result.tools.length, 4);
  assert.ok(list.result.tools.some(t => t.name === "estimate_ai_coding_roi"));
});

test("estimate_ai_coding_roi computes positive ROI for heavy builder", async () => {
  const res = await handleJsonRpc({
    jsonrpc: "2.0",
    id: 3,
    method: "tools/call",
    params: {
      name: "estimate_ai_coding_roi",
      arguments: { model: "claude-sonnet-4.6", plan_monthly_usd: 100, turns_per_day: 200, avg_context_k_tokens: 65 }
    }
  });
  assert.equal(res.result.isError, false);
  assert.ok(res.result.structuredContent.roi_multiplier > 2);
  assert.equal(res.result.structuredContent.verdict, "STRONG_PAYBACK");
});

test("generate_mcp_client_config builds streamable-http and stdio snippets", async () => {
  const httpCfg = await handleJsonRpc({
    jsonrpc: "2.0",
    id: 4,
    method: "tools/call",
    params: {
      name: "generate_mcp_client_config",
      arguments: { server_name: "acme-api", transport: "streamable-http", endpoint_url: "https://mcp.acme.com/mcp" }
    }
  });
  assert.equal(httpCfg.result.structuredContent.cursor_mcp_json.mcpServers["acme-api"].url, "https://mcp.acme.com/mcp");
});

test("Streamable HTTP transport enforces optional Bearer token and answers /mcp", async () => {
  const srv = createHttpServer({ bearerToken: "test-secret" });
  await new Promise(r => srv.listen(0, "127.0.0.1", r));
  const { port } = srv.address();
  try {
    const unauth = await fetch(`http://127.0.0.1:${port}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping" })
    });
    assert.equal(unauth.status, 401);

    const ok = await fetch(`http://127.0.0.1:${port}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer test-secret" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 9, method: "tools/list" })
    });
    assert.equal(ok.status, 200);
    const body = await ok.json();
    assert.equal(body.id, 9);
    assert.equal(body.result.tools.length, 4);
  } finally {
    srv.close();
  }
});
