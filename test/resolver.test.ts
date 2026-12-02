import { describe, expect, it } from "vitest";
import { resolveTitle } from "../src/resolver";

const P = ["title", "aliases", "parent"];

describe("resolveTitle", () => {
  it("returns the first property's value", () => {
    expect(resolveTitle({ title: "Foo" }, ["title", "aliases"])).toBe("Foo");
  });
  it("falls through whitespace-only and null values", () => {
    expect(resolveTitle({ title: "  ", aliases: ["Bar"] }, P)).toBe("Bar");
    expect(resolveTitle({ title: null, aliases: ["Bar"] }, P)).toBe("Bar");
  });
  it("returns null for an empty array or one with only empty items", () => {
    expect(resolveTitle({ aliases: [] }, ["aliases"])).toBeNull();
    expect(resolveTitle({ aliases: ["", "  ", null] }, ["aliases"])).toBeNull();
  });
  it("uses the first non-empty item of an array", () => {
    expect(resolveTitle({ aliases: ["A", "B"] }, P)).toBe("A");
    expect(resolveTitle({ aliases: ["", "  ", "x", "y"] }, ["aliases"])).toBe("x");
    expect(resolveTitle({ aliases: [null, 7] }, ["aliases"])).toBe("7");
  });
  it("falls through to the next property when an array has no usable item", () => {
    expect(resolveTitle({ aliases: ["", " "], parent: "[[Name]]" }, P)).toBe("Name");
  });
  it("reduces links inside arrays to their display text", () => {
    expect(resolveTitle({ aliases: ["", "[[ID|Shown]]"] }, ["aliases"])).toBe("Shown");
  });
  it("displays numbers as text", () => {
    expect(resolveTitle({ title: 2026 }, P)).toBe("2026");
  });
  it("uses the alias of a piped link", () => {
    expect(resolveTitle({ parent: "[[20261001072754626|Test Entity]]" }, P)).toBe("Test Entity");
  });
  it("strips folder, heading and block from links", () => {
    expect(resolveTitle({ parent: "[[folder/Name#Heading]]" }, P)).toBe("Name");
    expect(resolveTitle({ parent: "[[ID#^b|Shown]]" }, P)).toBe("Shown");
  });
  it("uses the target of a bare link", () => {
    expect(resolveTitle({ parent: "[[Name]]" }, P)).toBe("Name");
  });
  it("returns null without frontmatter, a match, or properties", () => {
    expect(resolveTitle(undefined, P)).toBeNull();
    expect(resolveTitle({ other: "x" }, P)).toBeNull();
    expect(resolveTitle({ title: "x" }, [])).toBeNull();
  });
  it("reads an unquoted YAML link (parsed as a nested array) as a link", () => {
    expect(resolveTitle({ parent: [["20261001072754626|Test Entity"]] }, P)).toBe("Test Entity");
    expect(resolveTitle({ parent: [["Name"]] }, P)).toBe("Name");
    expect(resolveTitle({ aliases: [[], [""], "x"] }, ["aliases"])).toBe("x");
  });
});
