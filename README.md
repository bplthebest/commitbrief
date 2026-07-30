# CommitBrief

Turn your git log into a clean, manager-readable status update — right inside VS Code. Rule-based and fully offline: no AI, no API keys, no data leaves your machine.

## Usage

1. Open a git repository in VS Code.
2. Run **CommitBrief: Generate Status Update** from the Command Palette (`Cmd/Ctrl+Shift+P`).
3. A markdown status update opens in a new editor — edit, copy, ship.

Prefer skipping the editor? **CommitBrief: Generate Status Update to Clipboard** copies it directly.

## What it produces

```markdown
# Status update — my-repo (last 7 days)

**14 commits** · 32 files changed · +1,204 / −380 lines

## Features
- **auth:** Add SSO login
- Add export button (PROJ-42)

## Fixes
- Correct token expiry check

## Build & CI
- Bump lodash from 4.17.20 to 4.17.21
```

Commits are grouped by conventional-commit type (`feat:`, `fix:`, `refactor:`, …). Non-conventional subjects are classified by keyword heuristics. Duplicates are collapsed, ticket refs like `[PROJ-42]` are moved to the end, and `!` breaking changes are surfaced in their own section at the top.

## Settings

| Setting | Default | Description |
|---|---|---|
| `commitbrief.days` | `7` | How many days back to include |
| `commitbrief.onlyMine` | `true` | Only your commits (matched by `git user.email`) |
| `commitbrief.includeStats` | `true` | Commit/file/line stats at the top |
| `commitbrief.includeMerges` | `false` | Include merge commits |

## Development

```bash
npm install
npm test        # compile + unit tests for the summarizer core
```

Press `F5` in VS Code to launch an Extension Development Host with the extension loaded.

To package a `.vsix` for installation or Marketplace publishing:

```bash
npm run package
```

## License

MIT
