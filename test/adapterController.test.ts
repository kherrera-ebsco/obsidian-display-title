import { describe, expect, it, vi } from "vitest";
import { AdapterController } from "../src/adapterController";
import { DEFAULT_SETTINGS } from "../src/settingsData";

function fake(enableThrows = false) {
  return {
    enable: vi.fn(() => {
      if (enableThrows) throw new Error("nope");
    }),
    disable: vi.fn(),
    refresh: vi.fn(),
  };
}
const on = { ...DEFAULT_SETTINGS.locations };
const off = (k: keyof typeof on) => ({ ...on, [k]: false });

describe("AdapterController", () => {
  it("enables wanted adapters once and refreshes them on every apply", () => {
    const tabs = fake();
    const c = new AdapterController({ tabs });
    c.apply(on);
    c.apply(on);
    expect(tabs.enable).toHaveBeenCalledTimes(1);
    expect(tabs.refresh).toHaveBeenCalledTimes(2);
  });
  it("disables an adapter when its toggle is turned off, and does not refresh it", () => {
    const tabs = fake();
    const c = new AdapterController({ tabs });
    c.apply(on);
    tabs.refresh.mockClear();
    c.apply(off("tabs"));
    expect(tabs.disable).toHaveBeenCalledTimes(1);
    expect(tabs.refresh).not.toHaveBeenCalled();
  });
  it("re-enables after being toggled off and on", () => {
    const tabs = fake();
    const c = new AdapterController({ tabs });
    c.apply(on);
    c.apply(off("tabs"));
    c.apply(on);
    expect(tabs.enable).toHaveBeenCalledTimes(2);
  });
  it("isolates a failing adapter: warns once, cleans up, and does not retry on later applies", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const bad = fake(true);
    const good = fake();
    const c = new AdapterController({ tabs: bad, explorer: good });
    c.apply(on);
    c.apply(on);
    c.apply(on);
    expect(bad.enable).toHaveBeenCalledTimes(1);
    expect(bad.disable).toHaveBeenCalledTimes(1);
    expect(good.enable).toHaveBeenCalledTimes(1);
    expect(good.refresh).toHaveBeenCalledTimes(3);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
  it("retries a failed adapter after its toggle is cycled", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const bad = fake(true);
    const c = new AdapterController({ tabs: bad });
    c.apply(on);
    c.apply(off("tabs"));
    c.apply(on);
    expect(bad.enable).toHaveBeenCalledTimes(2);
    vi.restoreAllMocks();
  });
  it("a throwing refresh or disable never escapes", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const tabs = fake();
    tabs.refresh.mockImplementation(() => {
      throw new Error("r");
    });
    tabs.disable.mockImplementation(() => {
      throw new Error("d");
    });
    const c = new AdapterController({ tabs });
    expect(() => c.apply(on)).not.toThrow();
    expect(() => c.apply(off("tabs"))).not.toThrow();
    vi.restoreAllMocks();
  });
  it("dispose disables enabled adapters, and later applies do nothing (late layout-ready)", () => {
    const tabs = fake();
    const c = new AdapterController({ tabs });
    c.apply(on);
    c.dispose();
    expect(tabs.disable).toHaveBeenCalledTimes(1);
    c.apply(on);
    expect(tabs.enable).toHaveBeenCalledTimes(1);
  });
  it("dispose before any apply never enables anything", () => {
    const tabs = fake();
    const c = new AdapterController({ tabs });
    c.dispose();
    c.apply(on);
    expect(tabs.enable).not.toHaveBeenCalled();
  });
});
