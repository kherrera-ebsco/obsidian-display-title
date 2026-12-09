import { around } from "monkey-around";
import type { EventRef, Plugin, SearchResult, TFile } from "obsidian";
import type { TitleService } from "../titleService";
import { safeTitle } from "./safeTitle";
import type { LocationAdapter } from "./types";

type Matches = Array<[number, number]>;

interface LinkItem {
  type: string;
  alias?: string;
  file?: TFile | null;
  path?: string;
  score: number;
  matches: Matches | null;
  downranked?: boolean;
  /** Set by this adapter: `matches` are offsets into the display title, not the filename. */
  titleMatched?: boolean;
}
interface LinkSuggestion {
  file: TFile | null;
  path: string;
  alias?: string;
}
interface SuggestManager {
  app: Plugin["app"];
  fileSuggestions: LinkSuggestion[] | null;
  getFileSuggestions(runnable: { isCancelled(): boolean }, query: string): Promise<LinkItem[]>;
  /** The `[[note|` popup: the note's aliases filtered by the text typed after the pipe. */
  getDisplaySuggestions?(runnable: unknown, path: string, subpath: string, display: string): LinkItem[];
  getSourcePath?(): string;
}
interface LinkEditorSuggest {
  suggestManager?: SuggestManager;
  /** Body popup only: where the link is being typed. (The property popup's `context` has no editor.) */
  context?: { editor?: { getLine(line: number): string }; end?: { line: number; ch: number } } | null;
  renderSuggestion(item: LinkItem, el: HTMLElement): void;
  selectSuggestion(item: LinkItem, evt: unknown): void;
}
/** The property-value popup: an AbstractInputSuggest that owns a `manager` of the same class as the body popup. */
interface InputSuggestLike {
  manager?: SuggestManager;
  showSuggestions(items: unknown[]): void;
}

/** Obsidian helpers that are not importable in tests; main.ts supplies the real ones. */
export interface LinkSuggestDeps {
  /** `prepareFuzzySearch` */
  fuzzySearch(query: string): (text: string) => SearchResult | null;
  /** `renderResults` */
  renderMatches(el: HTMLElement, text: string, result: SearchResult): void;
  /** `AbstractInputSuggest.prototype`: lets us reach popups created later (property values). */
  inputSuggestProto: object;
}

/**
 * The `[[` link popup.
 *
 * Verified against Obsidian 1.15.1 (app.js): `workspace.editorSuggest.suggests` holds the popups; the
 * link one has a `suggestManager` whose `getFileSuggestions(runnable, query)` keeps a note only if its
 * path fuzzy-matches the query, then `renderSuggestion` draws the basename (line 1) and the folder
 * (line 2). File items are `{type:"file", file, path, score, matches, downranked}` where `path` is the
 * link path without the `.md` extension.
 *
 * The manager class is shared with the property-value popup (an `AbstractInputSuggest` subclass created
 * per input, with `manager` = a new manager). So the search patch goes on the manager prototype, and
 * the render patch on the body popup instance plus, once one is first shown, the property popup
 * prototype (found through `AbstractInputSuggest.prototype.showSuggestions`, which it calls via super).
 *
 * Notes with a display title are matched on the title only; everything else (untitled notes,
 * attachments, aliases, unresolved links) keeps Obsidian's own matching. Link insertion is untouched.
 * Undocumented APIs; calls are guarded and the popup falls back to Obsidian's behaviour on any error.
 */
export class LinkSuggestAdapter implements LocationAdapter {
  private uninstallers: Array<() => void> = [];
  private patched: LinkEditorSuggest | null = null;
  private managerProto: object | null = null;
  private inputProtos = new Set<object>();
  private layoutRef: EventRef | null = null;
  private warned = false;

  constructor(private plugin: Plugin, private titles: TitleService, private deps: LinkSuggestDeps) {}

  enable(): void {
    this.patch();
    this.patchInputSuggests();
    this.layoutRef = this.plugin.app.workspace.on("layout-change", () => this.patch());
  }

  disable(): void {
    if (this.layoutRef) this.plugin.app.workspace.offref(this.layoutRef);
    this.layoutRef = null;
    this.uninstallers.forEach((u) => u());
    this.uninstallers = [];
    this.patched = null;
    this.managerProto = null;
    this.inputProtos.clear();
  }

  /** Nothing is cached: titles are read each time the popup builds or renders a list. */
  refresh(): void {}

