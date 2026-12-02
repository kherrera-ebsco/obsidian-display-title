import type { TFile } from "obsidian";
import type { TitleService } from "../titleService";

const ORIGINAL = "data-display-title-original";
const SHOWN = "data-display-title-shown";

export interface DomRewriteOptions {
  /** Elements whose own text is a note's filename. Elements containing child elements are skipped. */
  selector: string;
  /** Map the element's original link text to its note, or null. */
  fileFor(link: string, el: HTMLElement): TFile | null;
  /** Split original text into the part that names the file and a suffix to keep (default: no suffix). */
  parse?(original: string): { link: string; suffix: string };
}

/**
 * Fallback for views with no clean internals hook: rewrites matching elements' text in place.
 * The original text is kept in a data attribute so `stop()` restores it exactly. If Obsidian
 * re-renders an element with its original text, the next mutation batch rewrites it again;
 * the rewriter's own writes settle without further writes.
 */
export class DomRewriter {
  private observer: MutationObserver | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(private opts: DomRewriteOptions, private titles: Pick<TitleService, "getTitle">) {}

  start(): void {
    this.process();
    if (this.observer) return;
    this.observer = new MutationObserver(() => this.schedule());
    this.observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  stop(): void {
    this.observer?.disconnect();
    this.observer = null;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    document.querySelectorAll<HTMLElement>(`[${ORIGINAL}]`).forEach((el) => this.restore(el));
  }

  refresh(): void {
    this.process();
  }

  /** Coalesce bursts (typing, indexing) into one pass instead of one per mutation batch. */
  private schedule(): void {
    if (this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.process();
    }, 50);
  }

  private restore(el: HTMLElement): void {
    if (el.textContent === el.getAttribute(SHOWN)) el.textContent = el.getAttribute(ORIGINAL);
    el.removeAttribute(ORIGINAL);
    el.removeAttribute(SHOWN);
  }

  private process(): void {
    const parse = this.opts.parse ?? ((original: string) => ({ link: original, suffix: "" }));
    document.querySelectorAll<HTMLElement>(this.opts.selector).forEach((el) => {
      if (el.children.length > 0) return;
      const current = el.textContent ?? "";
      const wasRewritten = el.getAttribute(SHOWN) === current;
      const original = wasRewritten ? el.getAttribute(ORIGINAL)! : current;
      const { link, suffix } = parse(original);
      const file = this.opts.fileFor(link, el);
      const title = file ? this.titles.getTitle(file) : null;
      if (title) {
        const desired = title + suffix;
        if (current !== desired) el.textContent = desired;
        el.setAttribute(ORIGINAL, original);
        el.setAttribute(SHOWN, desired);
      } else if (wasRewritten) {
        this.restore(el);
      }
    });
  }
}
