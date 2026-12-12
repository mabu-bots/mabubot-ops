# Parity checklist (v1.0.0 -> v2.0.0)

How fixtures were made: the previous version was built in a scratch copy,
`allCommands.map(c => c.toJSON())` was dumped to
`tests/fixtures/commands.json`, a fresh store's `sqlite_master`
(type/name/sql, whitespace-normalized) to `tests/fixtures/schema.json`,
and the template list to `tests/fixtures/templates.json` with the
hardcoded community name / invite URL replaced by `{community_name}` /
`{invite_url}`. `tests/parity.test.ts` deep-compares all three on every
test run.

## Machine-checked

- [x] All 8 slash commands — names, descriptions, options, choices,
  required flags, default member permissions
  (`welcome autorole poll recruit timer ops ping help`): identical JSON.
- [x] All 9 posting templates (ids, titles, bodies, draft kinds):
  identical apart from the two variables above, now supplied from
  `COMMUNITY_NAME` (default: previous name) / `COMMUNITY_INVITE_URL`.
- [x] SQLite schema (12 tables incl. `sqlite_sequence` + 4 indexes):
  identical; an existing `data/mabubot-ops.db` opens unconverted. The
  legacy single-autorole table migration is kept.

## Ported tests (behaviour pinned by the previous test suite)

- [x] Time parsing, welcome rendering, autorole role checks, command
  exec log format (`tests/util.test.ts`)
- [x] Scheduler due/idempotency/rate-limit/default schedules, templates,
  stats summary (`tests/ops.test.ts`)
- [x] DB backup + retention pruning (`tests/backup.test.ts`)
- [x] Presence cycle text/timing (`tests/presence-cycle.test.ts`)
- [x] READY watchdog (`tests/watchdog.test.ts`)

## Preserved by construction (handler bodies moved, not rewritten)

- [x] Welcome message rendering (`{user}` `{server}` `{count}`, 4096-char
  truncation), autorole checks (hierarchy, strong-permission warning,
  max 10), bulk-then-individual retry
- [x] Polls/recruits (DB-first creation, button votes, auto-close),
  timers (persisted, rescheduled, owner-only cancel)
- [x] Operations scheduler: JST due rules, daily idempotency keys,
  same-day catch-up, 4 posts/hour/guild rate limit, auto-pause after
  3 consecutive failures, 6 default schedules
- [x] Draft approval flow (pending-only decisions, Discord drafts post
  on approval, X/note drafts stay approved for external posting),
  mention sanitization, `allowedMentions: { parse: [] }` auto-posts
- [x] Daily stats (counts only, no message bodies), weekly/monthly
  summaries, startup DB backup with retention
- [x] Command overwrite sync / clear tools (PUT replace + verify),
  command exec log line format
- [x] Japanese user-facing strings, embed colours/footer default
  (`EMBED_FOOTER_TEXT` can override), help/ping text
- [x] Old env names (`DISCORD_TOKEN`, `DISCORD_APPLICATION_ID`,
  `DATA_DIR`, `DB_BACKUP_RETENTION`, `DISCORD_GUILD_ID(S)`) keep working

## Intentional differences (safe defaults / public-ready)

- Privileged intent is opt-in: `ENABLE_GUILD_MEMBERS_INTENT` (default
  off). Without it, welcome/autorole/join-leave stats do not fire.
- Automatic scheduler execution is opt-in: `OPS_SCHEDULER_ENABLED`
  (default off). Manual `/ops run` and draft approval still work.
- Hardcoded community links removed: invite URL via
  `COMMUNITY_INVITE_URL` (unset renders as 「（未設定）」 in drafts),
  welcome guide field via `WELCOME_GUIDE_TEXT` (unset omits the field),
  community name via `COMMUNITY_NAME`.
  Migration: set the four variables above for previous behaviour.
- Logs are structured JSON lines (`LOG_LEVEL`); the command exec log
  line format is unchanged. Scheduler tick failures now go through an
  injected sink (same log destination in `src/index.ts`).
- Config typo detection: unknown variables with known prefixes fail fast.
- Graceful shutdown also destroys the Discord client; login failure and
  missing token exit non-zero with a clear message and send nothing.
