import { around } from "monkey-around";
import type { EventRef, Plugin, TFile, WorkspaceLeaf } from "obsidian";
import type { TitleService } from "../titleService";
import type { LocationAdapter } from "./types";

/** Display title for a view, or the view's original text when none resolves. */
export function titleOrOriginal(
  titles: Pick<TitleService, "getTitle">,
  file: TFile | null | undefined,
  original: () => string,
): string {
  return (file ? titles.getTitle(file) : null) ?? original();
}

/**
 * Tabs, tab lists and the window title.
 *
 * Verified against Obsidian 1.15.1 (app.js): the markdown view's `getDisplayText()` returns
 * `this.file.basename`; `leaf.updateHeader()` re-renders the tab title from it; and the
 * container's `updateTitle()` builds `document.title` from the most recent leaf's
 * `getDisplayText()`. So one patch on `getDisplayText` covers all three.
 * `getContainer()`/`updateTitle()` are undocumented; calls are guarded.
 */
export class TabsAdapter implements LocationAdapter {
  private uninstallers = new Map<object, () => void>();
  private offTitles: (() => void) | null = null;
  private layoutRef: EventRef | null = null;

  constructor(private plugin: Plugin, private titles: TitleService) {}

  enable(): void {
    this.patchOpenViews();
    this.layoutRef = this.plugin.app.workspace.on("layout-change", () => this.patchOpenViews());
    this.offTitles = this.titles.onChange(() => this.refresh());
  }

  disable(): void {
    if (this.layoutRef) this.plugin.app.workspace.offref(this.layoutRef);
    this.layoutRef = null;
    this.offTitles?.();
    this.offTitles = null;
    this.uninstallers.forEach((u) => u());
    this.uninstallers.clear();
    this.refresh();
  }

  refresh(): void {
    const containers = new Set<{ updateTitle?: () => void }>();
    this.plugin.app.workspace.iterateAllLeaves((leaf: WorkspaceLeaf) => {
      if (leaf.view?.getViewType() !== "markdown") return;
      (leaf as unknown as { updateHeader?: () => void }).updateHeader?.();
      const c = (leaf as unknown as { getContainer?: () => { updateTitle?: () => void } }).getContainer?.();
      if (c) containers.add(c);
    });
    containers.forEach((c) => c.updateTitle?.());
  }

  /** Patch the prototype of each open markdown view once (views opened later arrive via layout-change). */
  private patchOpenViews(): void {
    let added = false;
    this.plugin.app.workspace.iterateAllLeaves((leaf: WorkspaceLeaf) => {
      const view = leaf.view;
      if (view?.getViewType() !== "markdown") return;
      const proto = Object.getPrototypeOf(view);
      if (this.uninstallers.has(proto)) return;
      const titles = this.titles;
      this.uninstallers.set(proto, around(proto, {
        getDisplayText: (next: () => string) =>
          function (this: { file?: TFile | null }) {
            return titleOrOriginal(titles, this.file, () => next.call(this));
          },
      }));
      added = true;
    });
    if (added) this.refresh();
  }
}
