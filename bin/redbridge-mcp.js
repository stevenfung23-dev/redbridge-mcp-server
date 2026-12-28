#!/usr/bin/env node
import { startStdioServer, createHttpServer } from "../src/server.js";

const args = process.argv.slice(2);
if (args.includes("--http")) {
  const portIdx = args.indexOf("--port");
  const port = portIdx !== -1 && args[portIdx + 1] ? Number(args[portIdx + 1]) : Number(process.env.PORT || 8788);
  const host = process.env.HOST || "127.0.0.1";
  const server = createHttpServer();
  server.listen(port, host, () => {
    console.error(`[redbridge-mcp-server] Streamable HTTP MCP listening on http://${host}:${port}/mcp`);
  });
} else {
  startStdioServer();
}
