import type { TFile } from "obsidian";
import type { TitleService } from "../titleService";

let warned = false;

/**
 * Title lookup for use inside patched Obsidian methods. It must never throw: a throw there would
 * break opening tabs or rendering the explorer. On error, warn once and report "no title".
 */
export function safeTitle(titles: Pick<TitleService, "getTitle">, file: TFile | null | undefined): string | null {
  if (!file) return null;
  try {
    return titles.getTitle(file);
  } catch (e) {
    if (!warned) {
      warned = true;
      console.warn("[display-title] title lookup failed; showing filenames", e);
    }
    return null;
  }
}
