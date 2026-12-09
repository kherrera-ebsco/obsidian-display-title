import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");

describe("release pipeline invariants", () => {
  it("does not pin release-as in the release-please config (it would block every later release)", () => {
    const config = JSON.parse(read("release-please-config.json"));
    expect(config.packages["."]["release-as"]).toBeUndefined();
  });

  it("uploads release assets before attesting them, so a failed attestation never leaves a release empty", () => {
    const yml = read(".github/workflows/release.yml");
    const upload = yml.indexOf("gh release upload");
    const attest = yml.indexOf("actions/attest@");
    expect(upload).toBeGreaterThan(-1);
    expect(attest).toBeGreaterThan(upload);
  });

  it("keeps the write token out of the preview job's environment, where npm scripts would see it", () => {
    const yml = read(".github/workflows/preview.yml");
    // Job-level env entries are indented 6 spaces; step-level entries are indented 10.
    expect(yml).not.toMatch(/^ {6}GH_TOKEN:/m);
    expect(yml.match(/^ {10}GH_TOKEN:/gm)?.length).toBeGreaterThanOrEqual(3);
  });

  it("documents the release prerequisites", () => {
    const text = read("CONTRIBUTING.md");
    expect(text).toContain("RELEASE_PLEASE_TOKEN");
    expect(text).toMatch(/public/i);
    expect(text).toMatch(/immutable releases/i);
    expect(text).toContain("Release-As:");
  });
});
