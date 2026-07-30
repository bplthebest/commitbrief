# Changelog

## 0.1.0 — 2026-07-29

Initial release.

- `CommitBrief: Generate Status Update` — opens a grouped markdown status update in a new editor
- `CommitBrief: Generate Status Update to Clipboard` — copies it directly
- Conventional-commit classification with keyword fallbacks for plain subjects
- Breaking changes (`!`) surfaced in a dedicated section
- Duplicate collapsing and `[TICKET-123]` refs moved to line end
- Commit / file / line-change stats
- Settings: `days`, `onlyMine`, `includeStats`, `includeMerges`
- Fully offline — no network calls, zero runtime dependencies
