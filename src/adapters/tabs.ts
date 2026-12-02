import { around } from "monkey-around";
import type { EventRef, Plugin, TFile, WorkspaceLeaf } from "obsidian";
import type { TitleService } from "../titleService";
import { safeTitle } from "./safeTitle";
import type { LocationAdapter } from "./types";

interface LeafLike {
  view?: { getViewType(): string; file?: TFile | null; getState?(): { file?: unknown } | undefined };
}

/**
 * Tabs, tab lists and the window title.
 *
 * Verified against Obsidian 1.15.1 (app.js): `leaf.getDisplayText()` is `view.getDisplayText()`;
 * `leaf.updateHeader()` renders the tab from the LEAF method, and the window title is built from
 * the most recent leaf's `getDisplayText()` (`workspace.updateTitle()`). The VIEW's own
 * `getDisplayText()` also fills the editable header/inline title that commits as a file rename,
 * so the patch is on the leaf prototype only, never the view. Undocumented APIs; calls are guarded.
 *
 * Background tabs are not loaded until focused: their view is a placeholder (`DeferredView`) that
 * reports the real view type but has no `file`; the note's path is in `getState().file`.
 */
export class TabsAdapter implements LocationAdapter {
  private uninstallers = new Map<object, () => void>();
  private offTitles: (() => void) | null = null;
  private layoutRef: EventRef | null = null;

  constructor(private plugin: Plugin, private titles: TitleService) {}

  enable(): void {
    this.patchLeafPrototype();
    this.layoutRef = this.plugin.app.workspace.on("layout-change", () => this.patchLeafPrototype());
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
    const workspace = this.plugin.app.workspace;
    workspace.iterateAllLeaves((leaf: WorkspaceLeaf) => {
      if (leaf.view?.getViewType() === "markdown") {
        (leaf as unknown as { updateHeader?: () => void }).updateHeader?.();
      }
    });
    (workspace as unknown as { updateTitle?: () => void }).updateTitle?.();
  }

  /** Patch the shared leaf prototype once; any leaf reaches it. */
  private patchLeafPrototype(): void {
    const protos: object[] = [];
    this.plugin.app.workspace.iterateAllLeaves((leaf: WorkspaceLeaf) => {
      protos.push(Object.getPrototypeOf(leaf));
    });
    const proto = protos[0];
    if (!proto || this.uninstallers.has(proto)) return;
    const titles = this.titles;
    const vault = this.plugin.app.vault;
    this.uninstallers.set(proto, around(proto, {
      getDisplayText: (next: () => string) =>
        function (this: LeafLike) {
          const view = this.view;
          let file = view?.file ?? null;
          if (!file && view?.getViewType() === "markdown") {
            const path = view.getState?.()?.file;
            if (typeof path === "string") file = vault.getFileByPath(path);
          }
          const title = view?.getViewType() === "markdown" ? safeTitle(titles, file) : null;
          return title ?? next.call(this);
        },
    }));
    this.refresh();
  }
}
