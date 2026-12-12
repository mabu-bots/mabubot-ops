# Security Policy

## Reporting a vulnerability

Please report security issues privately to the repository maintainer
(e.g. via GitHub's private vulnerability reporting if enabled) instead
of opening a public issue. Do not include real bot tokens or user data
in reports.

## Handling secrets

- The Discord token lives only in `.env` (git-ignored) or the process
  environment. Never commit it, and rotate it immediately if it leaks.
- `npm run check` scans the tree for token-shaped strings, webhook
  URLs, invite URLs and other personal infrastructure before release.
