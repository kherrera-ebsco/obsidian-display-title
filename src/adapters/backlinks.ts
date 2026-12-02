import type { Plugin } from "obsidian";
import type { TitleService } from "../titleService";
import { DomRewriter } from "./domRewrite";
import type { LocationAdapter } from "./types";

/**
 * Backlinks / unlinked mentions rows (the sidebar pane and the in-document panel).
 * Verified against Obsidian 1.15.1 (app.js): each result row's `.search-result-file-title >
 * .tree-item-inner` holds the file's basename and the row's DOM carries no path, so the file
 * is resolved from that text like a link (`getFirstLinkpathDest`). Scoped away from global search.
 */
const SELECTOR = [
  '[data-type="backlink"] .search-result-file-title > .tree-item-inner',
  ".embedded-backlinks .search-result-file-title > .tree-item-inner",
].join(", ");

export class BacklinksAdapter implements LocationAdapter {
  private rewriter: DomRewriter;
  private offTitles: (() => void) | null = null;

  constructor(plugin: Plugin, private titles: TitleService) {
    this.rewriter = new DomRewriter(
      { selector: SELECTOR, fileFor: (link) => plugin.app.metadataCache.getFirstLinkpathDest(link, "") },
      titles,
    );
  }

  enable(): void {
    this.rewriter.start();
    this.offTitles = this.titles.onChange(() => this.rewriter.refresh());
  }

  disable(): void {
    this.offTitles?.();
    this.offTitles = null;
    this.rewriter.stop();
  }

  refresh(): void {
    this.rewriter.refresh();
  }
}
