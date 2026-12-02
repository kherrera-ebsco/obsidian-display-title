import { describe, expect, it, vi } from "vitest";
import { TabsAdapter } from "../src/adapters/tabs";

/** Fresh classes per test so prototype patches never leak. */
function setupTabs(opts: { throws?: boolean } = {}) {
  class FakeView {
    constructor(public file: { path: string; basename: string; extension: string } | null) {}
    getViewType() { return "markdown"; }
    getDisplayText() { return this.file ? this.file.basename : "No file"; }
  }
  class FakeLeaf {
    headerUpdates = 0;
    constructor(public view: FakeView) {}
    getDisplayText() { return this.view.getDisplayText() || ""; }
    updateHeader() { this.headerUpdates++; }
  }
  const file = { path: "1.md", basename: "1", extension: "md" };
  const leaf = new FakeLeaf(new FakeView(file));
  const workspace = {
    iterateAllLeaves: (cb: (l: unknown) => void) => cb(leaf),
    on: vi.fn(() => ({})),
    offref: vi.fn(),
    updateTitle: vi.fn(),
  };
  const titles = {
    getTitle: () => { if (opts.throws) throw new Error("boom"); return "Alpha"; },
    onChange: () => () => {},
  };
  const adapter = new TabsAdapter({ app: { workspace } } as never, titles as never);
  return { adapter, leaf, workspace };
}

describe("TabsAdapter", () => {
  it("shows the title on the leaf but never in the view's own text (rename inputs)", () => {
    const { adapter, leaf } = setupTabs();
    adapter.enable();
    expect(leaf.getDisplayText()).toBe("Alpha");
    expect(leaf.view.getDisplayText()).toBe("1");
  });
  it("restores the filename and refreshes on disable", () => {
    const { adapter, leaf, workspace } = setupTabs();
    adapter.enable();
    leaf.headerUpdates = 0;
    workspace.updateTitle.mockClear();
    adapter.disable();
    expect(leaf.getDisplayText()).toBe("1");
    expect(leaf.headerUpdates).toBe(1);
    expect(workspace.updateTitle).toHaveBeenCalledTimes(1);
  });
  it("refresh updates the tab header and the window title", () => {
    const { adapter, leaf, workspace } = setupTabs();
    adapter.enable();
    leaf.headerUpdates = 0;
    workspace.updateTitle.mockClear();
    adapter.refresh();
    expect(leaf.headerUpdates).toBe(1);
    expect(workspace.updateTitle).toHaveBeenCalledTimes(1);
  });
  it("falls back to the original text when the title lookup throws", () => {
    const { adapter, leaf } = setupTabs({ throws: true });
    adapter.enable();
    expect(leaf.getDisplayText()).toBe("1");
  });
});
