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
  if (typeof value === "string") return linkText(value).trim() || null;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return null;
}

/** A scalar value, or the first non-empty scalar item of an array. */
function firstValue(value: unknown): string | null {
  if (!Array.isArray(value)) return scalar(value);
  for (const item of value) {
    // An unquoted YAML `[[Target|Name]]` is parsed as the nested array [["Target|Name"]].
    const t = Array.isArray(item) && item.length === 1 && typeof item[0] === "string" ? scalar(`[[${item[0]}]]`) : scalar(item);
    if (t) return t;
  }
  return null;
}

/** First non-empty value among `properties`, in order; null if none. */
export function resolveTitle(
  frontmatter: Record<string, unknown> | undefined,
  properties: string[],
): string | null {
  if (!frontmatter) return null;
  for (const p of properties) {
    const t = firstValue(frontmatter[p]);
    if (t) return t;
  }
  return null;
}
