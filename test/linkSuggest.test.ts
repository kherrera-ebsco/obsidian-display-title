import { describe, expect, it, vi } from "vitest";
import { LinkSuggestAdapter } from "../src/adapters/linkSuggest";

type File = { path: string; extension: string };
const f = (path: string): File => ({ path, extension: path.split(".").pop()! });

/** Fresh classes per test; mimics the shapes read from Obsidian 1.15.1. */
function setup(opts: { titles?: Record<string, string>; ignored?: string[] } = {}) {
  const files = { a: f("Notes/zzz.md"), b: f("Notes/plain.md"), c: f("img.png") };
  const entries = [
    { file: files.a, path: "Notes/zzz" },
    { file: files.a, path: "Notes/zzz", alias: "Zed" },
    { file: files.b, path: "Notes/plain" },
    { file: files.c, path: "img.png" },
    { file: null, path: "Ghost" },
  ];
  const selected: unknown[] = [];
  // Stand-in for Obsidian's filename matcher: substring on the path.
  class Manager {
    app = {
      metadataCache: {
        isUserIgnored: (p: string) => (opts.ignored ?? []).includes(p),
        getFirstLinkpathDest: (p: string) => Object.values(files).find((x) => x.path === p + ".md" || x.path === p) ?? null,
      },
    };
    getSourcePath() {
      return "";
    }
    // Obsidian: aliases of the note filtered by the text, else a placeholder echoing the text.
    getDisplaySuggestions(_r: unknown, path: string, subpath: string, display: string) {
      const aliases = path === "Notes/zzz" ? ["Zed"] : [];
      const file = (this as any).app.metadataCache.getFirstLinkpathDest(path);
      const out = aliases.filter((a) => a.toLowerCase().includes(display.toLowerCase())).map((alias) => ({ type: "alias", alias, file, path: path + subpath, score: 0, matches: [[0, 0]] }));
      return out.length ? out : [{ type: "alias", file: null, path: path + subpath, alias: display, score: 0, matches: [[0, display.length]] }];
    }
    fileSuggestions: typeof entries | null = entries;
    async getFileSuggestions(_r: unknown, q: string) {
      const out: unknown[] = [];
      for (const e of entries) {
        const hit = e.path.toLowerCase().indexOf(q.toLowerCase());
        if (hit < 0) continue;
        out.push({ type: e.alias ? "alias" : e.file ? "file" : "linktext", file: e.file, path: e.path, alias: e.alias, score: -1, matches: [[hit, hit + q.length]] });
      }
      return out as never[];
    }
  }
  class Suggest {
    suggestManager = new Manager();
    selectSuggestion(item: unknown, _evt?: unknown) {
      selected.push(item);
    }
    renderSuggestion(item: { path?: string }, el: HTMLElement) {
      el.innerHTML = `<div class="suggestion-content"><div class="suggestion-title">${item.path?.split("/").pop()}</div><div class="suggestion-note">${item.path?.replace(/[^/]*$/, "")}</div></div>`;
    }
  }
  const suggest = new Suggest();
  (suggest as any).context = { editor: { getLine: () => "]]" }, end: { line: 0, ch: 0 } };
  // Stand-ins for the property-value popup (W4) and its base class (AbstractInputSuggest).
  class InputBase {
    showSuggestions(items: unknown[]) {
      this.shown = items;
    }
    shown: unknown[] = [];
  }
  class PropertyPopup extends InputBase {
    manager = new Manager();
    selectSuggestion(item: unknown) {
      selected.push(item);
    }
    renderSuggestion(item: { path?: string }, el: HTMLElement) {
      el.innerHTML = `<div class="suggestion-content"><div class="suggestion-title">${item.path?.split("/").pop()}</div><div class="suggestion-note">${item.path?.replace(/[^/]*$/, "")}</div></div>`;
    }
  }
  const layout: Array<() => void> = [];
  const workspace = {
    editorSuggest: { suggests: [{ renderSuggestion: undefined }, suggest] },
    on: (_n: string, cb: () => void) => (layout.push(cb), cb),
    offref: vi.fn(),
  };
  const titleMap = opts.titles ?? { "Notes/zzz.md": "Alpha Title" };
  const titles = { getTitle: (file: File) => (file.extension === "md" ? titleMap[file.path] ?? null : null) };
  const deps = {
    fuzzySearch: (q: string) => (text: string) => {
      const i = text.toLowerCase().indexOf(q.toLowerCase());
      return i < 0 ? null : { score: -0.5, matches: [[i, i + q.length]] as [number, number][] };
    },
    inputSuggestProto: InputBase.prototype,
    renderMatches: (el: HTMLElement, text: string, r: { matches: [number, number][] }) => {
      const [[s, e]] = r.matches;
      el.innerHTML = `${text.slice(0, s)}<b>${text.slice(s, e)}</b>${text.slice(e)}`;
    },
  };
  const adapter = new LinkSuggestAdapter({ app: { workspace } } as never, titles as never, deps);
  return { adapter, suggest, files, workspace, layout, PropertyPopup, InputBase, selected };
}

