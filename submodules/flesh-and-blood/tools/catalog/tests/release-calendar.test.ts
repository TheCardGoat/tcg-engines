import { describe, expect, it } from "vitest";
import { reviewedProducts } from "../src/release-eligibility.ts";
import { auditReleaseCalendar } from "../src/release-calendar.ts";

const sets = reviewedProducts.flatMap((p) =>
  p.code ? [{ id: p.code, name: p.slug, releaseDate: p.day + "T00:00:00.000Z" }] : [],
);
function entry(slug: string, day: string) {
  return { slug, release_date: day, products: [{ slug, release_date: day }] };
}
const groups = reviewedProducts.map((p) => entry(p.slug, p.day));
const endpoint = "https://api.cardvault.fabtcg.com/carddb/api/v1/product-groups-products/";
const next = endpoint + "?page=2";
const first = { count: 2, next, results: [groups[0]] };
describe("Card Vault retail calendar", () => {
  it("checks all reviewed products across pages and ignores old unrelated groups", async () => {
    const all = [...groups, entry("old", "2025-12-31")];
    const pages: string[] = [];
    const report = await auditReleaseCalendar(sets, async (url) => {
      pages.push(url.href);
      return url.href === endpoint
        ? { count: all.length, next, results: all.slice(0, 5) }
        : { count: all.length, next: null, results: all.slice(5) };
    });
    expect(new Set(sets.map((s) => s.id)).size).toBe(sets.length);
    expect(report).toEqual({ checked: all.length, reviewed: groups.length, pending: [] });
    expect(pages).toEqual([endpoint, next]);
  });
  it("flags a new product, removed product, regional difference and source drift separately", async () => {
    const results = groups.filter((g) => g.slug !== "mastery-pack-brute" && g.slug !== "outbreak");
    results.push(entry("new-set", "2027-09-10"), {
      slug: "group-name",
      release_date: "2027-03-26",
      products: [
        { slug: "outbreak", release_date: "2027-03-19" },
        { slug: "outbreak-fr", release_date: "2027-02-12" },
      ],
    });
    const catalog = sets.map((s) => (s.id === "OBK" ? { ...s, releaseDate: "2027-02-13" } : s));
    const report = await auditReleaseCalendar(catalog, async () => ({
      count: results.length,
      next: null,
      results,
    }));
    expect(report.pending).toEqual([
      "catalog/OBK/2027-02-13",
      "date/outbreak/2027-03-19",
      "group/outbreak/2027-03-26",
      "missing/mastery-pack-brute",
      "new/new-set/2027-09-10",
    ]);
  });
  it.each(["https://example.org/?page=2", endpoint + "?page=3", endpoint])(
    "rejects a redirected or skipped page %s",
    async (link) => {
      let seen = 0;
      await expect(
        auditReleaseCalendar(sets, async () => {
          seen++;
          return { ...first, next: link };
        }),
      ).rejects.toThrow("next page");
      expect(seen).toBe(1);
    },
  );
  it("rejects a premature last page or count change", async () => {
    await expect(
      auditReleaseCalendar(sets, async () => ({ ...first, next: null })),
    ).rejects.toThrow("Incomplete");
    await expect(
      auditReleaseCalendar(sets, async (url) =>
        url.href === endpoint ? first : { ...first, count: 3 },
      ),
    ).rejects.toThrow("count changed");
  });
  it("rejects duplicate groups and editions across pages", async () => {
    await expect(auditReleaseCalendar(sets, async () => first)).rejects.toThrow(
      "Duplicate product group",
    );
    await expect(
      auditReleaseCalendar(sets, async (url) =>
        url.href === endpoint
          ? first
          : { ...first, next: null, results: [{ ...groups[0], slug: "another" }] },
      ),
    ).rejects.toThrow("Duplicate product ");
  });
  it("rejects empty or malformed publisher dates", async () => {
    await expect(
      auditReleaseCalendar(sets, async () => ({ ...first, results: [entry("x", "2027-02-30")] })),
    ).rejects.toThrow();
    await expect(
      auditReleaseCalendar(sets, async () => ({ ...first, results: [] })),
    ).rejects.toThrow();
  });
});
