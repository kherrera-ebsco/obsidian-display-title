import { afterEach, describe, expect, it } from "vitest";
import { SELECTOR } from "../src/adapters/backlinks";

afterEach(() => (document.body.innerHTML = ""));

const matches = (html: string) => {
  document.body.innerHTML = html;
  return Array.from(document.querySelectorAll(SELECTOR)).map((e) => e.textContent);
};

describe("backlinks adapter selector", () => {
  it("matches backlink rows in the sidebar pane", () => {
    expect(
      matches('<div data-type="backlink"><div class="search-result-file-title"><div class="tree-item-inner">123</div></div></div>'),
    ).toEqual(["123"]);
  });
  it("matches outgoing link rows (target name only, not the folder subtext)", () => {
    expect(
      matches(
        '<div data-type="outgoing-link"><div class="outgoing-link-item"><div class="tree-item-inner">' +
          '<div class="tree-item-inner-text">123</div><div class="tree-item-inner-subtext">Notes</div></div></div></div>',
      ),
    ).toEqual(["123"]);
  });
  it("matches unlinked mention rows in the outgoing links pane", () => {
    expect(
      matches('<div data-type="outgoing-link"><div class="search-result-file-title"><div class="tree-item-inner">123</div></div></div>'),
    ).toEqual(["123"]);
  });
  it("does not match global search results", () => {
    expect(
      matches('<div data-type="search"><div class="search-result-file-title"><div class="tree-item-inner">123</div></div></div>'),
    ).toEqual([]);
  });
});
