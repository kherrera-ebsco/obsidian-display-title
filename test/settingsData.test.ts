import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, normalizeSettings } from "../src/settingsData";

describe("normalizeSettings", () => {
  it("returns defaults for missing or non-object data", () => {
    for (const bad of [null, undefined, "x", 5, [], true]) expect(normalizeSettings(bad)).toEqual(DEFAULT_SETTINGS);
  });
  it("does not share state with DEFAULT_SETTINGS", () => {
    const s = normalizeSettings(null);
    s.properties.push("x");
    s.locations.tabs = false;
    expect(DEFAULT_SETTINGS.properties).toEqual(["title"]);
    expect(DEFAULT_SETTINGS.locations.tabs).toBe(true);
  });
  it("keeps valid saved properties and locations", () => {
    const saved = { properties: ["title", "aliases", "parent"], locations: { tabs: false, graph: true } };
    const s = normalizeSettings(saved);
    expect(s.properties).toEqual(["title", "aliases", "parent"]);
    expect(s.locations).toEqual({ ...DEFAULT_SETTINGS.locations, tabs: false });
  });
  it("drops non-string, blank and duplicate properties", () => {
    expect(normalizeSettings({ properties: ["title", 3, "  ", "title", " aliases "] }).properties).toEqual(["title", "aliases"]);
  });
  it("uses the default list when properties is not an array, but keeps an empty array", () => {
    expect(normalizeSettings({ properties: "title" }).properties).toEqual(["title"]);
    expect(normalizeSettings({ properties: [] }).properties).toEqual([]);
  });
  it("ignores non-boolean location values", () => {
    const s = normalizeSettings({ locations: { tabs: "false", explorer: 0, canvas: false } });
    expect(s.locations).toEqual({ ...DEFAULT_SETTINGS.locations, canvas: false });
  });
  it("ignores a non-object locations value", () => {
    expect(normalizeSettings({ locations: "off" }).locations).toEqual(DEFAULT_SETTINGS.locations);
  });
});

import { reorder } from "../src/settingsData";

describe("reorder", () => {
  const L = ["a", "b", "c", "d"];
  it("moves an item down to an insertion slot (slot counts positions before removal)", () => {
    expect(reorder(L, 0, 3)).toEqual(["b", "c", "a", "d"]);
    expect(reorder(L, 0, 4)).toEqual(["b", "c", "d", "a"]);
  });
  it("moves an item up", () => {
    expect(reorder(L, 3, 0)).toEqual(["d", "a", "b", "c"]);
    expect(reorder(L, 2, 1)).toEqual(["a", "c", "b", "d"]);
  });
  it("is a no-op when dropped where it already is", () => {
    expect(reorder(L, 1, 1)).toEqual(L);
    expect(reorder(L, 1, 2)).toEqual(L);
  });
  it("does not mutate its input and ignores out-of-range indexes", () => {
    const copy = [...L];
    reorder(L, 0, 3);
    expect(L).toEqual(copy);
    expect(reorder(L, 9, 0)).toEqual(L);
    expect(reorder(L, 0, -1)).toEqual(L);
    expect(reorder(L, 0, 99)).toEqual(L);
  });
});

import { renameProperty } from "../src/settingsData";

describe("renameProperty", () => {
  const L = ["title", "aliases", "parent"];
  it("renames in place, keeping position, and trims", () => {
    expect(renameProperty(L, 1, "  names  ")).toEqual(["title", "names", "parent"]);
  });
  it("returns null for a blank name", () => {
    expect(renameProperty(L, 0, "   ")).toBeNull();
  });
  it("returns null when the name is unchanged", () => {
    expect(renameProperty(L, 0, "title")).toBeNull();
    expect(renameProperty(L, 0, " title ")).toBeNull();
  });
  it("returns null when another property already has the name", () => {
    expect(renameProperty(L, 0, "aliases")).toBeNull();
  });
  it("returns null for an out-of-range index", () => {
    expect(renameProperty(L, 3, "x")).toBeNull();
    expect(renameProperty(L, -1, "x")).toBeNull();
  });
  it("does not mutate its input", () => {
    const copy = [...L];
    renameProperty(L, 0, "x");
    expect(L).toEqual(copy);
  });
});