  private findSuggest(): LinkEditorSuggest | null {
    const suggests = (this.plugin.app.workspace as unknown as { editorSuggest?: { suggests?: LinkEditorSuggest[] } })
      .editorSuggest?.suggests;
    if (!Array.isArray(suggests)) return null;
    return (
      suggests.find(
        (s) => typeof s?.renderSuggestion === "function" && typeof s.suggestManager?.getFileSuggestions === "function",
      ) ?? null
    );
  }

  private patch(): void {
    const suggest = this.findSuggest();
    if (!suggest || suggest === this.patched) return;
    const manager = suggest.suggestManager!;
    const managerProto = Object.getPrototypeOf(manager) as object | null;
    if (!managerProto || managerProto === Object.prototype) return;
    const adapter = this;
    this.uninstallers.push(
      around(managerProto as SuggestManager, {
        getFileSuggestions: (next: SuggestManager["getFileSuggestions"]) =>
          async function (this: SuggestManager, runnable, query) {
            const base = await next.call(this, runnable, query);
            try {
              return adapter.withTitleMatches(this, base, runnable, query);
            } catch (e) {
              adapter.warn(e);
              return base;
            }
          },
      }),
      this.patchPopup(suggest),
    );
    if (typeof (managerProto as SuggestManager).getDisplaySuggestions === "function") {
      this.uninstallers.push(
        around(managerProto as Required<SuggestManager>, {
          getDisplaySuggestions: (next: Required<SuggestManager>["getDisplaySuggestions"]) =>
            function (this: SuggestManager, runnable, path, subpath, display) {
              const base = next.call(this, runnable, path, subpath, display);
              try {
                return adapter.withTitleOption(this, base, path, subpath, display);
              } catch (e) {
                adapter.warn(e);
                return base;
              }
            },
        }),
      );
    }
    this.managerProto = managerProto;
    this.patched = suggest;
  }

  private patchPopup(target: LinkEditorSuggest): () => void {
    const adapter = this;
    return around(target, {
      selectSuggestion: (next: LinkEditorSuggest["selectSuggestion"]) =>
        function (this: LinkEditorSuggest, item, evt) {
          let chosen = item;
          try {
            chosen = adapter.withDisplayText(this, item, evt);
          } catch (e) {
            adapter.warn(e);
          }
          return next.call(this, chosen, evt);
        },
      renderSuggestion: (next: LinkEditorSuggest["renderSuggestion"]) =>
        function (this: LinkEditorSuggest, item, el) {
          next.call(this, item, el);
          try {
            adapter.decorate(item, el);
          } catch (e) {
            adapter.warn(e);
          }
        },
    });
  }

  /**
   * Property-value popups are created per input, so there is nothing to patch ahead of time. Their
   * base class's `showSuggestions` runs (dynamically) before any item is rendered; the first time a
   * popup owning our manager class passes through, patch its prototype's renderSuggestion once.
   */
  private patchInputSuggests(): void {
    const base = this.deps.inputSuggestProto as InputSuggestLike | undefined;
    if (!base || typeof base.showSuggestions !== "function") return;
    const adapter = this;
    this.uninstallers.push(
      around(base, {
        showSuggestions: (next: InputSuggestLike["showSuggestions"]) =>
          function (this: InputSuggestLike, items) {
            try {
              adapter.attachInputSuggest(this);
            } catch (e) {
              adapter.warn(e);
            }
            return next.call(this, items);
          },
      }),
    );
  }

  private attachInputSuggest(instance: InputSuggestLike): void {
    const manager = instance.manager;
    if (!manager || !this.managerProto || Object.getPrototypeOf(manager) !== this.managerProto) return;
    const proto = Object.getPrototypeOf(instance) as LinkEditorSuggest | null;
    if (!proto || this.inputProtos.has(proto) || typeof proto.renderSuggestion !== "function") return;
    this.inputProtos.add(proto);
    this.uninstallers.push(this.patchPopup(proto));
  }

