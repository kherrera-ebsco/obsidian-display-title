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

  it("documents the preview flow accurately", () => {
    const text = read("CONTRIBUTING.md");
    expect(text).not.toContain("0.2.0-dev");
    expect(text).toContain("0.1.1-dev");
    expect(text).toMatch(/create the `preview` label/i);
    expect(text).toMatch(/manual.*never cleaned up|never cleaned up.*manual/is);
    expect(text).toMatch(/removing the label/i);
  });

  it("tells users to enable community plugins in the README", () => {
    expect(read("README.md")).toMatch(/Restricted mode/);
  });

  it("runs preview shell steps with pipefail and covers more than 30 releases", () => {
    const yml = read(".github/workflows/preview.yml");
    expect(yml.match(/^ {8}shell: bash$/gm)?.length).toBeGreaterThanOrEqual(3);
    expect(yml).not.toMatch(/gh release list(?! --limit 1000)(?! --exclude-pre-releases --limit 1000)/);
    expect(yml).not.toContain("xargs");
  });

  it("lets a re-run replace an existing dev release instead of failing on the tag", () => {
    expect(read(".github/workflows/preview.yml")).toMatch(/gh release view "\$VERSION"/);
  });

  it("serializes cleanup with the build for the same branch", () => {
    const yml = read(".github/workflows/preview.yml");
    const cleanup = yml.slice(yml.indexOf("\n  cleanup:"));
    expect(cleanup).toMatch(/concurrency:\n\s+group: preview-\$\{\{ github\.event\.pull_request\.head\.ref \}\}/);
  });

  it("does not re-run or cancel the full CI check when only a PR title is edited", () => {
    const yml = read(".github/workflows/ci.yml");
    expect(yml).not.toMatch(/^concurrency:/m);
    const check = yml.slice(yml.indexOf("\n  check:"), yml.indexOf("\n  pr-title:"));
    expect(check).toContain("github.event.action != 'edited'");
    expect(check).toMatch(/concurrency:/);
  });
});
