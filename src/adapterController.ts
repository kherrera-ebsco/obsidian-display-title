import type { LocationAdapter } from "./adapters/types";
import type { LocationKey } from "./settingsData";

/**
 * Owns adapter lifecycles: enables/disables each per its toggle, refreshes the enabled ones, and
 * keeps one adapter's failure from affecting the rest. A failed adapter is not retried until its
 * toggle is turned off and on again. After `dispose()` nothing is ever enabled again, so a late
 * layout-ready callback after unload cannot re-attach patches.
 */
export class AdapterController {
  private enabled = new Set<LocationKey>();
  private failed = new Set<LocationKey>();
  private disposed = false;

  constructor(private adapters: Partial<Record<LocationKey, LocationAdapter>>) {}

  apply(locations: Record<LocationKey, boolean>): void {
    if (this.disposed) return;
    for (const key of Object.keys(this.adapters) as LocationKey[]) {
      const adapter = this.adapters[key]!;
      if (!locations[key]) {
        this.failed.delete(key);
        this.disable(key);
        continue;
      }
      if (this.failed.has(key)) continue;
      if (!this.enabled.has(key)) {
        try {
          adapter.enable();
          this.enabled.add(key);
        } catch (e) {
          console.warn(`[display-title] ${key} adapter failed to attach; disabled`, e);
          this.failed.add(key);
          this.safely(() => adapter.disable());
          continue;
        }
      }
      this.safely(() => adapter.refresh());
    }
  }

  dispose(): void {
    this.disposed = true;
    for (const key of [...this.enabled]) this.disable(key);
  }

  private disable(key: LocationKey): void {
    if (!this.enabled.delete(key)) return;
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
