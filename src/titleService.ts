import type { App, TAbstractFile, TFile } from "obsidian";
import { resolveTitle } from "./resolver";

const RESOLVED_DEBOUNCE_MS = 200;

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
    let timer: ReturnType<typeof setTimeout> | null = null;
    const refs = [
      cache.on("changed", (file: TFile) => cb(file)),
      // `resolved` fires in bursts (indexing, sync); coalesce so adapters refresh once.
      cache.on("resolved", () => {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => ((timer = null), cb(null)), RESOLVED_DEBOUNCE_MS);
      }),
    ];
    return () => {
      if (timer) clearTimeout(timer);
      refs.forEach((r) => cache.offref(r));
    };
  }
}
