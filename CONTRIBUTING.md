# Contributing

## Development

```bash
npm ci
npm run typecheck
npm test
npm run check
npm run format:check
```

## Conventions

- Keep the layer boundaries (`src/config` / `src/domain` /
  `src/platform` / `src/discord`); `npm run check` enforces them.
- Behaviour changes need tests. Command definitions and the DB schema
  are pinned by parity fixtures — if you change them intentionally,
  update `tests/fixtures/` and `docs/parity.md` in the same change.
- Commits: English Conventional Commits.
- Never commit `.env`, tokens, or production data.
