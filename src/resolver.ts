/** Reduce a wiki link to its display text; return other strings unchanged. */
function linkText(value: string): string {
  const m = /^\[\[([^\]]*)\]\]$/.exec(value.trim());
  if (!m) return value;
  const inner = m[1];
  const pipe = inner.lastIndexOf("|");
  if (pipe >= 0) return inner.slice(pipe + 1);
  const target = inner.split("#")[0].split("^")[0];
  return target.slice(target.lastIndexOf("/") + 1);
}

function scalar(value: unknown): string | null {
  const first = Array.isArray(value) ? value[0] : value;
  if (typeof first === "string") return linkText(first).trim() || null;
  if (typeof first === "number" || typeof first === "boolean") return String(first);
  return null;
}

/** First non-empty value among `properties`, in order; null if none. */
export function resolveTitle(
  frontmatter: Record<string, unknown> | undefined,
  properties: string[],
): string | null {
  if (!frontmatter) return null;
  for (const p of properties) {
    const t = scalar(frontmatter[p]);
    if (t) return t;
  }
  return null;
}
