import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createScreenerMcpServer } from "./server";

async function main() {
  const server = createScreenerMcpServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("PulseScreener MCP stdio server error:", err);
  process.exit(1);
});
