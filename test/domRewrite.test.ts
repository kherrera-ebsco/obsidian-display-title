import { afterEach, describe, expect, it } from "vitest";
import { DomRewriter } from "../src/adapters/domRewrite";

const flush = () => new Promise((r) => setTimeout(r, 120));
const FILES: Record<string, { path: string }> = { "1": { path: "1.md" }, "2": { path: "2.md" } };
const TITLES: Record<string, string> = { "1.md": "Alpha" };
const titles = { getTitle: (f: { path: string }) => TITLES[f.path] ?? null };

function make(extra: Partial<ConstructorParameters<typeof DomRewriter>[0]> = {}) {
  let lookups = 0;
  const r = new DomRewriter(
    { selector: ".t", fileFor: (link) => (lookups++, (FILES[link] as never) ?? null), ...extra },
    titles as never,
  );
  return { r, lookups: () => lookups };
}
const add = (text: string) => {
  const el = document.createElement("div");
  el.className = "t";
  el.textContent = text;
  document.body.appendChild(el);
  return el;
};
afterEach(() => (document.body.innerHTML = ""));

describe("DomRewriter", () => {
  it("rewrites a target to its title", () => {
    const el = add("1");
    make().r.start();
    expect(el.textContent).toBe("Alpha");
  });
  it("restores original text exactly on stop", () => {
    const el = add("1");
    const { r } = make();
    r.start();
    r.stop();
    expect(el.textContent).toBe("1");
    expect(el.hasAttribute("data-display-title-original")).toBe(false);
  });
  it("leaves targets without a file, without a title, or with child elements unchanged", () => {
    const none = add("nope");
    const untitled = add("2");
    const rich = add("");
    rich.innerHTML = "<b>1</b>";
    make().r.start();
    expect(none.textContent).toBe("nope");
    expect(untitled.textContent).toBe("2");
    expect(rich.textContent).toBe("1");
  });
  it("does not loop on its own mutations", async () => {
    add("1");
    const { r, lookups } = make();
    r.start();
    await flush();
    await flush();
    const settled = lookups();
    await flush();
    expect(lookups()).toBe(settled);
  });
  it("rewrites again after Obsidian re-renders the original text", async () => {
    const el = add("1");
    make().r.start();
    el.textContent = "1";
    await flush();
    expect(el.textContent).toBe("Alpha");
  });
  it("rewrites nodes added later", async () => {
    make().r.start();
    const el = add("1");
    await flush();
    expect(el.textContent).toBe("Alpha");
  });
  it("keeps a suffix split off by parse", () => {
    const el = add("1 › sub");
    const { r } = make({
      parse: (o) => ({ link: o.split(" › ")[0], suffix: o.includes(" › ") ? " › " + o.split(" › ")[1] : "" }),
    });
    r.start();
    expect(el.textContent).toBe("Alpha › sub");
    r.stop();
    expect(el.textContent).toBe("1 › sub");
  });
  it("picks up a changed title on refresh", () => {
    const el = add("1");
    const { r } = make();
    r.start();
    TITLES["1.md"] = "Beta";
    r.refresh();
    expect(el.textContent).toBe("Beta");
    TITLES["1.md"] = "Alpha";
  });
  it("coalesces mutations spread over time into few passes", async () => {
    add("1");
    const { r, lookups } = make();
    r.start();
    const before = lookups();
    for (let i = 0; i < 5; i++) {
      add("nope");
      await new Promise((res) => setTimeout(res, 10));
    }
    await flush();
    expect(lookups() - before).toBeLessThanOrEqual(2 * 6);
  });
});
