// Command execution log line (format preserved from the previous
// version; records names/IDs/outcome only, never user input).
// ==========================================
// 📝 コマンドが実行されるたびに標準出力へ1行残す（標準出力に残る形）。
// 書式は統一する:
//   [exec] <ISO時刻> cmd=<名前> route=<slash|context|prefix>
//          guild=<ID> channel=<ID> user=<ID> result=<ok|error>
// 失敗時は末尾に error="<要点>" を付ける。記録するのはコマンド名・
// ID類・成否のみで、利用者の入力テキスト（オプション値やメッセージ
// 本文）は記録しない。ops_runs（スケジューラーの実行記録）とは別に、
// 「コマンドが呼ばれた事実」を残すための記録である。
export interface CommandExecLogInput {
  commandName: string;
  route: "slash" | "context" | "prefix";
  guildId: string | null;
  channelId: string | null;
  userId: string;
  error?: unknown;
  now?: Date;
}

export function formatCommandExecLog(input: CommandExecLogInput): string {
  const at = (input.now ?? new Date()).toISOString();
  const base =
    `[exec] ${at} cmd=${input.commandName} route=${input.route} ` +
    `guild=${input.guildId ?? "-"} channel=${input.channelId ?? "-"} ` +
    `user=${input.userId} result=${input.error ? "error" : "ok"}`;
  if (!input.error) return base;
  const raw =
    input.error instanceof Error ? input.error.message : String(input.error);
  // 1行書式を保つため、空白類と引用符を潰して短くする
  const summary = raw
    .replace(/[\s"]+/g, " ")
    .trim()
    .slice(0, 120);
  return `${base} error="${summary}"`;
}

export function logCommandExec(input: CommandExecLogInput): void {
  process.stdout.write(`${formatCommandExecLog(input)}\n`);
}
