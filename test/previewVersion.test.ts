import { describe, expect, it } from "vitest";
import { branchSlug, previewVersion } from "../scripts/preview-version.mjs";

describe("previewVersion", () => {
  it("slugs a branch and keeps the base when it is not yet released", () => {
    expect(previewVersion("0.1.0", "feat/Graph View!", 7, false)).toMatch(/^0\.1\.0-dev\.feat-graph-view-[0-9a-f]{6}\.7$/);
  });

  it("bumps the patch when the base is already a stable release", () => {
    expect(previewVersion("0.1.0", "fix/x", 3, true)).toMatch(/^0\.1\.1-dev\.fix-x-[0-9a-f]{6}\.3$/);
  });

  it("limits the readable part of the slug to 30 characters without a trailing dash", () => {
    const slug = branchSlug("feature/".padEnd(60, "a-"));
    const readable = slug.replace(/-[0-9a-f]{6}$/, "");
    expect(readable.length).toBeLessThanOrEqual(30);
    expect(readable.endsWith("-")).toBe(false);
  });

  it("keeps branches whose readable slugs match from colliding", () => {
    expect(branchSlug("feature/x")).not.toBe(branchSlug("feature-x"));
    const long = "dependabot/npm_and_yarn/".padEnd(40, "q");
    expect(branchSlug(`${long}-one`)).not.toBe(branchSlug(`${long}-two`));
  });

  it("gives the same slug for the same branch", () => {
    expect(branchSlug("feat/graph")).toBe(branchSlug("feat/graph"));
  });

  it("falls back to 'branch' when nothing usable is left", () => {
    expect(previewVersion("0.1.0", "///", 1, false)).toMatch(/^0\.1\.0-dev\.branch-[0-9a-f]{6}\.1$/);
  });

  it.each(["main", "feat/ünïcode-名前", "a".repeat(100), "UPPER_case.dots", "-lead-and-trail-"])("always yields a valid version for %s", (branch) => {
    expect(previewVersion("1.2.3", branch, 12, true)).toMatch(/^\d+\.\d+\.\d+-dev\.[a-z0-9-]+\.\d+$/);
  });
});
