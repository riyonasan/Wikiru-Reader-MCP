import { test } from "node:test";
import assert from "node:assert/strict";
import {
  normalize,
  robotsPolicy,
  parseHTML,
  extract,
  decode,
} from "./reader.mjs";

const q = encodeURIComponent("グリム");
test("PukiWiki URL formats, fragment, repaired trailing equals", () => {
  for (const u of [
    "?" + q,
    "?" + q + "=",
    "?cmd=read&page=" + q,
    "index.php?cmd=read&page=" + q,
  ]) {
    const n = normalize(
      "https://resonance.wikiru.jp/" + u + "#character_review",
    );
    assert.equal(n.source, "https://resonance.wikiru.jp/?" + q);
    assert.equal(n.anchor, "character_review");
  }
});
test("reject non-wiki, non-read command, SSRF and bad credentials", () => {
  for (const u of [
    "http://resonance.wikiru.jp/?x",
    "https://evil.wikiru.jp.evil.org/?x",
    "https://wikiru.jp/?x",
    "https://localhost/?x",
    "https://foo.wikiru.jp:444/?x",
    "https://user@foo.wikiru.jp/?x",
    "https://foo.wikiru.jp/?cmd=edit&page=x",
    "https://foo.wikiru.jp/?plugin=attach",
    "https://foo.wikiru.jp/?page=x",
    "https://foo.wikiru.jp/robots.txt",
    "https://foo.wikiru.jp/?x&cmd=edit",
  ])
    assert.throws(() => normalize(u));
});
test("robots group matching, deny and more specific allow", () => {
  assert.equal(robotsPolicy("User-agent: *\nDisallow:", "/?x").allowed, true);
  assert.equal(
    robotsPolicy("User-agent: *\nDisallow: /\nAllow: /?okay", "/?x").allowed,
    false,
  );
  assert.equal(
    robotsPolicy("User-agent: *\nDisallow: /\nAllow: /?okay", "/?okay").allowed,
    true,
  );
  assert.equal(
    robotsPolicy(
      "User-agent: *\nDisallow: /\nUser-agent: WikiruReader\nAllow: /",
      "/?x",
    ).allowed,
    true,
  );
  assert.throws(() => robotsPolicy("User-agent: *\nCrawl-delay: 20", "/?x"));
});
const fixture =
  '<html><title>グリム - Wiki</title><div id="body"><div class="contents">TOC</div><h2 id="content_1">基本<a class="anchor_super" id="basic">†</a></h2><p>ignore</p><h2>評価<a class="anchor_super" id="character_review">†</a></h2><h3>特徴</h3><p>visible &amp; text</p><div class="rgn-container"><button>expand</button><div class="rgn-description">仕様</div><div class="rgn-content" style="display: none"><p>hidden!</p><table><tr><th rowspan="2">label</th><td>value</td></tr><tr><td>value2</td></tr></table></div></div><h2>コメントフォーム<a id="comment" class="anchor_super">†</a></h2><p>comment secret</p></div></html>';
