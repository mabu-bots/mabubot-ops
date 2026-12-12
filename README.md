# mabubot-ops（運営ボット）

Discord operations bot: welcome messages, auto-roles, polls, recruitment, timers, and an operations scheduler with a draft approval flow.

TypeScript + discord.js v14 / Node 24 / SQLite（`node:sqlite`、ネイティブ依存なし）の単体 Discord Bot です。他の Bot とは接続しません。

## できること

- 歓迎メッセージ・自動役職（参加時、ギルドごとに最大10件）
- ボタン投票・募集（自動締切つき）・タイマー（再起動後も再スケジュール）
- 運営スケジューラー（曜日・時刻でテンプレート投稿／下書き生成、冪等キー・キャッチアップ・連続失敗で自動停止）※要 opt-in
- 下書き承認フロー（承認するまで外部に出ない。Discord向けは承認で投稿）
- 日次集計（発言数・参加/退出・投票/募集の実施数。本文は保存しない）
- 起動時 DB バックアップ（世代管理）
- プレゼンス・サイクル（1分ごとに経過時間と現在時刻を交互表示）

コマンド: `/welcome` `/autorole` `/poll` `/recruit` `/timer` `/ops` `/ping` `/help`（8件）。各コマンドの詳細は `/help` と [docs/parity.md](docs/parity.md) を参照してください。返信は原則として実行者にだけ見える埋め込みです。

## クイックスタート

```bash
npm ci
npm run build
cp .env.example .env   # DISCORD_TOKEN / DISCORD_APPLICATION_ID 等を設定
set -a; source .env; set +a
npm run sync:commands  # スラッシュコマンドを上書き同期（初回・変更時）
npm start
```

`.env` は自動では読み込まれません（dotenv 非依存）。上記のように export するか、`deploy/` のテンプレート（pm2 / systemd）を使ってください。トークンが無い状態で `npm start` すると、設定エラーを表示して何も送信せず終了します。

コマンド同期は `sync:commands` だけが行い、Bot 起動時には行いません（全置換 PUT＋検証）。古いコマンドの全削除は `npm run clear:commands` です。

## 環境変数

| 変数 | 必須 | 説明 |
| --- | --- | --- |
| `DISCORD_TOKEN` | ○ | Discord Bot のトークン |
| `DISCORD_APPLICATION_ID` | △ | アプリケーション ID。コマンド同期・削除に必須、起動時は不要 |
| `DATA_DIR` | ― | SQLite の保存先。既定 `./data`（`data/mabubot-ops.db`） |
| `LOG_LEVEL` | ― | `debug`/`info`/`warn`/`error`。既定 `info` |
| `ENABLE_GUILD_MEMBERS_INTENT` | ― | 特権インテント opt-in。歓迎・自動役職・集計に必要。既定 `false` |
| `OPS_SCHEDULER_ENABLED` | ― | 運営スケジューラーの自動実行 opt-in。既定 `false`（手動 `/ops run` と下書き承認は常時可） |
| `DB_BACKUP_RETENTION` | ― | 起動時 DB バックアップの保持世代数。既定 `10` |
| `COMMUNITY_NAME` | ― | テンプレート・歓迎案内のコミュニティ名。既定 `まぶ鯖` |
| `COMMUNITY_INVITE_URL` | ― | テンプレートの `{invite_url}`。未設定なら「（未設定）」と表示 |
| `WELCOME_GUIDE_TEXT` | ― | 歓迎メッセージの案内欄。未設定なら欄自体を表示しない。改行は `\n` |
| `EMBED_FOOTER_TEXT` | ― | 埋め込みフッター。既定 `✨ まぶさば` |
| `DISCORD_GUILD_ID / DISCORD_GUILD_IDS` | ― | `clear:commands` でギルドコマンドも消す場合（カンマ区切り） |

未知の変数名（上記プレフィックス付き）はタイプミスとして起動時にエラーになります。設定の検証は `src/config/env.ts` に集約されています。

## 必要な Discord 設定

1. [Discord Developer Portal](https://discord.com/developers/applications) でアプリケーションと Bot を作成します。
2. インテント:
- `Guilds`、`GuildMessages`（常時）
- **Server Members Intent**（特権）: `ENABLE_GUILD_MEMBERS_INTENT=true` のときだけ要求。歓迎・自動役職・参加/退出集計に必要
- Message Content Intent は不要です（発言は件数だけ数えます）

特権インテントを使う場合は Discord Developer Portal の Bot 設定でも有効化してください。
3. Bot の権限: チャンネルを見る／メッセージを送信する／埋め込みリンク／ロールの管理（自動役職）。自動付与できるのは Bot の最上位ロールより下のロールだけです。

## データ

状態は SQLite ファイル1つ（`data/mabubot-ops.db`）に保存され、再起動しても残ります。投票・募集・タイマーは起動時に再スケジュールされます（期限切れは即時処理）。

## 旧バージョンからの移行

旧バージョンの DB（`data/mabubot-ops.db`）は変換なしでそのまま開けます（スキーマ同一をテストで検証）。旧 env 名はすべてそのまま使えます。

ただし安全な既定値と公開可能化のため、**従来どおり動かすには次を新たに設定してください**:

```ini
ENABLE_GUILD_MEMBERS_INTENT=true
OPS_SCHEDULER_ENABLED=true
COMMUNITY_INVITE_URL=<従来テンプレートに埋め込まれていた招待URL>
WELCOME_GUIDE_TEXT=<従来の歓迎案内文。改行は \n で書く>
```

未設定の場合、歓迎・自動役職・参加/退出集計は発火せず、スケジューラーは自動実行されず（手動実行と下書き承認は可）、テンプレートの招待URLは「（未設定）」表示、歓迎案内欄は非表示になります（起動時に警告ログが出ます）。

## 開発

```bash
npm ci
npm run typecheck
npm run build
npm test          # ビルド＋全テスト（パリティ検証含む）
npm run check     # 層境界＋公開スキャン
npm run format:check
```

構成は `src/config`（env 検証）/ `src/domain`（純粋ロジック、discord.js 非依存）/ `src/platform`（SQLite・ロガー）/ `src/discord`（discord.js アダプタ）/ `src/tools`（コマンド同期・削除）/ `src/index.ts`（合成ルート）です。詳細は [DESIGN.md](DESIGN.md)、旧版との対応は [docs/parity.md](docs/parity.md) を参照してください。

## License

MIT — [LICENSE](LICENSE) を参照。`package.json` の `private: true` は公開判断までの措置です。
