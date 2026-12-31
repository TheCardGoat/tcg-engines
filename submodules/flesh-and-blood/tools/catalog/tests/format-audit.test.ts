import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { auditFormats, selectFormatChecks } from "../src/format-audit.ts";

const blue = {
  canonicalId: "blue",
  slug: "electromagnetic-somersault-blue",
  name: "Electromagnetic Somersault",
  pitch: "3",
  legalities: { ll: { restricted: true } },
};
const red = {
  ...blue,
  canonicalId: "red",
  slug: "electromagnetic-somersault-red",
  pitch: "1",
  legalities: { ...blue.legalities, cc: { banned: true }, silverAge: { banned: true } },
};
const hero = {
  canonicalId: "oldhim",
  slug: "oldhim",
  name: "Oldhim",
  legalities: { silverAge: { legal: false } },
};
function catalog(...cards: unknown[]) {
  return { schemaVersion: 1, game: "flesh-and-blood", cards };
}
const input = catalog(blue, red, hero);
const day = "2026-12-20";
const both = selectFormatChecks(input, { flagged: true, slugs: [] });
function hit(c: typeof blue | typeof hero, id: string) {
  return {
    printed_name: c.name,
    printed_pitch: "pitch" in c ? Number(c.pitch) : null,
    is_published: true,
    card_id: id,
  };
}
const results = [hit(red, "r"), hit(blue, "b"), { ...hit(blue, "preview"), is_published: false }];
const search = { count: results.length, next: null, results };
function details(id: string, c: typeof blue | typeof hero) {
  return {
    count: 1,
    results: [
      {
        card_id: id,
        cores: [
          {
            name: c.name,
            pitch: "pitch" in c ? c.pitch : "",
            layout_position: 10,
            textbox: "leave out",
          },
        ],
        card_prints: ["leave out"],
        card_legality: {
          "Classic Constructed": { legality: id === "r" ? "banned" : "legal" },
          Blitz: { legality: "legal" },
          Commoner: { legality: "legal" },
          "Living Legend": { legality: id === "hero" ? "legal" : "restricted" },
          "Silver Age": { legality: "banned" },
        },
      },
    ],
  };
}
let dir: string;
let urls: string[];
async function request(url: URL) {
  urls.push(url.href);
  if (url.pathname.endsWith("/advanced-search/"))
    return url.searchParams.get("q") === "Oldhim"
      ? { count: 1, next: null, results: [hit(hero, "hero")] }
      : search;
  if (url.pathname.endsWith("/card_id/b/")) return details("b", blue);
  if (url.pathname.endsWith("/card_id/r/")) return details("r", red);
  if (url.pathname.endsWith("/card_id/hero/")) return details("hero", hero);
  throw new Error("Unexpected request");
}
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "fab-format-"));
  urls = [];
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe("Card Vault tournament metadata", () => {
  it("rechecks every legacy S and T printing with no other Silver Age rarity", () => {
    const data = { ...input, provenance: { sha256: "pair" } };
    const edition = (rarity: string) => ({ collectorNumber: "X001", rarity });
    const printings = {
      schemaVersion: 1,
      game: "flesh-and-blood",
      catalogSha256: "pair",
      printingsByCanonicalId: {
        blue: [edition("M"), edition("S")],
        red: [edition("S"), edition("R")],
        oldhim: [edition("P"), edition("T")],
      },
    };
    const select = { slugs: [], legacyRarities: true };
    expect(selectFormatChecks(data, { ...select, printings }).map((c) => c.canonicalId)).toEqual([
      "blue",
      "oldhim",
    ]);
    expect(() => selectFormatChecks(data, select)).toThrow("printing");
    expect(() =>
      selectFormatChecks(data, {
        ...select,
        printings: { ...printings, printingsByCanonicalId: {} },
      }),
    ).toThrow("printing");
  });

  it("selects changed and new identities plus explicit checks without mistaking sparse defaults for changes", () => {
    const normal = {
      canonicalId: "new",
      slug: "soul-of-existence-purple",
      name: "Soul of Existence",
      pitch: "4",
    };
    const cards = selectFormatChecks(catalog(blue, red, hero, normal), {
      previous: catalog(
        { ...blue, legalities: { ...blue.legalities, cc: { legal: true } } },
        { ...red, legalities: blue.legalities },
        hero,
      ),
      slugs: [hero.slug],
    });
    expect(cards.map((c) => c.slug)).toEqual([red.slug, hero.slug, normal.slug]);
    expect(both.map((c) => c.slug)).toEqual([blue.slug, red.slug]);
  });
  it("refuses a misspelled slug, duplicate ID or unknown flag", () => {
    expect(() => selectFormatChecks(input, { slugs: ["oldihm"] })).toThrow(/Unknown card/);
    expect(() => selectFormatChecks(catalog(blue, blue), { slugs: [] })).toThrow(/Duplicate/);
    expect(() =>
      selectFormatChecks(catalog({ ...red, legalities: { cc: { ban: true } } }), {
        flagged: true,
        slugs: [],
      }),
    ).toThrow();
  });
  it("groups search by exact name, checks each pitch and reports conflicts without changing the catalog", async () => {
    const copy = structuredClone(both);
    const report = await auditFormats(both, dir, { day, request });
    expect(report.failures).toEqual([]);
    expect(report.checked).toBe(2);
    expect(report.conflicts).toEqual([blue.slug + "/silverAge"]);
    expect(report.differentReasons).toEqual([]);
    expect(both).toEqual(copy);
    expect(urls).toHaveLength(3);
    expect(await readFile(join(dir, blue.slug + ".json"), "utf8")).not.toContain("leave out");
    expect(await auditFormats(both, dir)).toEqual(report);
    expect(await auditFormats(both, dir, { day, request })).toEqual(report);
    expect(urls).toHaveLength(3);
  });
  it("distinguishes a bench from a permission change and resumes a partial review", async () => {
    const cards = selectFormatChecks(input, { slugs: [hero.slug, blue.slug] });
    await auditFormats(cards.slice(0, 1), dir, { day, request });
    const partial = await auditFormats(cards, dir);
    expect(partial.checked).toBe(1);
    expect(partial.failures.map((e) => e.slug)).toEqual([hero.slug]);
    const report = await auditFormats(cards, dir, { day, request });
    expect(report.differentReasons).toEqual(["oldhim/silverAge"]);
    expect(report.conflicts).toEqual([blue.slug + "/silverAge"]);
    expect(urls).toHaveLength(4);
  });
  it.each(["reverse", "partial", "greek", "title"] as const)(
    "checks the published face at an exact local printing for a %s lookup",
    async (kind) => {
      const flip = kind === "reverse";
      const name = flip
        ? "Min, Mad"
        : kind === "greek"
          ? "α-01, First Cogwarden"
          : kind === "title"
            ? "Surgical Gloves"
            : "Hit the Top";
      const num = flip
        ? "AMG001"
        : kind === "greek"
          ? "SFC001"
          : kind === "title"
            ? "AMO005"
            : "SPW018";
      const print_id = num + "-RF";
      const position = flip ? 20 : 10;
      const c = { name, slug: "example", canonicalId: "A", legalities: hero.legalities };
      const identity = { printed_name: name, printed_pitch: null, layout_position: position };
      const printings = {
        schemaVersion: 1,
        game: "flesh-and-blood",
        catalogSha256: "same",
        printingsByCanonicalId: { A: [{ collectorNumber: num, rarity: "R" }] },
      };
      const data = { ...catalog(c), provenance: { sha256: "same" } };
      const picks = selectFormatChecks(data, { slugs: [c.slug], printings });
      const lookup = async (url: URL) => {
        const result = hit(flip ? { ...c, name: "Min, Genius" } : c, "hero");
        if (url.pathname.endsWith("/advanced-search/")) {
          if (url.searchParams.get("q") === name && kind === "partial")
            return { ...search, next: "unread" };
          if (url.searchParams.get("q") === name && kind === "greek")
            return { count: 0, next: null, results: [] };
          return { count: 1, next: null, results: [{ ...result, print_id }] };
        }
        const record = details("hero", c);
        const row = record.results[0];
        return {
          count: 1,
          results: [
            {
              ...row,
              cores: [
                {
                  layout_position: position,
                  pitch: "",
                  name: kind === "title" ? "Pitch Surgical Gloves" : name,
                },
              ],
              card_prints: [
                {
                  print_id,
                  print_language: "en",
                  is_published: true,
                  faces:
                    kind === "greek"
                      ? [identity, { ...identity, layout_position: 20 }]
                      : [identity],
                },
              ],
            },
          ],
        };
      };
      const report = await auditFormats(picks, dir, { day, request: lookup });
      expect(report.failures).toEqual([]);
      expect(report.entries[0].printing).toEqual({
        id: print_id,
        position,
        ...(kind === "title" ? { coreName: "Pitch Surgical Gloves" } : {}),
      });
      expect(await auditFormats(picks, dir)).toEqual(report);
      const changed = selectFormatChecks(data, {
        slugs: [c.slug],
        printings: {
          ...printings,
          printingsByCanonicalId: { A: [{ collectorNumber: "ABC001", rarity: "R" }] },
        },
      });
      expect((await auditFormats(changed, dir)).checked).toBe(0);
      expect(() =>
        selectFormatChecks(data, {
          slugs: [c.slug],
          printings: { ...printings, catalogSha256: "other" },
        }),
      ).toThrow(/revision/);
    },
  );

  it("keeps historical evidence for replay but rejects it for a live refresh", async () => {
    await auditFormats(both, dir, { day, request });
    const fresh = await auditFormats(both, dir, { day: "2026-12-21", request });
    expect(fresh.checked).toBe(0);
    expect(fresh.failures[0]?.problem).toContain("Stale");
    const file = join(dir, blue.slug + ".json");
    await writeFile(file, (await readFile(file, "utf8")).replace('"pitch":"3"', '"pitch":"1"'));
    expect((await auditFormats(both, dir)).failures[0]?.problem).toContain("pitch mismatch");
  });
  it.each([
    ["ambiguous", { count: 2, next: null, results: [hit(blue, "one"), hit(blue, "two")] }],
    ["partial page", { ...search, next: "unread" }],
    ["missing pitch", { count: 1, next: null, results: [hit(red, "r")] }],
    ["unsafe id", { count: 1, next: null, results: [hit(blue, "../a")] }],
  ])("refuses an %s search result", async (_, result) => {
    const report = await auditFormats(both.slice(0, 1), dir, { day, request: async () => result });
    expect(report.checked).toBe(0);
    expect(report.failures.map((e) => e.slug)).toEqual([blue.slug]);
  });
  it.each(["wrong id", "other pitch", "missing format", "unknown legality"])(
    "refuses details with %s",
    async (problem) => {
      const data = details(
        problem === "wrong id" ? "another" : "b",
        problem === "other pitch" ? red : blue,
      );
      const policy = data.results[0].card_legality;
      if (problem === "missing format") Reflect.deleteProperty(policy, "Living Legend");
      if (problem === "unknown legality") policy.Blitz.legality = "pending";
      const report = await auditFormats(both.slice(0, 1), dir, {
        day,
        request: async (url) => (url.pathname.endsWith("/advanced-search/") ? search : data),
      });
      expect(report.failures.map((e) => e.slug)).toEqual([blue.slug]);
      expect(report.checked).toBe(0);
    },
  );
});
