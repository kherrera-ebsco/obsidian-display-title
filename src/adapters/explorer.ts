import { around } from "monkey-around";
import type { EventRef, Plugin, TFile } from "obsidian";
import type { TitleService } from "../titleService";
import { safeTitle } from "./safeTitle";
import type { LocationAdapter } from "./types";

interface FileItem {
  file: TFile;
  view?: { fileBeingRenamed?: unknown };
  getTitle(): string;
  updateTitle(): void;
  startRename(): void;
}
interface ExplorerView {
  fileItems?: Record<string, FileItem>;
}

const isBeingRenamed = (item: FileItem) => item.view?.fileBeingRenamed === item.file;

/**
 * File explorer rows.
 *
 * Verified against Obsidian 1.15.1 (app.js): the file-explorer view keeps `fileItems`
 * (path -> item); a file item's `getTitle()` returns `file.basename` and `updateTitle()`
 * writes it into the row. All file items share one prototype, so patching `getTitle` once
 * covers rows created later; `updateTitle()` re-renders. These are undocumented APIs.
 * Inline rename (`startRename`) turns the row text into an editable field whose text is committed
 * as the new filename, so a row being renamed always shows (and starts from) the real filename.
 */
export class ExplorerAdapter implements LocationAdapter {
  private uninstallers = new Map<object, () => void>();
  private offTitles: (() => void) | null = null;
  private layoutRef: EventRef | null = null;

  constructor(private plugin: Plugin, private titles: TitleService) {}

  enable(): void {
    this.patch();
    this.layoutRef = this.plugin.app.workspace.on("layout-change", () => this.patch());
    this.offTitles = this.titles.onChange((file) => (file ? this.refreshFile(file) : this.refresh()));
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
    for (const item of this.markdownItems()) if (!isBeingRenamed(item)) item.updateTitle();
  }

  private refreshFile(file: TFile): void {
    for (const leaf of this.plugin.app.workspace.getLeavesOfType("file-explorer")) {
      const item = (leaf.view as unknown as ExplorerView).fileItems?.[file.path];
      if (item && !isBeingRenamed(item)) item.updateTitle();
    }
  }

  private markdownItems(): FileItem[] {
    const out: FileItem[] = [];
    for (const leaf of this.plugin.app.workspace.getLeavesOfType("file-explorer")) {
      const items = (leaf.view as unknown as ExplorerView).fileItems;
      if (!items) continue;
      for (const item of Object.values(items)) if (item.file?.extension === "md") out.push(item);
    }
    return out;
  }

  private patch(): void {
    let added = false;
    for (const item of this.markdownItems()) {
      const proto = Object.getPrototypeOf(item);
      if (this.uninstallers.has(proto)) continue;
      const titles = this.titles;
      this.uninstallers.set(proto, around(proto, {
        getTitle: (next: () => string) =>
          function (this: FileItem) {
            const title = isBeingRenamed(this) ? null : safeTitle(titles, this.file);
            return title ?? next.call(this);
          },
        startRename: (next: () => void) =>
          function (this: FileItem) {
            this.updateTitle(); // show the real filename before the field becomes editable
            return next.call(this);
          },
      }));
      added = true;
    }
    if (added) this.refresh();
  }
}
