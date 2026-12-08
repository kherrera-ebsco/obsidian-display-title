import { AbstractInputSuggest, Plugin, prepareFuzzySearch, renderResults } from "obsidian";
import { AdapterController } from "./adapterController";
import { BacklinksAdapter } from "./adapters/backlinks";
import { CanvasAdapter } from "./adapters/canvas";
import { ExplorerAdapter } from "./adapters/explorer";
import { GraphAdapter } from "./adapters/graph";
import { LinkSuggestAdapter } from "./adapters/linkSuggest";
import { TabsAdapter } from "./adapters/tabs";
import { DisplayTitleSettingTab } from "./settings";
import { normalizeSettings, type DisplayTitleSettings } from "./settingsData";
import { TitleService } from "./titleService";

export default class DisplayTitlePlugin extends Plugin {
  settings: DisplayTitleSettings = normalizeSettings(null);
  titles!: TitleService;
  private controller!: AdapterController;

  async onload(): Promise<void> {
    this.settings = normalizeSettings(await this.loadData());
    this.titles = new TitleService(this.app, () => this.settings.properties);
    this.controller = new AdapterController({
      tabs: new TabsAdapter(this, this.titles),
      explorer: new ExplorerAdapter(this, this.titles),
      backlinks: new BacklinksAdapter(this, this.titles),
      canvas: new CanvasAdapter(this, this.titles),
      graph: new GraphAdapter(this, this.titles),
      links: new LinkSuggestAdapter(this, this.titles, {
        fuzzySearch: prepareFuzzySearch,
        renderMatches: renderResults,
        inputSuggestProto: AbstractInputSuggest.prototype,
      }),
    });
    this.addSettingTab(new DisplayTitleSettingTab(this.app, this));
    this.app.workspace.onLayoutReady(() => this.reconfigure());
  }

  onunload(): void {
    this.controller?.dispose();
  }

  /** Apply current settings: enable/disable each adapter and refresh the enabled ones. */
  reconfigure(): void {
    this.controller.apply(this.settings.locations);
  }

  async saveSettings(): Promise<void> {
    try {
      await this.saveData(this.settings);
    } catch (e) {
      console.error("[display-title] could not save settings; they apply until Obsidian restarts", e);
    }
    this.reconfigure();
  }
}
