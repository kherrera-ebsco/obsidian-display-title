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
  it("returns null for an empty array or an empty first item", () => {
    expect(resolveTitle({ aliases: [] }, ["aliases"])).toBeNull();
    expect(resolveTitle({ aliases: ["", "x"] }, ["aliases"])).toBeNull();
  });
  it("uses the first item of an array", () => {
    expect(resolveTitle({ aliases: ["A", "B"] }, P)).toBe("A");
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
});
