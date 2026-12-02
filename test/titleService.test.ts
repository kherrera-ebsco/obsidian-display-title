import { describe, expect, it, vi } from "vitest";
import type { App } from "obsidian";
import { TitleService } from "../src/titleService";

function stubApp(cache: Record<string, Record<string, unknown> | null>) {
  const handlers: Record<string, Array<(...a: unknown[]) => void>> = {};
  const metadataCache = {
    getFileCache: (f: { path: string }) =>
      cache[f.path] === undefined ? null : cache[f.path] ? { frontmatter: cache[f.path] } : {},
    on: (name: string, cb: (...a: unknown[]) => void) => {
      (handlers[name] ??= []).push(cb);
      return { name, cb };
    },
    offref: (ref: { name: string; cb: (...a: unknown[]) => void }) => {
      handlers[ref.name] = handlers[ref.name].filter((h) => h !== ref.cb);
    },
  };
  const emit = (name: string, ...a: unknown[]) => (handlers[name] ?? []).forEach((h) => h(...a));
  return { app: { metadataCache } as unknown as App, emit };
}
const md = (path: string) => ({ path, extension: "md" }) as never;

describe("TitleService", () => {
  it("resolves the title of a markdown file", () => {
    const { app } = stubApp({ "a.md": { title: "Alpha" } });
    expect(new TitleService(app, () => ["title"]).getTitle(md("a.md"))).toBe("Alpha");
  });
  it("uses the current property list on every call", () => {
    const { app } = stubApp({ "a.md": { aliases: ["Al"] } });
    let props = ["title"];
    const s = new TitleService(app, () => props);
    expect(s.getTitle(md("a.md"))).toBeNull();
    props = ["title", "aliases"];
    expect(s.getTitle(md("a.md"))).toBe("Al");
  });
  it("returns null for non-markdown files", () => {
    const { app } = stubApp({ "a.png": { title: "x" } });
    expect(new TitleService(app, () => ["title"]).getTitle({ path: "a.png", extension: "png" } as never)).toBeNull();
  });
  it("returns null when there is no cache or no frontmatter", () => {
    const { app } = stubApp({ "b.md": null });
    const s = new TitleService(app, () => ["title"]);
    expect(s.getTitle(md("missing.md"))).toBeNull();
    expect(s.getTitle(md("b.md"))).toBeNull();
  });
  it("notifies on changed until unsubscribed", () => {
    const { app, emit } = stubApp({});
    const s = new TitleService(app, () => ["title"]);
    const cb = vi.fn();
    const off = s.onChange(cb);
    const f = md("a.md");
    emit("changed", f);
    expect(cb.mock.calls).toEqual([[f]]);
    off();
    emit("changed", f);
    expect(cb).toHaveBeenCalledTimes(1);
  });
  it("coalesces a burst of resolved events into one notification", () => {
    vi.useFakeTimers();
    const { app, emit } = stubApp({});
    const cb = vi.fn();
    new TitleService(app, () => ["title"]).onChange(cb);
    emit("resolved");
    emit("resolved");
    emit("resolved");
    expect(cb).not.toHaveBeenCalled();
    vi.advanceTimersByTime(250);
    expect(cb.mock.calls).toEqual([[null]]);
    vi.useRealTimers();
  });
});
