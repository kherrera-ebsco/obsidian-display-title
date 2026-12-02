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
