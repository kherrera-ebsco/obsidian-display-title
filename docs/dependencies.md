# Dependencies

Installed 2026-12-02 with `npm install --before=2026-11-18T21:26:55Z`. All versions pinned exactly. `npm audit`: 0 vulnerabilities. All 156 locked packages (direct and transitive) were published before the cutoff (newest: tinybench 6.2.4, 2026-11-18T21:07Z).

| Package | Version | Published |
|---|---|---|
| @types/node | 26.6.11 | 2026-11-26T00:49:59.710Z |
| esbuild | 0.28.2 | 2026-08-08T20:00:55.454Z |
| jsdom | 31.0.1 | 2026-11-13T06:36:48.104Z |
| monkey-around | 3.0.0 | 2024-02-05T03:46:31.654Z |
| obsidian | 1.14.4 | 2026-10-08T22:27:35.586Z |
| typescript | 7.0.2 | 2026-07-08T15:55:18.431Z |
| vitest | 5.1.2 | 2026-11-25T11:52:10.118Z |

Updated 2026-12-09 (Dependabot): `@types/node` and `vitest`, plus the transitive packages they pull in (vite 8.4.1, rolldown 1.3.4 and others). Every changed package was published at least 7 days before the update; `npm audit`: 0 vulnerabilities. The update adds one Windows-only optional dependency of vite (`napi-windows-process-start-time`), which is not installed on macOS or Linux.

## Automated updates

Dependabot proposes weekly updates for npm packages and GitHub Actions (workflow actions are pinned by commit SHA). A 7-day cooldown keeps brand-new releases out, in the spirit of the age rule above. Review each update PR, check `npm audit`, and keep versions pinned exactly.