const query = (s: ReturnType<typeof setup>, q: string) => s.suggest.suggestManager.getFileSuggestions({ isCancelled: () => false }, q) as Promise<any[]>;

describe("LinkSuggestAdapter", () => {
  it("finds a titled note by its title even though the filename does not match", async () => {
    const s = setup();
    s.adapter.enable();
    const res = await query(s, "alpha");
    const hit = res.find((i) => i.file === s.files.a);
    expect(hit).toMatchObject({ type: "file", path: "Notes/zzz", titleMatched: true, matches: [[0, 5]] });
  });

  it("no longer matches a titled note by its filename", async () => {
    const s = setup();
    s.adapter.enable();
    const res = await query(s, "zzz");
    expect(res.filter((i) => i.type === "file" && i.file === s.files.a)).toHaveLength(0);
  });

  it("keeps filename matching for untitled notes, aliases and unresolved links", async () => {
    const s = setup();
    s.adapter.enable();
    expect((await query(s, "plain")).map((i) => i.path)).toEqual(["Notes/plain"]);
    expect((await query(s, "ghost")).map((i) => i.type)).toEqual(["linktext"]);
    expect((await query(s, "zzz")).map((i) => i.type)).toEqual(["alias"]); // alias entry shares the path
  });

  it("downranks user-ignored titled notes", async () => {
    const s = setup({ ignored: ["Notes/zzz.md"] });
    s.adapter.enable();
    const hit = (await query(s, "alpha")).find((i) => i.file === s.files.a);
    expect(hit).toMatchObject({ score: -10.5, downranked: true });
  });

  it("renders the title with highlights on line 1 and folder + filename on line 2", async () => {
    const s = setup();
    s.adapter.enable();
    const item = (await query(s, "alpha")).find((i) => i.file === s.files.a);
    const el = document.createElement("div");
    s.suggest.renderSuggestion(item, el);
    expect(el.querySelector(".suggestion-title")!.innerHTML).toBe("<b>Alpha</b> Title");
    expect(el.querySelector(".suggestion-note")!.textContent).toBe("Notes/zzz");
  });

  it("shows the title (no highlight) for unfiltered results, and leaves untitled notes alone", () => {
    const s = setup();
    s.adapter.enable();
    const el = document.createElement("div");
    s.suggest.renderSuggestion({ type: "file", file: s.files.a, path: "Notes/zzz", score: 0, matches: null } as never, el);
    expect(el.querySelector(".suggestion-title")!.textContent).toBe("Alpha Title");
    const el2 = document.createElement("div");
    s.suggest.renderSuggestion({ type: "file", file: s.files.b, path: "Notes/plain", score: 0, matches: null } as never, el2);
    expect(el2.querySelector(".suggestion-title")!.textContent).toBe("plain");
    expect(el2.querySelector(".suggestion-note")!.textContent).toBe("Notes/");
  });

  it("also covers the property-value popup, including popups created before and after enabling", async () => {
    const s = setup();
    const before = new s.PropertyPopup();
    s.adapter.enable();
    const after = new s.PropertyPopup();
    for (const popup of [before, after]) {
      popup.showSuggestions([]); // the base showSuggestions runs before items render
      const res = (await popup.manager.getFileSuggestions({ isCancelled: () => false }, "alpha")) as any[];
      const hit = res.find((i) => i.file === s.files.a);
      expect(hit).toMatchObject({ titleMatched: true });
      const el = document.createElement("div");
      popup.renderSuggestion(hit, el);
      expect(el.querySelector(".suggestion-title")!.innerHTML).toBe("<b>Alpha</b> Title");
      expect(el.querySelector(".suggestion-note")!.textContent).toBe("Notes/zzz");
    }
  });

  it("restores the property-value popup on disable", async () => {
    const s = setup();
    s.adapter.enable();
    const popup = new s.PropertyPopup();
    popup.showSuggestions([]);
    s.adapter.disable();
    const el = document.createElement("div");
    popup.renderSuggestion({ type: "file", file: s.files.a, path: "Notes/zzz", score: 0, matches: null } as never, el);
    expect(el.querySelector(".suggestion-title")!.textContent).toBe("zzz");
    const res = (await popup.manager.getFileSuggestions({ isCancelled: () => false }, "zzz")) as any[];
    expect(res.some((i) => i.type === "file" && i.file === s.files.a)).toBe(true);
  });

  describe("choosing a note", () => {
    const fileItem = (s: ReturnType<typeof setup>, file = s.files.a) =>
      ({ type: "file", file, path: file.path.replace(/\.md$/, ""), score: 0, matches: null }) as never;

    it("inserts the display title as the link text via an alias item", () => {
      const s = setup();
      s.adapter.enable();
      s.suggest.selectSuggestion(fileItem(s), { key: "Enter" });
      expect(s.selected).toEqual([expect.objectContaining({ type: "alias", alias: "Alpha Title", file: s.files.a, path: "Notes/zzz" })]);
    });

    it("works in the property-value popup too", () => {
      const s = setup();
      s.adapter.enable();
      const popup = new s.PropertyPopup();
      popup.showSuggestions([]);
      popup.selectSuggestion(fileItem(s));
      expect(s.selected[0]).toMatchObject({ type: "alias", alias: "Alpha Title" });
    });

    it("leaves untitled notes, attachments and non-file items alone", () => {
      const s = setup();
      s.adapter.enable();
      const plain = fileItem(s, s.files.b);
      const image = fileItem(s, s.files.c);
      const heading = { type: "heading", file: s.files.a } as never;
      for (const i of [plain, image, heading]) s.suggest.selectSuggestion(i, { key: "Enter" });
      expect(s.selected).toEqual([plain, image, heading]);
    });

    it("leaves # and ^ alone so heading/block search still works", () => {
      const s = setup();
      s.adapter.enable();
      const item = fileItem(s);
      s.suggest.selectSuggestion(item, { key: "#" });
      s.suggest.selectSuggestion(item, { key: "^" });
      expect(s.selected).toEqual([item, item]);
    });

    it("keeps display text already present after the cursor", () => {
      const s = setup();
      s.adapter.enable();
      (s.suggest as any).context = { editor: { getLine: () => "|mine]]" }, end: { line: 0, ch: 0 } };
      const item = fileItem(s);
      s.suggest.selectSuggestion(item, { key: "Enter" });
      expect(s.selected).toEqual([item]);
    });

    it.each(["A | B", "Has [brackets]", "Two\nlines"])("skips titles that would break link syntax (%j)", (title) => {
      const s = setup({ titles: { "Notes/zzz.md": title } });
      s.adapter.enable();
      const item = fileItem(s);
      s.suggest.selectSuggestion(item, { key: "Enter" });
      expect(s.selected).toEqual([item]);
    });

    it("restores Obsidian's behaviour on disable", () => {
      const s = setup();
      s.adapter.enable();
      s.adapter.disable();
      const item = fileItem(s);
      s.suggest.selectSuggestion(item, { key: "Enter" });
      expect(s.selected).toEqual([item]);
    });
  });

  describe("duplicate rows", () => {
    // Properties "title, aliases": a note with no title shows its first alias, which Obsidian also lists as a row.
    it("drops an alias row that repeats the note's display title, keeping other aliases", async () => {
      const s = setup({ titles: { "Notes/zzz.md": "Zed" } });
      s.adapter.enable();
      const res = await query(s, "zed");
      expect(res.map((i) => [i.type, i.file === s.files.a])).toEqual([["file", true]]);
    });

    it("does the same for the unfiltered (empty query) list", async () => {
      const s = setup({ titles: { "Notes/zzz.md": "zed" } });
      s.adapter.enable();
      const res = await query(s, "");
      expect(res.filter((i) => i.file === s.files.a).map((i) => i.type)).toEqual(["file"]);
    });

    it("keeps an alias row that differs from the title", async () => {
      const s = setup();
      s.adapter.enable();
      const res = await query(s, "zzz"); // the fake matches alias rows by path
      expect(res.map((i) => [i.type, i.alias])).toEqual([["alias", "Zed"]]);
    });

    it("never lists the same note twice as a file row", async () => {
      const s = setup();
      s.adapter.enable();
      const res = await query(s, "a");
      const fileRows = res.filter((i) => i.type === "file").map((i) => i.file);
      expect(new Set(fileRows).size).toBe(fileRows.length);
    });
  });

  describe("display text popup ([[note|)", () => {
    const display = (s: ReturnType<typeof setup>, path: string, q: string) =>
      (s.suggest.suggestManager as any).getDisplaySuggestions({}, path, "", q) as any[];

    it("offers the title first, ahead of the aliases", () => {
      const s = setup();
      s.adapter.enable();
      expect(display(s, "Notes/zzz", "").map((i) => i.alias)).toEqual(["Alpha Title", "Zed"]);
    });

    it("offers the title for a note with no aliases, replacing the placeholder row", () => {
      const s = setup({ titles: { "Notes/plain.md": "Plain Title" } });
      s.adapter.enable();
      const rows = display(s, "Notes/plain", "");
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ type: "alias", alias: "Plain Title", file: s.files.b, path: "Notes/plain" });
    });

    it("filters the title by what was typed", () => {
      const s = setup();
      s.adapter.enable();
      expect(display(s, "Notes/zzz", "alp").map((i) => i.alias)).toEqual(["Alpha Title"]);
      expect(display(s, "Notes/zzz", "ze").map((i) => i.alias)).toEqual(["Zed"]);
      expect(display(s, "Notes/zzz", "qq").map((i) => i.alias)).toEqual(["qq"]);
    });

    it("does not repeat an alias equal to the title, and leaves untitled notes alone", () => {
      const s = setup({ titles: { "Notes/zzz.md": "zed" } });
      s.adapter.enable();
      expect(display(s, "Notes/zzz", "").map((i) => i.alias)).toEqual(["Zed"]);
      expect(display(s, "Notes/plain", "")[0].file).toBeNull();
    });

    it("restores Obsidian's behaviour on disable", () => {
      const s = setup();
      s.adapter.enable();
      s.adapter.disable();
      expect(display(s, "Notes/zzz", "").map((i) => i.alias)).toEqual(["Zed"]);
    });
  });

  it("passes the empty query through to Obsidian", async () => {
    const s = setup();
    s.adapter.enable();
    const res = await query(s, "");
    expect(res.some((i) => i.titleMatched)).toBe(false);
  });

  it("restores Obsidian's behaviour on disable", async () => {
    const s = setup();
    s.adapter.enable();
    s.adapter.disable();
    expect((await query(s, "zzz")).some((i) => i.type === "file" && i.file === s.files.a)).toBe(true);
    const el = document.createElement("div");
    s.suggest.renderSuggestion({ type: "file", file: s.files.a, path: "Notes/zzz", score: 0, matches: null } as never, el);
    expect(el.querySelector(".suggestion-title")!.textContent).toBe("zzz");
  });

  it("does not patch twice and attaches later via layout-change", () => {
    const s = setup();
    const real = s.workspace.editorSuggest.suggests;
    s.workspace.editorSuggest.suggests = [];
    s.adapter.enable();
    s.workspace.editorSuggest.suggests = real;
    s.layout.forEach((h) => h());
    s.layout.forEach((h) => h());
    s.adapter.disable();
    const el = document.createElement("div");
    s.suggest.renderSuggestion({ type: "file", file: s.files.a, path: "Notes/zzz", score: 0, matches: null } as never, el);
    expect(el.querySelector(".suggestion-title")!.textContent).toBe("zzz");
  });

  it("falls back to Obsidian's results if the title lookup throws", async () => {
    const s = setup();
    s.adapter.enable();
    (s.suggest.suggestManager as { fileSuggestions: unknown }).fileSuggestions = { notIterable: true };
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const res = await query(s, "plain");
    expect(res.map((i) => i.path)).toEqual(["Notes/plain"]);
    warn.mockRestore();
  });

  it("does nothing when Obsidian has no link popup", () => {
    const s = setup();
    s.workspace.editorSuggest.suggests = [];
    expect(() => s.adapter.enable()).not.toThrow();
    s.adapter.disable();
  });
});
