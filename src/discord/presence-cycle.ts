// Stateful presence-cycle driver (discord.js adapter).
import { ActivityType, type Client } from "discord.js";
import { nextPresenceSend, presenceCycleText } from "../domain/presence.js";
import { logger } from "../platform/logger.js";

let startedAtMs: number | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

// 👀 現在のプレゼンス文字列（表示確認用）
export function currentPresenceText(client: Client): string {
  const name = client.user?.username ?? "";
  return presenceCycleText(name, startedAtMs ?? Date.now(), new Date());
}

function applyPresence(client: Client, at: Date): void {
  if (!client.user || startedAtMs === null) return;
  const text = presenceCycleText(client.user.username, startedAtMs, at);
  try {
    client.user.setActivity(text, { type: ActivityType.Playing });
    logger.info(`[presence-cycle] ${text}`);
  } catch (error) {
    logger.error("[presence-cycle] presence update failed:", error);
  }
}

// 🚀 サイクルを開始する。呼び出しのたびに現在の値を即時適用し、
// 境界タイマーは多重起動しても1本だけ動く。経過時間の起点は最初の
// 呼び出し時刻に固定される（再接続や再適用ではリセットしない）。
export function startPresenceCycle(client: Client): void {
  if (startedAtMs === null) startedAtMs = Date.now();
  applyPresence(client, new Date());
  if (timer !== null) return;
  const tick = (): void => {
    const { sendAt, boundary } = nextPresenceSend(Date.now());
    timer = setTimeout(
      () => {
        // 値は送信時刻ではなく境界時点のものを使う（先行送信）
        applyPresence(client, new Date(boundary));
        tick();
      },
      Math.max(0, sendAt - Date.now()),
    );
    timer.unref?.();
  };
  tick();
}
