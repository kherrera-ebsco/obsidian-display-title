import { describe, expect, it, vi } from "vitest";
import { GraphAdapter } from "../src/adapters/graph";

/** Fresh classes per test so prototype patches never leak. */
function setup(opts: { throws?: boolean } = {}) {
  class Node {
    text: { text: string } | null;
    constructor(public id: string, public type: string) {
      this.text = { text: this.getDisplayText() };
    }
    getDisplayText() {
      return this.id.replace(/^.*\//, "").replace(/\.md$/, "");
    }
  }
  class Renderer {
    nodes: Node[] = [];
    nodeLookup: Record<string, Node> = {};
    changedCalls = 0;
    changed() {
      this.changedCalls++;
    }
    setData(nodes: Array<[string, string]>) {
      for (const [id, type] of nodes) {
        if (this.nodeLookup[id]) continue;
        const n = new Node(id, type);
        this.nodes.push(n);
        this.nodeLookup[id] = n;
      }
    }
  }
  const renderer = new Renderer();
  renderer.setData([["Notes/1.md", ""], ["Notes/2.md", ""], ["img.png", ""], ["#tag", "tag"]]);
  const files: Record<string, { path: string; extension: string }> = {
    "Notes/1.md": { path: "Notes/1.md", extension: "md" },
    "Notes/2.md": { path: "Notes/2.md", extension: "md" },
    "Notes/3.md": { path: "Notes/3.md", extension: "md" },
    "img.png": { path: "img.png", extension: "png" },
  };
  const workspace = {
    getLeavesOfType: (t: string) => (t === "graph" ? [{ view: { renderer } }] : []),
    on: vi.fn(() => ({})),
    offref: vi.fn(),
  };
  const vault = { getFileByPath: (p: string) => files[p] ?? null };
  let changeCb: (f: unknown) => void = () => {};
  const titles = {
    getTitle: (f: { path: string; extension: string }) => {
      if (opts.throws) throw new Error("boom");
      return f.extension === "md" && f.path !== "Notes/2.md" ? `T:${f.path}` : null;
    },
    onChange: (cb: (f: unknown) => void) => ((changeCb = cb), () => {}),
  };
  const adapter = new GraphAdapter({ app: { workspace, vault } } as never, titles as never);
  return { adapter, renderer, emitChange: (f: unknown) => changeCb(f), files };
}

describe("GraphAdapter", () => {
  it("re-labels existing note nodes with their title and redraws", () => {
    const { adapter, renderer } = setup();
    adapter.enable();
    expect(renderer.nodeLookup["Notes/1.md"].text!.text).toBe("T:Notes/1.md");
    expect(renderer.changedCalls).toBeGreaterThan(0);
  });
  it("leaves notes without a title, non-notes and tags on their original label", () => {
    const { adapter, renderer } = setup();
    adapter.enable();
    expect(renderer.nodeLookup["Notes/2.md"].text!.text).toBe("2");
    expect(renderer.nodeLookup["img.png"].text!.text).toBe("img.png");
    expect(renderer.nodeLookup["#tag"].text!.text).toBe("#tag");
  });
  it("labels nodes added later by setData", () => {
    const { adapter, renderer } = setup();
    adapter.enable();
    renderer.setData([["Notes/3.md", ""]]);
    expect(renderer.nodeLookup["Notes/3.md"].text!.text).toBe("T:Notes/3.md");
  });
  it("restores original labels on disable", () => {
    const { adapter, renderer } = setup();
    adapter.enable();
    renderer.changedCalls = 0;
    adapter.disable();
    expect(renderer.nodeLookup["Notes/1.md"].text!.text).toBe("1");
    expect(renderer.nodeLookup["Notes/1.md"].getDisplayText()).toBe("1");
    expect(renderer.changedCalls).toBeGreaterThan(0);
  });
  it("skips nodes whose text is not created yet", () => {
    const { adapter, renderer } = setup();
    renderer.nodeLookup["Notes/1.md"].text = null;
    expect(() => adapter.enable()).not.toThrow();
  });
  it("updates only the changed note's node", () => {
    const { adapter, renderer, emitChange, files } = setup();
    adapter.enable();
    renderer.nodeLookup["Notes/1.md"].text!.text = "stale";
    renderer.nodeLookup["Notes/2.md"].text!.text = "untouched";
    emitChange(files["Notes/1.md"]);
    expect(renderer.nodeLookup["Notes/1.md"].text!.text).toBe("T:Notes/1.md");
    expect(renderer.nodeLookup["Notes/2.md"].text!.text).toBe("untouched");
  });
  it("falls back to the original label when the title lookup throws", () => {
    const { adapter, renderer } = setup({ throws: true });
    adapter.enable();
    expect(renderer.nodeLookup["Notes/1.md"].text!.text).toBe("1");
  });
});
