import { describe, expect, it } from "vitest";
import { branchSlug, previewVersion } from "../scripts/preview-version.mjs";

describe("previewVersion", () => {
  it("slugs a branch and keeps the base when it is not yet released", () => {
    expect(previewVersion("0.1.0", "feat/Graph View!", 7, false)).toBe("0.1.0-dev.feat-graph-view.7");
  });

  it("bumps the patch when the base is already a stable release", () => {
    expect(previewVersion("0.1.0", "fix/x", 3, true)).toBe("0.1.1-dev.fix-x.3");
  });

  it("limits the slug to 30 characters without a trailing dash", () => {
    const slug = branchSlug("feature/".padEnd(60, "a-"));
    expect(slug.length).toBeLessThanOrEqual(30);
    expect(slug.endsWith("-")).toBe(false);
  });

  it("falls back to 'branch' when nothing usable is left", () => {
    expect(previewVersion("0.1.0", "///", 1, false)).toBe("0.1.0-dev.branch.1");
  });

  it.each(["main", "feat/ünïcode-名前", "a".repeat(100), "UPPER_case.dots", "-lead-and-trail-"])("always yields a valid version for %s", (branch) => {
    expect(previewVersion("1.2.3", branch, 12, true)).toMatch(/^\d+\.\d+\.\d+-dev\.[a-z0-9-]+\.\d+$/);
  });
});
