# mabubot-ops 設計

## 位置づけ

単体で動く Discord Bot（TypeScript + discord.js v14、Node 24、SQLite は
`node:sqlite`）。v2.0.0 で層分離・設定検証・安全な既定値を導入した。
振る舞い（コマンド定義・日本語文言・閾値・保存形式）は旧版と一致させ、
差分は [docs/parity.md](docs/parity.md) に明記する。

## アーキテクチャ

```
src/config/    env の解析・検証（タイプミス検出、型付き設定）。他層に依存しない
src/domain/    純粋ロジック（時刻・XP計算・プレゼンス文言・ウォッチドッグ判定
               ・テンプレート・集計・スケジューラー判定）。
               discord.js の型を持たない
src/platform/  SQLite ストア、構造化ロガー、DB バックアップ、コマンド実行ログ
src/discord/   discord.js アダプタ（コマンド定義・イベント・各機能ハンドラ・埋め込み）
src/tools/     コマンド上書き同期 / 全削除（CLI）
src/index.ts   合成ルートのみ（設定→ストア→クライアント→配線、終了処理）
```

依存方向は `scripts/check-boundaries.mjs` で強制する（domain/platform は
discord.js を import しない等）。公開可能化のスキャンは
`scripts/check-public.mjs`（トークン形状・Webhook・招待URL・私設IP・
snowflake リテラル等）で、どちらも CI で実行する。

## 方針

- **パリティ優先**: コマンド定義と DB スキーマは旧版から抽出した
  フィクスチャとテストで機械照合する（`tests/parity.test.ts`）。
- **安全な既定値**: 特権インテントと自動投稿スケジューラーは
  env による明示 opt-in。トークンが無ければ何も送信せず設定エラーで終了する。
- **個人インフラの排除**: ギルド/チャンネル/ロール ID のハードコードは無く、
  設定は DB（コマンドで設定）か env。コミュニティ固有のリンクは env 化した。
  ブランド文言（フッター等）は既定値として残し env で上書きできる。
- **運用品質**: 構造化ログ（JSON 1行、`LOG_LEVEL`）、SIGINT/SIGTERM の
  graceful shutdown、未処理 rejection の捕捉、READY ウォッチドッグ、
  設定の fail-fast 検証。
- **データ互換**: テーブル定義・キー・既定保存先は旧版と同一で、既存 DB を
  変換なしで開ける。旧形式 autorole テーブルの移行処理も維持する。
