export type LocationKey = "tabs" | "explorer" | "backlinks" | "canvas" | "graph" | "links";

export interface DisplayTitleSettings {
  properties: string[];
  locations: Record<LocationKey, boolean>;
}

export const DEFAULT_SETTINGS: DisplayTitleSettings = {
  properties: ["title"],
  locations: { tabs: true, explorer: true, backlinks: true, canvas: true, graph: true, links: true },
};

/** Build valid settings from whatever `data.json` held; never throws and never shares state with the defaults. */
export function normalizeSettings(saved: unknown): DisplayTitleSettings {
  const data = saved && typeof saved === "object" && !Array.isArray(saved) ? (saved as Record<string, unknown>) : {};

  let properties = [...DEFAULT_SETTINGS.properties];
  if (Array.isArray(data.properties)) {
    properties = [];
    for (const p of data.properties) {
      const name = typeof p === "string" ? p.trim() : "";
      if (name && !properties.includes(name)) properties.push(name);
    }
  }

  const locations = { ...DEFAULT_SETTINGS.locations };
  const savedLocations = data.locations;
  if (savedLocations && typeof savedLocations === "object" && !Array.isArray(savedLocations)) {
    for (const key of Object.keys(locations) as LocationKey[]) {
      const v = (savedLocations as Record<string, unknown>)[key];
      if (typeof v === "boolean") locations[key] = v;
    }
  }
  return { properties, locations };
}

/**
 * Move `list[from]` so it sits at insertion slot `slot` (0..length, counted before removal, i.e. the
 * gap between items that was dropped on). Returns a new list; invalid indexes return an unchanged copy.
 */
export function reorder<T>(list: readonly T[], from: number, slot: number): T[] {
  const out = [...list];
  if (!Number.isInteger(from) || !Number.isInteger(slot)) return out;
  if (from < 0 || from >= out.length || slot < 0 || slot > out.length) return out;
  const [item] = out.splice(from, 1);
  out.splice(slot > from ? slot - 1 : slot, 0, item);
  return out;
}

/** Rename `list[index]`; returns the new list, or null when the edit should be ignored (blank, unchanged, duplicate, bad index). */
export function renameProperty(list: readonly string[], index: number, name: string): string[] | null {
  const next = name.trim();
  if (!Number.isInteger(index) || index < 0 || index >= list.length) return null;
  if (!next || next === list[index] || list.includes(next)) return null;
  const out = [...list];
  out[index] = next;
  return out;
}
