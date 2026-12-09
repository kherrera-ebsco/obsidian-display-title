import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/**
 * Compare release metadata. Returns a list of problems; an empty list means everything agrees.
 * @param {{ version: string }} manifest
 * @param {{ version: string }} pkg
 * @param {string} [tag] a release tag, which must equal the version exactly (no "v" prefix)
 * @returns {string[]}
 */
export function checkVersions(manifest, pkg, tag) {
  const problems = [];
  if (manifest.version !== pkg.version) {
    problems.push(`manifest.json version ${manifest.version} differs from package.json version ${pkg.version}`);
  }
  if (tag !== undefined) {
    if (tag.startsWith("v")) problems.push(`tag ${tag} must not start with "v"`);
    else if (tag !== manifest.version) problems.push(`tag ${tag} differs from manifest.json version ${manifest.version}`);
  }
  return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const read = (p) => JSON.parse(readFileSync(p, "utf8"));
  const problems = checkVersions(read("manifest.json"), read("package.json"), process.argv[2]);
  for (const p of problems) console.error(`error: ${p}`);
  process.exit(problems.length ? 1 : 0);
}
