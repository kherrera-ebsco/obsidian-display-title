import { App, PluginSettingTab, Setting, setIcon } from "obsidian";
import type DisplayTitlePlugin from "./main";
import { reorder, type LocationKey } from "./settingsData";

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
      text: "Tried in order; the first property with a value is shown. Arrays use their first non-empty item; links show their display text.",
      cls: "setting-item-description",
    });

    let dragFrom: number | null = null;
    let dropSlot = 0;
    const rows: HTMLElement[] = [];
    const clearIndicators = () => rows.forEach((r) => r.removeClasses(["display-title-drop-before", "display-title-drop-after"]));

    s.properties.forEach((prop, i) => {
      const setting = new Setting(containerEl)
        .setName(prop)
        .setClass("display-title-property")
        .addExtraButton((b) => b.setIcon("trash").setTooltip("Remove").onClick(() => this.change(() => s.properties.splice(i, 1))));
      const row = setting.settingEl;
      rows.push(row);
      setIcon(row.createSpan({ cls: "display-title-grip", attr: { "aria-hidden": "true" } }), "grip-vertical");
      row.prepend(row.querySelector(".display-title-grip")!);
      row.draggable = true;
      row.addEventListener("dragstart", (e) => {
        dragFrom = i;
        e.dataTransfer?.setData("text/plain", prop);
        if (e.dataTransfer) e.dataTransfer.effectAllowed = "move";
        row.addClass("display-title-dragging");
      });
      row.addEventListener("dragend", () => {
        dragFrom = null;
        row.removeClass("display-title-dragging");
        clearIndicators();
      });
      row.addEventListener("dragover", (e) => {
        if (dragFrom === null) return;
        e.preventDefault();
        const box = row.getBoundingClientRect();
        const before = e.clientY < box.top + box.height / 2;
        dropSlot = before ? i : i + 1;
        clearIndicators();
        row.addClass(before ? "display-title-drop-before" : "display-title-drop-after");
      });
      row.addEventListener("drop", (e) => {
        if (dragFrom === null) return;
        e.preventDefault();
        const next = reorder(s.properties, dragFrom, dropSlot);
        dragFrom = null;
        this.change(() => (s.properties = next));
      });
    });

    let draft = "";
    new Setting(containerEl)
      .setClass("display-title-add-property")
      .addText((t) => t.setPlaceholder("Add a property, e.g. aliases").onChange((v) => (draft = v.trim())))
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

  private change(mutate: () => unknown): void {
    mutate();
    void this.plugin.saveSettings();
    this.display();
  }
}
