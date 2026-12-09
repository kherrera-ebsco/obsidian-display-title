import { describe, expect, it } from "vitest";
import { isConventionalTitle } from "../scripts/check-pr-title.mjs";

describe("isConventionalTitle", () => {
  it.each(["feat: add x", "fix(graph)!: y", "chore(deps): bump esbuild", "docs: update README"])("accepts %s", (t) => {
    expect(isConventionalTitle(t)).toBe(true);
  });

  it.each(["Update stuff", "feat:", "feat add x", "", "feat: ", "unknown: thing", "Feat: x"])("rejects %j", (t) => {
    expect(isConventionalTitle(t)).toBe(false);
  });
});
