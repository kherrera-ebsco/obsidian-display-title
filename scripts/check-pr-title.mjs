import { pathToFileURL } from "node:url";

const TYPES = "feat|fix|docs|chore|refactor|test|ci|build|perf|style|revert";
const PATTERN = new RegExp(`^(${TYPES})(\\([^()\\s]+\\))?!?: \\S.*$`);

/** True when `title` is a conventional-commit subject (type, optional scope, optional "!", ": ", text). */
export function isConventionalTitle(title) {
  return PATTERN.test(title);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const title = process.env.PR_TITLE ?? "";
  if (!isConventionalTitle(title)) {
    console.error(`error: PR title is not a conventional commit (feat: ..., fix: ..., docs: ..., chore: ...): ${JSON.stringify(title)}`);
    process.exit(1);
  }
}
