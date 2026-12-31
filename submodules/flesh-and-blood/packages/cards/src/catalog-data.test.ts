import { describe, expect, it } from "vitest";

describe("lightweight catalog data export", () => {
  it("loads card metadata without exposing physical printings", async () => {
    const { fleshAndBloodCardData } = await import("@tcg/flesh-and-blood-cards/catalog-data");
    const snatch = fleshAndBloodCardData.cards.find((card) => card.slug === "snatch-red");

    expect(snatch?.name).toBe("Snatch");
    expect(snatch).not.toHaveProperty("printings");
    expect(snatch).not.toHaveProperty("pitch");
    expect(snatch).not.toHaveProperty("power");
    expect(snatch).not.toHaveProperty("types");
    expect(snatch).not.toHaveProperty("cardKeywords");
    expect(snatch).not.toHaveProperty("abilitiesAndEffects");
    expect(fleshAndBloodCardData.cards).toHaveLength(5_418);
    expect(fleshAndBloodCardData.provenance?.sourceRef).toBe("outbreak");
    expect(fleshAndBloodCardData.provenance?.sourceVersion).toBe(
      "f30ed316a87721f16cdbf6c4dda539290d362f2d",
    );
    expect(fleshAndBloodCardData.sets.map((set) => set.id)).toContain("IAR");
    expect(
      [
        "mgHQCcNt99TTCMcGGwK9h",
        "ttmGFLLWpcGcbwNDHNKfQ",
        "J97rQmTfP6zTBJBbmzBJj",
        "98CqQctT9798DjgnBQ6Fg",
        "HCbMWLPPRCr77JGmQqr6z",
        "qj8gCTQCrJgFc9HkbcJ8r",
      ].every((canonicalId) =>
        fleshAndBloodCardData.cards.some((card) => card.canonicalId === canonicalId),
      ),
    ).toBe(true);
  });

  it("drops the old Blitz list without admitting cards ineligible for the format", async () => {
    const { fleshAndBloodCardData } = await import("@tcg/flesh-and-blood-cards/catalog-data");
    const flags = fleshAndBloodCardData.cards.map((row) => row.legalities?.blitz);
    expect(
      flags.filter((entry) => entry?.banned || entry?.livingLegend || entry?.suspended),
    ).toEqual([]);
    expect(flags.filter((entry) => entry?.legal === false)).toHaveLength(230);
  });

  it("exposes the announced products without permitting early registration", async () => {
    const { fleshAndBloodCardData } = await import("@tcg/flesh-and-blood-cards/catalog-data");
    const dates = new Map(fleshAndBloodCardData.sets.map((set) => [set.id, set.releaseDate]));
    expect(dates.get("AMG")).toBe("2027-02-05T00:00:00.000Z");
    expect(dates.get("OBK")).toBe("2027-02-12T00:00:00.000Z");
    expect(dates.get("MPB")).toBe("2027-04-02T00:00:00.000Z");
    const cards = new Map(fleshAndBloodCardData.cards.map((row) => [row.slug, row]));
    for (const slug of [
      "min-genius",
      "min-mad",
      "unstable-plasma-pistol",
      "back-alley-bloodbank-red",
      "babaza-bloodbeat-heartfather",
      "mortimer-living-virus",
      "01-first-cogwarden",
    ]) {
      const record = cards.get(slug);
      expect(record, slug).toBeDefined();
      for (const format of ["blitz", "cc", "silverAge", "commoner", "ll"] as const) {
        expect(record?.legalities?.[format]?.legal, slug + " " + format).toBe(false);
      }
    }
    expect(cards.get("rhinar")?.name).toBe("Rhinar");
    expect(cards.get("rhinar")?.legalities?.blitz?.legal).not.toBe(false);
  });

  it("preserves the Silver Age bench and the October 26 and December 7 format changes", async () => {
    const { fleshAndBloodCardData } = await import("@tcg/flesh-and-blood-cards/catalog-data");
    type SparseLegalities = NonNullable<(typeof fleshAndBloodCardData.cards)[number]["legalities"]>;
    // https://fabtcg.com/articles/scheduled-banned-and-restricted-announcement-26-10-26/
    // https://fabtcg.com/articles/scheduled-banned-and-restricted-announcement-30-11-26/
    const allMatch = (name: string, match: (legalities: SparseLegalities) => boolean): boolean => {
      const cards = fleshAndBloodCardData.cards.filter((card) => card.name === name);
      return cards.length > 0 && cards.every((card) => match(card.legalities ?? {}));
    };
    const bannedIn = (format: keyof SparseLegalities) => (legalities: SparseLegalities) =>
      legalities[format]?.banned === true;

    expect(allMatch("Brand with Cinderclaw", (flags) => !bannedIn("cc")(flags))).toBe(true);

    for (const name of [
      "Beaten Trackers",
      "Bittering Thorns",
      "Flying Kick",
      "Decimator Great Axe",
      "Mask of Many Faces",
      "Harmonized Kodachi",
      "Lightning Press",
      "Sigil of Suffering",
      "Snapback",
    ]) {
      expect(allMatch(name, bannedIn("silverAge"))).toBe(true);
    }
    for (const name of [
      "Absorb in Aether",
      "Beckoning Haunt",
      "Deathly Delight",
      "Flourish",
      "Pulping",
      "Honing Hood",
      "Vantom Wraith",
      "Ira, Crimson Haze",
      "Kano",
      "Kayo",
    ]) {
      expect(allMatch(name, (flags) => !bannedIn("silverAge")(flags))).toBe(true);
    }
    for (const name of ["Traverse the Universe", "Ripple Away", "Decimator Great Axe"]) {
      expect(allMatch(name, bannedIn("cc"))).toBe(true);
    }
    for (const name of [
      "Entwine Lightning",
      "Orb-Weaver Spinneret",
      "Bonds of Ancestry",
      "Plunder Run",
      "Reaping Blade",
      "Wrath of Retribution",
      "Chart the High Seas",
      "Plume of Evergrowth",
    ]) {
      expect(allMatch(name, (flags) => !bannedIn("cc")(flags))).toBe(true);
    }
    for (const [slug, bannedColors] of [
      ["run-through", ["yellow", "blue"]],
      ["sirens-of-safe-harbor", ["yellow", "blue"]],
      ["emeritus-scolding", ["red", "blue"]],
      ["plunder-run", ["red", "blue"]],
      ["nimby", ["red", "yellow"]],
      ["bonds-of-ancestry", ["red", "yellow"]],
      ["electromagnetic-somersault", ["red", "yellow"]],
    ] as const) {
      for (const color of ["red", "yellow", "blue"]) {
        const card = fleshAndBloodCardData.cards.find((row) => row.slug === `${slug}-${color}`);
        expect(card, `${slug}-${color}`).toBeDefined();
        expect(card?.legalities?.silverAge?.banned === true, card?.slug).toBe(
          bannedColors.some((banned) => banned === color),
        );
      }
    }
    for (const name of ["Briar", "Oldhim", "Oscilio", "Chane"]) {
      expect(allMatch(name, (legalities) => legalities.silverAge?.legal === false)).toBe(true);
      expect(allMatch(name, (flags) => !bannedIn("silverAge")(flags))).toBe(true);
    }
  });
});