  /** Replace filename matches of titled notes with matches on their display title. */
  private withTitleMatches(
    manager: SuggestManager,
    base: LinkItem[],
    runnable: { isCancelled(): boolean },
    query: string,
  ): LinkItem[] {
    if (!Array.isArray(base) || runnable?.isCancelled?.()) return base;
    const entries = manager.fileSuggestions;
    if (!entries) return base;

    const titled = new Map<TFile, { title: string; path: string }>();
    for (const e of entries) {
      if (!e.file || e.alias !== undefined) continue;
      const title = safeTitle(this.titles, e.file);
      if (title) titled.set(e.file, { title, path: e.path });
    }
    if (titled.size === 0) return base;

    let out = base;
    if (query) {
      const search = this.deps.fuzzySearch(query);
      const cache = manager.app.metadataCache as unknown as { isUserIgnored?: (path: string) => boolean };
      out = base.filter((i) => !(i.type === "file" && i.file && titled.has(i.file)));
      for (const [file, { title, path }] of titled) {
        const hit = search(title);
        if (!hit) continue;
        const downranked = cache.isUserIgnored?.(file.path) ?? false;
        out.push({
          type: "file",
          file,
          path,
          score: hit.score + (downranked ? -10 : 0),
          matches: hit.matches as Matches,
          downranked,
          titleMatched: true,
        });
      }
    }

    // A note's title is often its first alias (e.g. properties "title, aliases"). Obsidian lists every
    // alias as its own row, so that alias would repeat the note's own row with identical text.
    const shown = new Set<TFile>();
    for (const i of out) if (i.type === "file" && i.file) shown.add(i.file);
    return out.filter((i) => {
      if (i.type !== "alias" || !i.file || !shown.has(i.file)) return true;
      const title = titled.get(i.file)?.title;
      return !title || i.alias?.trim().toLowerCase() !== title.trim().toLowerCase();
    });
  }

  /**
   * In the `[[note|` popup Obsidian lists only the note's aliases (or, with none, one row echoing what
   * was typed). Offer the display title too, first, unless an alias already says the same thing.
   */
  private withTitleOption(
    manager: SuggestManager,
    base: LinkItem[],
    path: string,
    subpath: string,
    display: string,
  ): LinkItem[] {
    const sourcePath = manager.getSourcePath?.() ?? "";
    const file = manager.app.metadataCache.getFirstLinkpathDest(path, sourcePath);
    if (!file || file.extension !== "md") return base;
    const title = safeTitle(this.titles, file)?.trim();
    if (!title || !Array.isArray(base)) return base;
    const hit = display ? this.deps.fuzzySearch(display)(title) : null;
    if (display && !hit) return base;
    const known = base.some((i) => i.file && i.alias?.trim().toLowerCase() === title.toLowerCase());
    if (known) return base;
    const row: LinkItem = {
      type: "alias",
      alias: title,
      file,
      path: path + subpath,
      score: hit?.score ?? 0,
      matches: (hit?.matches as Matches | undefined) ?? [],
    };
    // With no aliases Obsidian's only row is a placeholder (no file) echoing the typed text; keep it
    // only when the title does not fit what was typed.
    return [row, ...base.filter((i) => i.file)];
  }

  /**
   * Obsidian builds `[[link]]` from the chosen item's type; an alias item yields `[[link|alias]]`.
   * So a titled note is chosen as an alias item whose alias is its title. Left as Obsidian had it:
   * `#`/`^` (they continue into a heading/block search, which a `|` would derail), a link that
   * already has display text after the cursor, and titles that would break link syntax.
   */
  private withDisplayText(popup: LinkEditorSuggest, item: LinkItem, evt: unknown): LinkItem {
    if (item?.type !== "file" || !item.file) return item;
    const key = (evt as { key?: string } | null)?.key;
    if (key === "#" || key === "^") return item;
    const title = safeTitle(this.titles, item.file)?.trim();
    if (!title || /[\[\]|\r\n]/.test(title)) return item;
    const ctx = popup.context;
    const after = ctx?.editor && ctx.end ? ctx.editor.getLine(ctx.end.line).slice(ctx.end.ch) : "";
    if (/^\s*\|/.test(after)) return item;
    return { ...item, type: "alias", alias: title, path: item.path ?? item.file.path };
  }

  /** Line 1: the display title. Line 2: folder and filename without the extension. */
  private decorate(item: LinkItem, el: HTMLElement): void {
    if (item?.type !== "file" || !item.file) return;
    const title = safeTitle(this.titles, item.file);
    if (!title) return;
    const titleEl = el.querySelector<HTMLElement>(".suggestion-title");
    const noteEl = el.querySelector<HTMLElement>(".suggestion-note");
    if (!titleEl) return;
    titleEl.textContent = "";
    if (item.titleMatched && item.matches) {
      this.deps.renderMatches(titleEl, title, { score: item.score, matches: item.matches });
    } else {
      titleEl.textContent = title;
    }
    if (noteEl && item.path) noteEl.textContent = item.path;
  }

  private warn(e: unknown): void {
    if (this.warned) return;
    this.warned = true;
    console.warn("[display-title] link suggestion rendering failed; showing filenames", e);
  }
}
