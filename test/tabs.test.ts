import { describe, expect, it } from "vitest";
import { titleOrOriginal } from "../src/adapters/tabs";

const titles = (t: string | null) => ({ getTitle: () => t });

describe("titleOrOriginal", () => {
  it("returns the title when one resolves", () => {
    expect(titleOrOriginal(titles("Alpha"), { path: "a.md" } as never, () => "a")).toBe("Alpha");
  });
  it("falls back to the original text when no title resolves", () => {
    expect(titleOrOriginal(titles(null), { path: "a.md" } as never, () => "a")).toBe("a");
  });
  it("falls back to the original text when the view has no file", () => {
    expect(titleOrOriginal(titles("Alpha"), null, () => "No file")).toBe("No file");
  });
});
