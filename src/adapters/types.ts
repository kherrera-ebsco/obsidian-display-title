/** One place where titles are displayed. Implementations must be safe to enable/disable repeatedly. */
export interface LocationAdapter {
  enable(): void;
  disable(): void;
  refresh(): void;
}
