import { describe, expect, it, vi } from "vitest";
import { ExplorerAdapter } from "../src/adapters/explorer";

/** A fresh class per test, so prototype patches never leak between tests. */
function makeFileItemClass() {
  return class FakeFileItem {
    updates = 0;
    view: { fileBeingRenamed: unknown } = { fileBeingRenamed: null };
    constructor(public file: { path: string; extension: string; basename: string }) {}
    startRename() {
      (this as unknown as { renameStartedWith: string }).renameStartedWith = this.getTitle();
    }
    getTitle() {
      return this.file.basename;
    }
    updateTitle() {
      this.updates++;
    }
  };
}

function setup() {
  const FakeFileItem = makeFileItemClass();
  const note = new FakeFileItem({ path: "1.md", extension: "md", basename: "1" });
  const image = new FakeFileItem({ path: "2.png", extension: "png", basename: "2" });
  const view = { fileItems: { "1.md": note, "2.png": image } };
  const layoutHandlers: Array<() => void> = [];
  const plugin = {
    app: {
      workspace: {
        getLeavesOfType: (t: string) => (t === "file-explorer" ? [{ view }] : []),
        on: (_n: string, cb: () => void) => (layoutHandlers.push(cb), cb),
        offref: vi.fn(),
      },
    },
  };
  let changeCb: (f: unknown) => void = () => {};
  const titles = {
    getTitle: (f: { path: string }) => (f.path === "1.md" ? "Alpha" : null),
    onChange: (cb: (f: unknown) => void) => ((changeCb = cb), () => {}),
  };
  return { note, image, plugin, titles, layoutHandlers, view, emitChange: (f: unknown) => changeCb(f) };
}

describe("ExplorerAdapter", () => {
  it("shows the title for notes and leaves other files on their filename", () => {
    const { note, image, plugin, titles } = setup();
    const a = new ExplorerAdapter(plugin as never, titles as never);
    a.enable();
    expect(note.getTitle()).toBe("Alpha");
    expect(image.getTitle()).toBe("2");
  });
  it("re-renders note rows on refresh", () => {
    const { note, image, plugin, titles } = setup();
    const a = new ExplorerAdapter(plugin as never, titles as never);
    a.enable();
    note.updates = 0;
    a.refresh();
    expect(note.updates).toBe(1);
    expect(image.updates).toBe(0);
  });
  it("restores the filename and re-renders on disable", () => {
    const { note, plugin, titles } = setup();
    const a = new ExplorerAdapter(plugin as never, titles as never);
    a.enable();
    note.updates = 0;
    a.disable();
    expect(note.getTitle()).toBe("1");
    expect(note.updates).toBe(1);
  });
  it("patches when the explorer opens after enable (layout-change)", () => {
    const s = setup();
    const empty = s.plugin.app.workspace.getLeavesOfType;
    s.plugin.app.workspace.getLeavesOfType = () => [];
    const a = new ExplorerAdapter(s.plugin as never, s.titles as never);
    a.enable();
    expect(s.note.getTitle()).toBe("1");
    s.plugin.app.workspace.getLeavesOfType = empty;
    s.layoutHandlers.forEach((h) => h());
    expect(s.note.getTitle()).toBe("Alpha");
  });
  it("shows the filename, not the title, while that note is being renamed", () => {
    const { note, plugin, titles } = setup();
    new ExplorerAdapter(plugin as never, titles as never).enable();
    note.view.fileBeingRenamed = note.file;
    expect(note.getTitle()).toBe("1");
  });
  it("renders the filename before the rename input opens", () => {
    const { note, plugin, titles } = setup();
    new ExplorerAdapter(plugin as never, titles as never).enable();
    note.view.fileBeingRenamed = note.file;
    note.updates = 0;
    note.startRename();
    expect(note.updates).toBe(1);
    expect((note as unknown as { renameStartedWith: string }).renameStartedWith).toBe("1");
  });
  it("refresh skips the row being renamed", () => {
    const { note, plugin, titles } = setup();
    const a = new ExplorerAdapter(plugin as never, titles as never);
    a.enable();
    note.view.fileBeingRenamed = note.file;
    note.updates = 0;
    a.refresh();
    expect(note.updates).toBe(0);
  });
  it("re-renders only the changed note's row", () => {
    const { note, plugin, titles, view, emitChange } = setup();
    const other = new (Object.getPrototypeOf(note).constructor)({ path: "3.md", extension: "md", basename: "3" });
    (view.fileItems as Record<string, unknown>)["3.md"] = other;
    new ExplorerAdapter(plugin as never, titles as never).enable();
    note.updates = 0;
    other.updates = 0;
    emitChange(note.file);
    expect(note.updates).toBe(1);
    expect(other.updates).toBe(0);
  });
  it("falls back to the filename when the title lookup throws", () => {
    const { note, plugin, titles } = setup();
    titles.getTitle = () => {
      throw new Error("boom");
    };
    new ExplorerAdapter(plugin as never, titles as never).enable();
    expect(note.getTitle()).toBe("1");
  });
});
