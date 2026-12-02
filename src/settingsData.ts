export type LocationKey = "tabs" | "explorer" | "backlinks" | "canvas" | "graph";

export interface DisplayTitleSettings {
  properties: string[];
  locations: Record<LocationKey, boolean>;
}

export const DEFAULT_SETTINGS: DisplayTitleSettings = {
  properties: ["title"],
  locations: { tabs: true, explorer: true, backlinks: true, canvas: true, graph: true },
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
