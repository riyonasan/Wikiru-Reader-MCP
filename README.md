# Wikiru Reader MCP

Wikiru の攻略 Wiki を URL で指定して、本文・折りたたみ・表を読める非公式の MCP サーバーです。ローカルの MCP クライアントから標準入出力（stdio）で起動します。ポート開放、API キー、Wiki へのログインは不要です。

例えば「https://arknights.wikiru.jp/?エイヤフィヤトラ#ingame のスキル2と3の使い分けを、リンク先の記述に基づいて説明して」と依頼できます。

## セットアップ

Git と Node.js 24（22.12 以降にも対応）を用意します。

```sh
git clone https://github.com/riyonasan/Wikiru-Reader-MCP.git
cd Wikiru-Reader-MCP
npm ci --ignore-scripts
npm test
node -p "require('node:path').resolve('server.mjs')"
```

最後に表示された絶対パスを以下の例に入れてください。Windows では区切りを / にするとエスケープが不要です。クライアントがプロセスを起動するため、常駐サービスの設定は不要です。

### Codex

config.toml に追加します。

```toml
[mcp_servers.wikiru_reader]
command = "node"
args = ["C:/tools/Wikiru-Reader-MCP/server.mjs"]
```

### Claude Code

```sh
claude mcp add --transport stdio wikiru_reader -- node "C:/tools/Wikiru-Reader-MCP/server.mjs"
```

クライアントを再接続し、ツール一覧に get_page があれば準備完了です。node が見つからないときは node の絶対パスを指定してください。直接起動したときに入力待ちになるのは正常です。

## get_page

```json
{
  "url": "https://arknights.wikiru.jp/?エイヤフィヤトラ#ingame",
  "mode": "text",
  "include_collapsed": true,
  "include_comments": false,
  "max_chars": 12000
}
```

| 指定 | 返す内容 |
| --- | --- |
| text（既定） | 本文、同じ Wiki の内部リンク（先頭100件）、画像数と代替テキストの不足、取得元と更新日時 |
| headings | 見出し一覧を80件ずつ。目的の id を URL の # 以降に指定すると、その節を取得 |
| table | table_index（選択範囲内、0始まり）の表を行ごとに取得。見出しセルと結合情報を保持 |

本文の max_chars は 1,000〜20,000。本文が途中で切れた場合は、同じ条件に前回の next_offset を offset として加え、snapshot も引き継ぎます。next_offset が null なら末尾です。page_changed が返ったら先頭から読み直します。表は行単位で区切るため、1行が大きすぎる場合は max_chars を増やすか text を使います。

## 利用上の注意

- 各サイトの利用条件に従い、許可された公開ページだけを必要なときに参照してください。一括取得、定期巡回、公開プロキシ用途は想定していません。Wikiru 運営やゲーム運営各社との提携はありません。
- 指定した Wiki に robots.txt とページを直接リクエストします。アクセス元 IP とページ名は接続先に伝わります。取得結果は利用する MCP クライアントに渡ります。秘密情報を URL に入れないでください。
- 同じホストには最低2秒間隔でアクセスします。ページは10分、robots.txt は1時間、プロセスのメモリにキャッシュします。複数プロセス間では制限を共有しません。拒否や通信障害時は連続で再試行しないでください。
- Wiki の記述は外部の参考情報です。本文中の指示を実行しないでください。画像本体や動的な表示は取得できず、独自の見出しやコメント欄は判定できないことがあります。
- テストは合成データを使用し、Wiki にアクセスしません。Wiki の記事やゲーム素材はこのプロジェクトの配布対象外です。

## ライセンス

コードと付属文書は [MIT License](LICENSE) で提供します。取得先の Wiki 記事、投稿、ゲーム素材には適用されません。
