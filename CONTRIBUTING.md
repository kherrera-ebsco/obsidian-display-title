# Contributing

## Workflow

1. Branch from `main` (`feat/...`, `fix/...`).
2. Open a pull request. The PR title must be a [conventional commit](https://www.conventionalcommits.org) (`feat: ...`, `fix: ...`, `docs: ...`, `chore: ...`); CI checks it. PRs are squash-merged, so the title becomes the commit message that sets the next version and the changelog.
3. CI must pass (typecheck, tests, build).

## Releases

Releases are automated with [release-please](https://github.com/googleapis/release-please). After changes land on `main`, a **release PR** appears that bumps the version in `manifest.json` and `package.json` and updates `CHANGELOG.md`. Merging it creates the tag (for example `0.2.0`, no `v` prefix) and a GitHub Release with `main.js`, `manifest.json` and `styles.css`.

### Release prerequisites

- The repository secret `RELEASE_PLEASE_TOKEN` must exist: a fine-grained personal access token limited to this repository with Contents and Pull requests set to read and write. A token is needed so CI runs on the release PR. Set an expiry and renew it before it lapses, or the release job fails.
- The repository must be **public** before the first release. Build-provenance attestations are not available on private repositories of personal accounts, so the attestation step fails there. Assets are uploaded first, so a failure still leaves the release usable.
- Leave GitHub's **immutable releases** setting off. The workflow uploads assets after release-please publishes the release, which an immutable release would refuse.
- The first release is computed from the history (0.0.0 plus `feat:` commits gives 0.1.0). If the release PR proposes another version, add an empty commit to `main` with the footer `Release-As: 0.1.0`; that one-off footer does not affect later releases.

## Trying a branch (dev pre-release)

One-time setup: create the `preview` label in the repository (Issues → Labels).

Add the `preview` label to a PR from a branch in this repository. A GitHub pre-release such as `0.1.1-dev.my-branch-1a2b3c.3` is built and published (it never becomes "latest"; the name is the next patch of the last stable release, the branch name and a short hash of it, and the run number). Each new push to the PR replaces the branch's earlier dev release. In BRAT, choose that version to install it.

- Closing or merging the PR deletes its dev releases and tags. Removing the label does not, and reopening a PR does not rebuild until the next push or relabel.
- You can also run the **Dev pre-release** workflow manually on a branch. Releases from manual runs are never cleaned up automatically; delete them with `gh release delete <tag> --cleanup-tag`.

## Local checks

```sh
npm ci
npx tsc --noEmit
npm test
npm run build
```
