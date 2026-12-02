import { around } from "monkey-around";
import type { EventRef, Plugin, TFile } from "obsidian";
import type { TitleService } from "../titleService";
import { safeTitle } from "./safeTitle";
import type { LocationAdapter } from "./types";

interface GraphNode {
  id: string;
  text: { text: string } | null;
  getDisplayText(): string;
}
interface GraphRenderer {
  nodes: GraphNode[];
  nodeLookup: Record<string, GraphNode>;
  changed?(): void;
  setData(data: unknown): unknown;
}

const GRAPH_VIEW_TYPES = ["graph", "localgraph"];

/**
 * Graph view (global and local) node labels.
 *
 * Verified against Obsidian 1.15.1 (app.js): the graph is drawn with PIXI, not DOM. Each view has a
 * `renderer` with `nodes` and `nodeLookup` (path -> node). A node's label is a PIXI text object,
 * `node.text`, created once from `node.getDisplayText()` (the file's basename; `node.id` is the path).
 * Patching the shared node prototype's `getDisplayText` covers nodes created later; existing labels are
 * re-set via `node.text.text = ...` and the renderer is asked to redraw (`changed()`). The renderer's
 * `setData` is patched so nodes created after a data change are patched and labelled.
 * Undocumented APIs; all calls are guarded.
 */
export class GraphAdapter implements LocationAdapter {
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
    for (const r of this.renderers()) this.relabel(r);
  }

  private refreshFile(file: TFile): void {
    for (const r of this.renderers()) {
      const node = r.nodeLookup?.[file.path];
      if (node && this.relabelNode(node)) r.changed?.();
    }
  }

  private renderers(): GraphRenderer[] {
    const out: GraphRenderer[] = [];
    for (const type of GRAPH_VIEW_TYPES) {
      for (const leaf of this.plugin.app.workspace.getLeavesOfType(type)) {
        const r = (leaf.view as unknown as { renderer?: GraphRenderer }).renderer;
        if (r) out.push(r);
      }
    }
    return out;
  }

  private patch(): void {
    for (const r of this.renderers()) {
      this.patchRenderer(r);
      this.patchNodes(r);
      this.relabel(r);
    }
  }

  /** Nodes are created inside setData; patch their prototype (and label them) as soon as they exist. */
  private patchRenderer(r: GraphRenderer): void {
    const proto = Object.getPrototypeOf(r);
    if (this.uninstallers.has(proto)) return;
    const adapter = this;
    this.uninstallers.set(proto, around(proto, {
      setData: (next: (d: unknown) => unknown) =>
        function (this: GraphRenderer, data: unknown) {
          const result = next.call(this, data);
          try {
            adapter.patchNodes(this);
            adapter.relabel(this);
          } catch (e) {
            console.warn("[display-title] graph relabel failed", e);
          }
          return result;
        },
    }));
  }

  private patchNodes(r: GraphRenderer): void {
    const first = r.nodes?.[0];
    if (!first) return;
    const proto = Object.getPrototypeOf(first);
    if (this.uninstallers.has(proto)) return;
    const titles = this.titles;
    const vault = this.plugin.app.vault;
    this.uninstallers.set(proto, around(proto, {
      getDisplayText: (next: () => string) =>
        function (this: GraphNode) {
          const file = typeof this.id === "string" ? vault.getFileByPath(this.id) : null;
          return safeTitle(titles, file) ?? next.call(this);
        },
    }));
  }

  private relabel(r: GraphRenderer): void {
    let changed = false;
    for (const node of r.nodes ?? []) changed = this.relabelNode(node) || changed;
    if (changed) r.changed?.();
  }

  /** Re-set a rendered label to the node's current display text; true if it changed. */
  private relabelNode(node: GraphNode): boolean {
    if (!node.text) return false;
    const next = node.getDisplayText();
    if (node.text.text === next) return false;
    node.text.text = next;
    return true;
  }
}
