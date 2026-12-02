import type { Plugin } from "obsidian";
import type { TitleService } from "../titleService";
import { DomRewriter } from "./domRewrite";
import type { LocationAdapter } from "./types";

/**
 * Canvas file-card labels (and the zoomed-out placeholder text).
 * Verified against Obsidian 1.15.1 (app.js): a file node renders `file.getShortName()` plus
 * ` › <subpath>` for heading/block links into `.canvas-node-label` and `.canvas-node-placeholder`.
 * Non-file nodes (links, groups, missing files) do not resolve to a note and stay unchanged.
 */
const SELECTOR = ".canvas-node-label, .canvas-node-placeholder";
const SEPARATOR = " › ";

export class CanvasAdapter implements LocationAdapter {
  private rewriter: DomRewriter;
  private offTitles: (() => void) | null = null;

  constructor(plugin: Plugin, private titles: TitleService) {
    this.rewriter = new DomRewriter(
      {
        selector: SELECTOR,
        fileFor: (link) => plugin.app.metadataCache.getFirstLinkpathDest(link, ""),
        parse: (original) => {
          const i = original.indexOf(SEPARATOR);
          return i < 0 ? { link: original, suffix: "" } : { link: original.slice(0, i), suffix: original.slice(i) };
        },
      },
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
