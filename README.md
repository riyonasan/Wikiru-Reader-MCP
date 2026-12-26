# Wikiru Reader MCP

Wikiru の攻略 Wiki を URL で指定して、本文・折りたたみ・表を読める非公式の MCP サーバーです。ローカルの MCP クライアントから標準入出力（stdio）で起動します。ポート開放、API キー、Wiki へのログインは不要です。

例えば「https://arknights.wikiru.jp/?エイヤフィヤトラ#ingame のスキル2と3の使い分けを、リンク先の記述に基づいて説明して」と依頼できます。

## なぜ Wikiru Reader が必要？

ブラウザでは開ける攻略ページでも、AI に同じ URL を渡すと、目的のページを取得できなかったり、指定した節まで読み取れなかったりすることがあります。

原因の一つは、Wikiru が使う PukiWiki の URL 形式です。一般的な `?page=ページ名` と違い、`?` の直後にページ名だけを書く形式があります。これを汎用の URL 処理で組み立て直すと、ページ名が「値のないパラメーター」として扱われ、余分な `=` が付くことがあります。

| 例（読みやすいように日本語で表記） | URL の末尾 |
| --- | --- |
| 元のリンク | `/?エイヤフィヤトラ#ingame` |
| 変換後の例 | `/?エイヤフィヤトラ=#ingame` |

Wikiru Reader はどちらの形式でも同じページを取得し、`#ingame` に対応する「ゲームにおいて」の節を抜き出します。日本語が `%E3%82%A8…` のようにエンコードされた URL も、そのまま貼り付けられます。折りたたみ内の解説や表も既定で読み取るため、長い攻略ページから必要な部分を自分でコピーする手間を省けます。

## セットアップ

通常は **MCP の登録だけ** で使えます。接続時にサーバーが Wikiru の URL の扱い方を伝え、ツール説明にも URL だけの投稿を対象として明記しています。各プロジェクトの `AGENTS.md` や `CLAUDE.md` に手順を貼り付ける必要はありません。

### 1. リポジトリを取得する

Git と Node.js 24（22.12 以降にも対応）を用意し、PowerShell または Bash で実行します。

```sh
git clone https://github.com/riyonasan/Wikiru-Reader-MCP.git
cd Wikiru-Reader-MCP
npm ci --ignore-scripts
```

### 2. 使うクライアントに登録する

そのままリポジトリのルートで、使う方のコマンドを実行します。`"$PWD/server.mjs"` は実行時に絶対パスに展開されます。クライアントが起動するので、別のターミナルでサーバーを起動しておく必要はありません。

**[Codex](https://developers.openai.com/codex/mcp/)**

```sh
codex mcp add wikiru_reader -- node "$PWD/server.mjs"
codex mcp get wikiru_reader
```

<details>
<summary>Codex の config.toml を直接編集する場合</summary>

すでにコマンドで登録した場合は不要です。`args` を手元の `server.mjs` の絶対パスに置き換えます。

```toml
[mcp_servers.wikiru_reader]
command = "node"
args = ["C:/tools/Wikiru-Reader-MCP/server.mjs"]
```

</details>

**[Claude Code](https://code.claude.com/docs/en/mcp)**

```sh
claude mcp add --transport stdio --scope user wikiru_reader -- node "$PWD/server.mjs"
claude mcp get wikiru_reader
```

`--scope user` は自分の全プロジェクトで有効です。特定のプロジェクトに限定する場合は、そのプロジェクトのディレクトリで `--scope local` を使い、`"$PWD/server.mjs"` を取得済みの `server.mjs` の絶対パスに置き換えてください。

### 3. URL だけで試す

クライアントを再起動し、`/mcp` で `wikiru_reader` の接続と `get_page` を確認します。新しい会話で次の URL だけを送ってください。

```text
https://arknights.wikiru.jp/?エイヤフィヤトラ#ingame
```

ツールの実行履歴で `get_page` が呼ばれ、「ゲームにおいて」の節に沿った回答が返れば成功です。ツールの自動選択はクライアントやモデル、会話の文脈に依存します。呼ばれない場合は「Wikiru Reader の get_page でこの URL を読んで」と明示して、接続と自動選択を切り分けてください。`node` が見つからない場合は登録時に実行ファイルの絶対パスを指定します。

このリポジトリの stdio 版をローカルに登録しても、ChatGPT には自動で接続されません。

## 詳しい読み方を追加する（任意）

長いページの続きを取る方法、表の比較、コメントと Wiki 本文の区別、URL だけで質問されたときの答え方を [共通の SKILL.md](skills/wikiru-reader/SKILL.md) にまとめています。MCP を登録したうえで、必要なクライアントのコマンドを実行してください。どちらもユーザー単位で有効になります。

| クライアント | 導入コマンド | 配置先 |
| --- | --- | --- |
| [Codex](https://developers.openai.com/codex/skills/) | `npm run install-skill -- --codex` | `~/.agents/skills/wikiru-reader` |
| [Claude Code](https://code.claude.com/docs/en/skills) | `npm run install-skill -- --claude` | `~/.claude/skills/wikiru-reader` |

Codex で `CODEX_HOME`、Claude Code で `CLAUDE_CONFIG_DIR` を指定している場合は、それぞれの設定先の `skills` を使います。導入後は新しいセッションで試してください。MCP の接続設定や既存の指示ファイルには手を加えません。

- `Linked` と表示された場合はリポジトリへのリンクです。Windows ではジャンクションを使用します。リポジトリを更新すると読み方も更新されます。
- `Copied` と表示された場合はリンク作成に制限があるため、ファイルをコピーしています。最初からコピーする場合はコマンドの末尾に `--copy` を付けます。
- 解除するときは導入コマンドの末尾に `--remove` を付けます。このリポジトリへのリンクか、導入後に変更されていないコピーだけを取り除きます。既存の別のスキルや手元で編集したコピーは上書きも削除もしません。

## 既存の環境を更新する

リポジトリのルートで実行します。同じ場所の `server.mjs` を同じ範囲で使い続ける場合、再登録は不要です。以前の手順で Claude Code に登録した場合は、そのプロジェクトだけで利用できます。ほかのプロジェクトでも使う場合は、上記の `--scope user` で登録してください。

```sh
git pull --ff-only
npm ci --ignore-scripts
npm test
```

任意の手順でコピーを導入した場合だけ、`--remove` で解除してから再度導入します。クライアントを再起動すれば、新しい接続時の案内が有効になります。以前の推奨文を手動で追加した場合は、重複する部分を外した状態で「URL だけで試す」の手順を確認できます。

## 利用例

| やりたいこと | 会話での使い方 |
| --- | --- |
| URL だけで性能を解説してもらう | 「これから貼るキャラの強みと苦手な場面を教えて」と伝え、次のメッセージで `https://arknights.wikiru.jp/?エイヤフィヤトラ#ingame` だけを送る。 |
| 2人の凸効果を比較する | キャラ2人の URL を添えて「無凸から1凸で変わる効果を表にして。数値の伸びと新しくできることを分けて」 |
| 手持ちでイベントを攻略する | 攻略ページの URL と手持ち一覧を添えて「このメンバーでボスを倒したい。編成と、敵の大技に合わせて使うスキルを教えて」 |
| プレイヤーの使用感を調べる | キャラページの URL を添えて「コメント欄で実際に使った人が挙げている長所と不満をまとめて。Wiki 本文の評価とは分けて」 |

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
