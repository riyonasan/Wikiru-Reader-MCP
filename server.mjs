import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  ListToolsRequestSchema,
  CallToolRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { tool, callTool } from "./tool.mjs";
import pkg from "./package.json" with { type: "json" };
const server = new Server(
  { name: pkg.name, version: pkg.version },
  { capabilities: { tools: {} } },
);
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [tool],
}));
server.setRequestHandler(CallToolRequestSchema, ({ params }) =>
  callTool(params.name, params.arguments),
);
await server.connect(new StdioServerTransport());
