import { test } from "node:test";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { fileURLToPath } from "node:url";

async function connect(t, args = []) {
  const client = new Client({ name: "offline-test", version: "1.0.0" });
  t.after(() => client.close());
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [...args, fileURLToPath(new URL("./server.mjs", import.meta.url))],
    }),
  );
  return client;
}

test("stdio handshake, tool discovery and validation", async (t) => {
  const client = await connect(t);
  const instructions = client.getInstructions();
  assert.match(instructions, /wikiru\.jp.*URL alone.*get_page/);
  assert.match(instructions, /#anchor/);
  assert.ok(instructions.length <= 512);
  const { tools } = await client.listTools();
  assert.match(tools[0].description, /wikiru\.jp.*only the URL/);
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

test("stdio get_page reads the README URL with only the url argument", async (t) => {
  const client = await connect(t, [
    "--import",
    new URL("./fixtures/offline-fetch.mjs", import.meta.url).href,
  ]);
  const url = "https://arknights.wikiru.jp/?エイヤフィヤトラ#ingame";
  const result = await client.callTool({ name: "get_page", arguments: { url } });
  assert.ok(!result.isError, result.content[0].text);
  const page = JSON.parse(result.content[0].text);
  assert.equal(decodeURI(page.source_url), url);
  assert.match(page.content, /ゲームにおいて[\s\S]*折りたたみの説明/);
  assert.doesNotMatch(page.content, /別の節|コメントの投稿/);
});
