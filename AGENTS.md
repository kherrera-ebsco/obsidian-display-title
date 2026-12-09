# AGENTS.md

Guidance for AI coding agents (and humans) working on **Display Title**, a desktop-only Obsidian plugin that shows a frontmatter value (default `title`) instead of the filename in tabs, the window title, the file explorer, backlinks, canvas cards, the graph view and the `[[` link suggestions. See `README.md` for what users see and `CONTRIBUTING.md` for the human workflow.

## Commands

```sh
npm ci                  # install; versions are pinned exactly
npx tsc --noEmit        # typecheck (src and test; scripts are checked through the tests that import them)
npm test                # vitest, jsdom environment, ~150 tests, a few seconds
npm run build           # typecheck + release bundle into dist/ (no sourcemap)
npm run build:dev       # same, with an inline sourcemap
node scripts/check-versions.mjs [tag]   # manifest.json and package.json versions agree; tag has no "v"
```

Before saying work is done, run `npx tsc --noEmit && npm test && npm run build` and read the output. CI (`.github/workflows/ci.yml`) runs the same on every PR.

## Layout

| Path | Role |
|---|---|
| `src/main.ts` | Plugin entry: loads settings, builds the adapters, hands them to the controller |
| `src/resolver.ts` | Pure function: frontmatter plus an ordered property list gives a title or `null` |
| `src/titleService.ts` | Reads Obsidian's metadata cache, notifies subscribers on change (debounced) |
| `src/adapterController.ts` | Enables/disables each location adapter per its toggle; one adapter failing never affects the others |
| `src/adapters/*.ts` | One adapter per location (`tabs`, `explorer`, `backlinks`, `canvas`, `graph`, `linkSuggest`) implementing `LocationAdapter` (`enable`, `disable`, `refresh`) |
| `src/adapters/domRewrite.ts` | MutationObserver fallback used by backlinks and canvas |
| `src/adapters/safeTitle.ts` | Title lookup that must never throw inside a patched Obsidian method |
| `src/settings.ts`, `src/settingsData.ts` | Settings tab UI; settings validation and pure helpers (`normalizeSettings`, `reorder`, `renameProperty`) |
| `test/*.test.ts` | One test file per unit; adapters are tested against hand-built fakes |
| `scripts/*.mjs` | Small tested Node scripts used by CI (version check, PR title check, dev version) |
| `.github/workflows/` | `ci.yml`, `release.yml` (release-please), `preview.yml` (dev pre-releases) |

## Rules that protect existing behavior

- **Display only.** The plugin must never write to, rename or delete notes. A bug here can damage a user's vault.
- **Adapters patch undocumented Obsidian internals** (`getDisplayText`, explorer `fileItems`, graph/link-suggest internals). Each patch is guarded, targets a prototype once, and must restore the original on `disable()`. Never patch a *view's* `getDisplayText`: it also fills the rename input (see the comment in `src/adapters/tabs.ts`). Read the header comment of an adapter before changing it.
- Code inside a patched method must not throw: use `safeTitle`. A throw there breaks opening tabs or rendering the explorer.
- `enable`/`disable`/`refresh` must be safe to call repeatedly and in any order.
- Preserving functionality outranks tidying to Obsidian conventions. If a cleanup would change what a user sees, don't do it without asking.
- `manifest.json` `minAppVersion` is the highest `@since` of any Obsidian API the code calls (currently `Vault.getFileByPath`, 1.5.7). Re-check `node_modules/obsidian/obsidian.d.ts` when you add an API call.
- Not for the community store, so don't add store-policy work (no `versions.json`). Reliability and trust improvements are welcome.

## Testing

- Write the failing test first, watch it fail, then implement. New adapter behavior needs a test with fakes shaped like the real Obsidian objects (look at `test/tabs.test.ts` or `test/linkSuggest.test.ts`; build fresh classes per test so prototype patches never leak between tests).
- Pure logic (resolver, settings helpers, scripts) is tested directly, without fakes.
- Scripts in `scripts/` are `.mjs` with JSDoc and are imported by the tests (`allowJs` is on). A script has an exported pure function plus a small CLI entry guarded by `import.meta.url`.
- Workflow files are checked by text-level tests in `test/workflows.test.ts` (action pins, token scoping, ordering). Workflows can only truly run on GitHub, so say so when you change one and could not run it.
- Real Obsidian behavior can't be unit tested. To try a build, symlink `dist/` into a dev vault's `.obsidian/plugins/display-title` and reload Obsidian. Say plainly when something was not tried in Obsidian.

## Git, PRs and releases

- `main` is protected by a ruleset: **never push to `main`**. Branch, open a PR, squash merge. Required checks are `check` and `pr-title`.
- The PR title must be a conventional commit (`feat: …`, `fix: …`, `docs: …`, `chore: …`; optional scope and `!`). The squash title becomes the commit message and drives the version and changelog.
- **Do not edit versions by hand.** release-please keeps `manifest.json`, `package.json`, `package-lock.json`, `.release-please-manifest.json` and `CHANGELOG.md` in a release PR; merging that PR tags `X.Y.Z` (no `v` prefix) and publishes the release. Agents do not merge the release PR unless asked.
- Releases carry exactly `main.js`, `manifest.json`, `styles.css`, built by CI and attested. Don't commit `dist/`, `main.js` or `data.json`.
- A `preview` label on a same-repo PR publishes a dev pre-release (`<next patch>-dev.<branch>-<hash>.<run>`). Closing the PR deletes it.
- End commit messages and PR descriptions with whatever attribution your harness requires; don't add other trailers.

## Dependencies and supply chain

- Versions are pinned exactly (no `^` or `~`). Dependabot proposes weekly updates with a 7-day cooldown; review each one (`npm audit`, publish dates, new transitive packages) before merging. See `docs/dependencies.md`.
- GitHub Actions are pinned by full commit SHA with a version comment. Keep workflow `permissions` minimal and never interpolate untrusted values (PR titles, branch names) into `run:` scripts; pass them through `env:`.
- `package-lock.json` must resolve to `https://registry.npmjs.org/`. If your npm config points at a private registry, install with `--userconfig /dev/null --registry https://registry.npmjs.org/` when regenerating the lockfile, and check `grep '"resolved"' package-lock.json | grep -vc 'https://registry.npmjs.org/'` prints `0`.

## Keep the repository clean of private data

This repository is public. Its history was rewritten once to remove internal and personal information, and it must stay that way.

- Never commit internal registry URLs, absolute local paths (such as home-directory or vault paths), vault or note contents, tokens, or anything proprietary to an employer.
- Test fixtures use invented note names and frontmatter only.
- The author's commit email and the `kherrera-ebsco` GitHub handle are intentionally public. Don't add other personal details.
- `dist/` is ignored and may hold a user's local `data.json` and a symlinked vault build. Never delete or overwrite it without asking.
- If you find private data in history, stop and tell the author; rewriting public history needs their approval and a force-push that the ruleset blocks.

## Known limitations (not bugs to "fix" casually)

See the list in `README.md`. In short: the explorer still sorts by filename, the tab-list dropdown keeps filenames, backlinks and canvas only cover the main window, and an Obsidian update can silently break a single location because the patches rely on undocumented internals. When one breaks, the adapter controller isolates it; fix the adapter, add a test, and keep the others working.
