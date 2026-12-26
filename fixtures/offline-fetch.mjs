// Preloaded only in the test server process. No outbound network requests.
globalThis.fetch = async (url) => {
  if (url === "https://arknights.wikiru.jp/robots.txt")
    return new Response("User-agent: *\nAllow: /");
  if (decodeURI(url) !== "https://arknights.wikiru.jp/?エイヤフィヤトラ")
    throw new Error(`Unexpected URL: ${url}`);
  return new Response(`<title>エイヤフィヤトラ - Wiki</title>
    <div id="body">
      <h2>別の節</h2>
      <h2 id="ingame">ゲームにおいて</h2>
      <div class="rgn-container"><div class="rgn-content">
        <p>折りたたみの説明</p>
        <h3>コメントフォーム</h3><p>コメントの投稿</p>
      </div></div>
      <h2>別の節</h2>
    </div>`);
};
