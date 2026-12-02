import { Plugin } from "obsidian";
import { BacklinksAdapter } from "./adapters/backlinks";
import { CanvasAdapter } from "./adapters/canvas";
import { ExplorerAdapter } from "./adapters/explorer";
import { GraphAdapter } from "./adapters/graph";
import { TabsAdapter } from "./adapters/tabs";
import type { LocationAdapter } from "./adapters/types";
import { DEFAULT_SETTINGS, DisplayTitleSettingTab, type DisplayTitleSettings, type LocationKey } from "./settings";
import { TitleService } from "./titleService";

export default class DisplayTitlePlugin extends Plugin {
  settings: DisplayTitleSettings = structuredClone(DEFAULT_SETTINGS);
  titles!: TitleService;
  private adapters: Partial<Record<LocationKey, LocationAdapter>> = {};
  private enabled = new Set<LocationKey>();

  async onload(): Promise<void> {
    await this.loadSettings();
    this.titles = new TitleService(this.app, () => this.settings.properties);
    this.addSettingTab(new DisplayTitleSettingTab(this.app, this));
    this.adapters.tabs = new TabsAdapter(this, this.titles);
    this.adapters.explorer = new ExplorerAdapter(this, this.titles);
    this.adapters.backlinks = new BacklinksAdapter(this, this.titles);
    this.adapters.canvas = new CanvasAdapter(this, this.titles);
    this.adapters.graph = new GraphAdapter(this, this.titles);
    this.app.workspace.onLayoutReady(() => this.reconfigure());
  }

  onunload(): void {
    for (const key of [...this.enabled]) this.disableAdapter(key);
  }

  /** Apply current settings: enable/disable each adapter and refresh the enabled ones. */
  reconfigure(): void {
    for (const key of Object.keys(this.adapters) as LocationKey[]) {
      const adapter = this.adapters[key]!;
      const want = this.settings.locations[key];
      if (want && !this.enabled.has(key)) {
        try {
          adapter.enable();
          this.enabled.add(key);
        } catch (e) {
          console.warn(`[display-title] ${key} adapter failed to attach; disabled`, e);
          this.safely(() => adapter.disable());
        }
      } else if (!want && this.enabled.has(key)) {
        this.disableAdapter(key);
      }
      if (this.enabled.has(key)) this.safely(() => adapter.refresh());
    }
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
    this.reconfigure();
  }

  private async loadSettings(): Promise<void> {
    const saved = (await this.loadData()) ?? {};
    this.settings = {
      properties: Array.isArray(saved.properties) ? saved.properties.filter((p: unknown) => typeof p === "string") : [...DEFAULT_SETTINGS.properties],
      locations: { ...DEFAULT_SETTINGS.locations, ...(saved.locations ?? {}) },
    };
  }

  private disableAdapter(key: LocationKey): void {
    this.enabled.delete(key);
    this.safely(() => this.adapters[key]?.disable());
  }

  private safely(fn: () => void): void {
    try {
      fn();
    } catch (e) {
      console.warn("[display-title] adapter error", e);
    }
  }
}
