# GEMINI.md

Follow [`AGENTS.md`](./AGENTS.md) as the single source of truth for repository architecture, invariants, security rules, and verification steps.

## Gemini-Specific Preferences

- **Response Language**: Reply in **Burmese**, keeping code, file paths, shell commands, endpoints, and database/Excel column names in English inside backticks.
- **Workflow Skills**: When updating Excel trackers or deploying/troubleshooting on Windows 10 WSL2 + Docker, follow the matching checklist under `.agents/skills/`.
- **No Duplication**: Keep all architectural and operational updates in `AGENTS.md` and `docs/`; keep this file as a thin pointer.
