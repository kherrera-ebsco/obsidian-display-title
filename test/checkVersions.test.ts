import { describe, expect, it } from "vitest";
import { checkVersions } from "../scripts/check-versions.mjs";

describe("checkVersions", () => {
  it("accepts equal manifest and package versions", () => {
    expect(checkVersions({ version: "0.1.0" }, { version: "0.1.0" })).toEqual([]);
  });

  it("reports a mismatch naming both versions", () => {
    const problems = checkVersions({ version: "0.2.0" }, { version: "0.1.0" });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("0.2.0");
    expect(problems[0]).toContain("0.1.0");
  });

  it("rejects a tag with a v prefix", () => {
    expect(checkVersions({ version: "0.1.0" }, { version: "0.1.0" }, "v0.1.0")).not.toEqual([]);
  });

  it("accepts a tag equal to the version", () => {
    expect(checkVersions({ version: "0.1.0" }, { version: "0.1.0" }, "0.1.0")).toEqual([]);
  });

  it("rejects a tag that differs from the version", () => {
    expect(checkVersions({ version: "0.1.0" }, { version: "0.1.0" }, "0.1.1")).not.toEqual([]);
  });
});
