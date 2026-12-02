import type { App, TAbstractFile, TFile } from "obsidian";
import { resolveTitle } from "./resolver";

/** Looks up display titles from Obsidian's metadata cache (never from disk). */
export class TitleService {
  constructor(
    private app: App,
    private getProperties: () => string[],
  ) {}

  getTitle(file: TAbstractFile | TFile | null | undefined): string | null {
    if (!file || (file as TFile).extension !== "md") return null;
    const cache = this.app.metadataCache.getFileCache(file as TFile);
    return resolveTitle(cache?.frontmatter as Record<string, unknown> | undefined, this.getProperties());
  }

  /** Subscribe to title-affecting changes; `null` means "everything may have changed". */
  onChange(cb: (file: TFile | null) => void): () => void {
    const cache = this.app.metadataCache;
    const refs = [
      cache.on("changed", (file: TFile) => cb(file)),
      cache.on("resolved", () => cb(null)),
    ];
    return () => refs.forEach((r) => cache.offref(r));
  }
}
