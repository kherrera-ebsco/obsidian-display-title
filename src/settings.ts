import { App, PluginSettingTab, Setting } from "obsidian";
import type DisplayTitlePlugin from "./main";

export type LocationKey = "tabs" | "explorer" | "backlinks" | "canvas" | "graph";

export interface DisplayTitleSettings {
  properties: string[];
  locations: Record<LocationKey, boolean>;
}

export const DEFAULT_SETTINGS: DisplayTitleSettings = {
  properties: ["title"],
  locations: { tabs: true, explorer: true, backlinks: true, canvas: true, graph: true },
};

const LOCATION_LABELS: Record<LocationKey, string> = {
  tabs: "Tabs and window title",
  explorer: "File explorer",
  backlinks: "Backlinks",
  canvas: "Canvas cards",
  graph: "Graph view",
};

export class DisplayTitleSettingTab extends PluginSettingTab {
  constructor(app: App, private plugin: DisplayTitlePlugin) {
    super(app, plugin);
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    const s = this.plugin.settings;

    new Setting(containerEl).setName("Properties").setHeading();
    containerEl.createEl("p", {
      text: "Tried in order; the first property with a value is shown. Arrays use their first item; links show their display text.",
      cls: "setting-item-description",
    });

    s.properties.forEach((prop, i) => {
      new Setting(containerEl)
        .setName(`${i + 1}. ${prop}`)
        .addExtraButton((b) => b.setIcon("arrow-up").setTooltip("Move up").setDisabled(i === 0).onClick(() => this.move(i, -1)))
        .addExtraButton((b) => b.setIcon("arrow-down").setTooltip("Move down").setDisabled(i === s.properties.length - 1).onClick(() => this.move(i, 1)))
        .addExtraButton((b) => b.setIcon("trash").setTooltip("Remove").onClick(() => this.change(() => s.properties.splice(i, 1))));
    });

    let draft = "";
    new Setting(containerEl)
      .setName("Add property")
      .addText((t) => t.setPlaceholder("aliases").onChange((v) => (draft = v.trim())))
      .addButton((b) =>
        b.setButtonText("Add").onClick(() => {
          if (draft && !s.properties.includes(draft)) this.change(() => s.properties.push(draft));
        }),
      );

    new Setting(containerEl).setName("Locations").setHeading();
    (Object.keys(LOCATION_LABELS) as LocationKey[]).forEach((key) => {
      new Setting(containerEl).setName(LOCATION_LABELS[key]).addToggle((t) =>
        t.setValue(s.locations[key]).onChange((v) => {
          s.locations[key] = v;
          void this.plugin.saveSettings();
        }),
      );
    });
  }

  private move(i: number, delta: number): void {
    const p = this.plugin.settings.properties;
    this.change(() => p.splice(i + delta, 0, p.splice(i, 1)[0]));
  }

  private change(mutate: () => unknown): void {
    mutate();
    void this.plugin.saveSettings();
    this.display();
  }
}
