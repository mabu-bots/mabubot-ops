// Structured logger. One JSON object per line; LOG_LEVEL filters output.
// Kept dependency-free and config-free so any layer may import it without
// triggering full environment validation (tests import feature modules).
export type LogLevel = "debug" | "info" | "warn" | "error";

const ORDER: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

function threshold(): number {
  const raw = process.env.LOG_LEVEL?.trim().toLowerCase();
  return raw && raw in ORDER ? ORDER[raw as LogLevel] : ORDER.info;
}

function serialize(value: unknown): unknown {
  if (value instanceof Error) {
    return { name: value.name, message: value.message, stack: value.stack };
  }
  if (typeof value === "bigint") return value.toString();
  return value;
}

function write(level: LogLevel, message: unknown, args: unknown[]): void {
  if (ORDER[level] < threshold()) return;
  const entry: Record<string, unknown> = {
    time: new Date().toISOString(),
    level,
    msg: typeof message === "string" ? message : String(message),
  };
  if (args.length === 1) entry.detail = serialize(args[0]);
  else if (args.length > 1) entry.detail = args.map(serialize);
  const line = `${JSON.stringify(entry)}\n`;
  if (level === "error" || level === "warn") process.stderr.write(line);
  else process.stdout.write(line);
}

export const logger = {
  debug: (message: unknown, ...args: unknown[]): void =>
    write("debug", message, args),
  info: (message: unknown, ...args: unknown[]): void =>
    write("info", message, args),
  warn: (message: unknown, ...args: unknown[]): void =>
    write("warn", message, args),
  error: (message: unknown, ...args: unknown[]): void =>
    write("error", message, args),
};