const doc = parseHTML(fixture);
const body = doc.children[0].children.find((x) => x?.attrs?.id === "body");
test("section extraction preserves hidden prose, table and spans; excludes comments", () => {
  const ex = extract(body, { anchor: "character_review" });
  assert.match(ex.content, /hidden!/);
  assert.match(ex.content, /rowspan=2/);
  assert.match(ex.content, /visible & text/);
  assert.doesNotMatch(ex.content, /comment secret|ignore|TOC/);
  assert.equal(ex.folds, 1);
  assert.equal(ex.tables, 1);
});
test("skip hidden blocks and unknown anchors", () => {
  assert.doesNotMatch(
    extract(body, { anchor: "character_review", includeCollapsed: false })
      .content,
    /hidden!/,
  );
  assert.throws(() => extract(body, { anchor: "absent" }));
  assert.throws(() => extract(body, { anchor: "comment" }));
});
test("entities and quoted > attributes", () => {
  assert.equal(decode("&#x30b0; &amp;"), "グ &");
  assert.equal(
    parseHTML('<div title="a>b">x</div>').children[0].children[0],
    "x",
  );
});
import { validTitle, getPage } from "./reader.mjs";
const arknights = "https://arknights.wikiru.jp/?エイヤフィヤトラ";
const eyja = parseHTML(`<h2 id="paradox">逆理演算</h2>
<div class="rgn-container"><div class="rgn-description">一人の包囲網</div>
<div class="rgn-content"><h2>攻略方法</h2><p>folded</p>
<h2>コメントフォーム</h2><p>embedded <a href="/?secret">secret</a></p><table><tr><td>hidden</td></tr></table></div></div>
<h2><a class="anchor_super" id="ingame">†</a>ゲームにおいて</h2>
<h3>素質</h3><p><a href="/?関連#skill">内部</a><a href="/?cmd=edit&page=x">編集</a><a href="https://example.org">外部</a><img alt="術"><img></p>
<h3>総評</h3><h3>基地スキル</h3><p>last</p><h2>小ネタ</h2>
<h2 id="comment">コメント一覧</h2><p>outer</p>`);
test("Eyjafjalla: embedded comments and trailing comments, preserve ingame", () => {
  const r = extract(eyja, { source: arknights });
  assert.match(r.content, /folded[\s\S]*ゲームにおいて[\s\S]*last/);
  assert.doesNotMatch(r.content, /embedded|outer|コメント|secret/);
  assert.equal(r.tables, 0);
  assert.equal(r.links.length, 1);
  assert.match(r.links[0].url, /#skill$/);
  assert.equal(r.images_without_alt, 1);
  const section = extract(eyja, { anchor: "ingame" });
  assert.match(section.content, /基地スキル/);
  assert.doesNotMatch(section.content, /小ネタ|folded/);
  assert.match(
    extract(eyja, { includeComments: true }).content,
    /embedded[\s\S]*outer/,
  );
  assert.doesNotMatch(
    extract(eyja, { includeCollapsed: false }).content,
    /folded/,
  );
});
test("comment boundaries and nested headings", () => {
  const r = extract(
    parseHTML(
      "<h2>コメント欄</h2><h3>hidden</h3><p>secret</p><h2>攻略</h2><p>after</p>",
    ),
  );
  assert.match(r.content, /after/);
  assert.doesNotMatch(r.content, /hidden|secret/);
});
test("text pages are lossless at newline and emoji boundaries", () => {
  for (const join of ["</p><p>", "🚂"]) {
    const b = parseHTML("<p>" + "a".repeat(999) + join + "end</p>");
    const first = extract(b, { maxChars: 1000 });
    assert.ok(first.content.length <= 1000);
    assert.ok(first.content.isWellFormed());
    assert.equal(
      first.content + extract(b, { offset: first.next_offset }).content,
      extract(b).content,
    );
  }
});
test("robots empty directive separates groups", () => {
  assert.ok(
    robotsPolicy(
      "User-agent: *\nDisallow:\nUser-agent: OtherBot\nDisallow: /",
      "/?x",
    ).allowed,
  );
  assert.equal(
    robotsPolicy(
      "User-agent: *\nDisallow: /\nUser-agent: OtherBot\nAllow: /",
      "/?x",
    ).allowed,
    false,
  );
});
test("title matching allows rarity and rejects lookalikes", () => {
  assert.ok(
    validTitle(
      "星6/エイヤフィヤトラの詳細・評価 - アークナイツ攻略 Wiki",
      "エイヤフィヤトラ",
    ),
  );
  assert.ok(!validTitle("純燼エイヤフィヤトラ - Wiki", "エイヤフィヤトラ"));
  assert.ok(!validTitle("その他/装備 - Wiki", "テーブル/装備"));
});
test("headings and structured table pagination", () => {
  const h = parseHTML("<h2>section</h2>".repeat(82));
  const r = extract(h, { mode: "headings" });
  assert.equal(r.content, "");
  assert.equal(r.next_offset, 80);
  assert.equal(extract(h, { mode: "headings", offset: 80 }).headings.length, 2);
  const t = extract(body, { mode: "table" });
  assert.equal(t.rows[0][0].rowspan, 2);
  assert.equal(t.rows[0][0].header, true);
  assert.equal(
    extract(body, { mode: "table", offset: 1 }).rows[0][0].text,
    "value2",
  );
  assert.throws(() => extract(body, { mode: "table", tableIndex: 1 }));
});
test("getPage cache, revision, metadata, comments and offsets", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async (url) => {
    calls++;
    return url.endsWith("robots.txt")
      ? new Response("User-agent: *\nAllow: /")
      : new Response(
          '<title>星6/エイヤフィヤトラの詳細・評価 - Wiki</title><div id="body"><p>最終更新日時:2026-08-14 (金) 13:43:35</p><p>' +
            "X".repeat(1400) +
            "</p></div>",
        );
  });
  const a = await getPage({ url: arknights, max_chars: 1000 });
  assert.equal(a.wiki_updated_at, "2026-08-14 (金) 13:43:35");
  const b = await getPage({
    url: arknights,
    offset: a.next_offset,
    snapshot: a.snapshot,
  });
  assert.equal(b.cached, true);
  assert.equal(calls, 2);
  assert.equal(a.content.length + b.content.length, a.total_chars);
  await assert.rejects(getPage({ url: arknights, snapshot: "old" }), {
    code: "page_changed",
  });
  await assert.rejects(getPage({ url: arknights, offset: -1 }), {
    code: "invalid_arguments",
  });
  await assert.rejects(
    getPage({ url: "https://arknights.wikiru.jp/?コメント/ページ" }),
    { code: "comments_excluded" },
  );
});
