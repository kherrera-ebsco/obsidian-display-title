import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";

/**
 * Readable part (lowercase, dash-separated, at most 30 characters, "branch" when nothing usable remains)
 * plus a 6-character hash of the full branch name, so branches that read alike never share a slug.
 */
export function branchSlug(branch) {
  const readable = branch
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .slice(0, 30)
    .replace(/-+$/, "");
  const hash = createHash("sha1").update(branch).digest("hex").slice(0, 6);
  return `${readable || "branch"}-${hash}`;
}

/**
 * Version for a dev pre-release: `<base>-dev.<slug>.<run>`. When `stable` is true a stable release of
 * `base` already exists, so the patch is bumped to keep the dev version above it.
 */
export function previewVersion(base, branch, run, stable) {
  const [major, minor, patch] = base.split(".").map(Number);
  const core = stable ? `${major}.${minor}.${patch + 1}` : `${major}.${minor}.${patch}`;
  return `${core}-dev.${branchSlug(branch)}.${run}`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  if (args[0] === "--slug") {
    console.log(branchSlug(args[1] ?? ""));
  } else {
    const [base, branch, run, stable] = args;
    console.log(previewVersion(base, branch, Number(run), stable === "true"));
  }
}
