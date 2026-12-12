// discord.js adapter for the READY watchdog.
import type { Client } from "discord.js";
import {
  NOT_READY_LIMIT_MS,
  ReadyWatchdog,
  WATCHDOG_INTERVAL_MS,
} from "../domain/watchdog.js";
import { logger } from "../platform/logger.js";

// ==========================================
// 停滞を検知したらログを残してプロセスを終了する（pm2 が再起動する）。
// 戻り値は停止関数（終了処理・テスト用）。
export function attachReadyWatchdog(
  client: Client,
  options: {
    limitMs?: number;
    intervalMs?: number;
    log?: (message: string) => void;
    exit?: (code: number) => void;
  } = {},
): () => void {
  const limitMs = options.limitMs ?? NOT_READY_LIMIT_MS;
  const intervalMs = options.intervalMs ?? WATCHDOG_INTERVAL_MS;
  const log = options.log ?? ((message: string) => logger.error(message));
  const exit = options.exit ?? ((code: number) => process.exit(code));
  const watchdog = new ReadyWatchdog(Date.now());
  const timer = setInterval(() => {
    const now = Date.now();
    watchdog.observe(client.isReady(), now);
    if (!watchdog.isExpired(now, limitMs)) return;
    log(
      `[watchdog] READY が ${Math.round(limitMs / 1000)} 秒以上来ないためプロセスを終了します (supervisor が再起動します)`,
    );
    watchdog.onFire(now);
    exit(1);
  }, intervalMs);
  timer.unref();
  return () => clearInterval(timer);
}
