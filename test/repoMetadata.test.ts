import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");
const json = (p: string) => JSON.parse(read(p));

describe("repository metadata", () => {
  it("declares the MIT license in package.json and is private so it is never published to npm by accident", () => {
    const pkg = json("package.json");
    expect(pkg.license).toBe("MIT");
    expect(pkg.private).toBe(true);
  });

  it("names the author in the manifest", () => {
    const manifest = json("manifest.json");
    expect(manifest.author).toBe("Kevin Herrera");
    expect(manifest.authorUrl).toBe("https://github.com/kherrera-ebsco");
  });

  it("keeps manifest and package versions equal", () => {
    expect(json("manifest.json").version).toBe(json("package.json").version);
  });

  it("ships an MIT LICENSE file with the copyright holder", () => {
    const text = read("LICENSE");
    expect(text.startsWith("MIT License")).toBe(true);
    expect(text).toContain("Copyright (c) 2026 Kevin Herrera");
  });

  it("has no store-only versions.json and no personal install script", () => {
    expect(existsSync("versions.json")).toBe(false);
    expect(existsSync("scripts/install.sh")).toBe(false);
  });

  it("ignores .DS_Store files", () => {
    expect(read(".gitignore").split("\n")).toContain(".DS_Store");
  });
});
