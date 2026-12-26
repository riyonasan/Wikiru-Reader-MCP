import { test } from "node:test";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { fileURLToPath } from "node:url";
import { callTool } from "./tool.mjs";
test("stdio handshake, tool discovery and validation", async (t) => {
  const client = new Client({ name: "offline-test", version: "1.0.0" });
  t.after(() => client.close());
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [fileURLToPath(new URL("./server.mjs", import.meta.url))],
    }),
  );
  const { tools } = await client.listTools();
  assert.deepEqual(
    tools.map((t) => t.name),
    ["get_page"],
  );
  assert.equal(tools[0].annotations.readOnlyHint, true);
  for (const args of [
    { url: "https://example.org/" },
    { url: "https://example.wikiru.jp/?x", extra: true },
  ]) {
    const result = await client.callTool({ name: "get_page", arguments: args });
    assert.equal(result.isError, true);
  }
});
test("offline get_page result through tool handler", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async (url) =>
      new Response(
        url.endsWith("/robots.txt")
          ? "User-agent: *\nAllow: /"
          : '<title>Example - Wiki</title><div id="body"><h2 id="section">Example</h2><p>sample</p></div>',
      ),
  );
  const result = await callTool("get_page", {
    url: "https://example.wikiru.jp/?Example#section",
  });
  assert.match(JSON.parse(result.content[0].text).content, /sample/);
});
