import type { SwuCard } from "@tcg/star-wars-unlimited-types";
import { describe, it, expect } from "vite-plus/test";
import { allCards, getCardBySetCode, getSwuPrintingInfo, swuCardLegality } from "./index.ts";
import { sets } from "./data/sets.ts";

describe("SWU released sets and printings", () => {
  it.each([
    ["HMW", 272, 5, 954],
    ["IC27", 194, 2, 568],
  ] as const)(
    "indexes all collector numbers and variants for %s",
    (code, numbers, tokens, printings) => {
      expect(sets[code.toLowerCase()].code).toBe(code);
      const cards = allCards.filter((c) => c.setId?.set === code);
      expect(cards.filter((c) => c.types.includes("token"))).toHaveLength(tokens);
      expect(cards).toHaveLength(numbers + tokens);
      expect(cards.flatMap((c) => c.printings)).toHaveLength(printings);
      for (let n = 1; n <= numbers; n++) {
        const id = code + "_" + String(n).padStart(3, "0");
        const card = getCardBySetCode(id);
        expect(card.setId).toEqual({ set: code, number: n });
        expect(getSwuPrintingInfo(id)?.canonicalId).toBe(card.canonicalId);
      }
    },
  );
  it("CR 3.2 and 9.2.2 use the base location as a trait, preserving reprint legality", () => {
    const bases = allCards.filter((c) => c.cardType === "base");
    expect(bases.length).toBeGreaterThan(100);
    for (const card of bases) {
      expect(card.traits?.length, card.id).toBeGreaterThan(0);
      expect(card.subtitle, card.id).toBeUndefined();
    }
    for (const key of ["JTL_030", "HMW_032", "IC27_012"]) {
      const base = getCardBySetCode(key);
      expect(base.canonicalId).toBe("mos-eisley");
      expect(base.traits).toEqual(["tatooine"]);
    }
    expect(getCardBySetCode("JTL_019").traits).toEqual(["cloud city"]);
    for (const [oldKey, newKey] of [
      ["SOR_024", "IC27_010"],
      ["TWI_026", "IC27_011"],
    ] as const) {
      expect(getCardBySetCode(newKey).canonicalId).toBe(getCardBySetCode(oldKey).canonicalId);
      expect(swuCardLegality(oldKey, "premier")).toBe("legal");
    }
  });

  it("shares the same rules across equivalent older and current printings", () => {
    const current = (card: SwuCard) => card.setId?.set === "HMW" || card.setId?.set === "IC27";
    const byName = new Map(
      allCards
        .filter((c) => current(c) && !c.types.includes("token"))
        .map((c) => [c.canonicalId, c]),
    );
    const rules = (card: SwuCard) => ({
      title: card.title,
      subtitle: card.subtitle,
      types: card.types,
      cost: card.cost,
      power: card.power,
      hp: card.hp,
      arena: card.arena,
      upgradePower: card.upgradePower,
      upgradeHp: card.upgradeHp,
      unique: card.unique,
      traits: [...(card.traits ?? [])].sort(),
      aspects: [...(card.aspects ?? [])].sort(),
      keywords: card.keywords ?? [],
      abilities: card.abilities?.map(({ text: _label, ...rule }) => rule) ?? [],
    });
    let checked = 0;
    for (const card of allCards) {
      if (current(card) || card.types.includes("token")) continue;
      const edition = byName.get(card.canonicalId);
      if (!edition) continue;
      expect(rules(card), card.id + " vs " + edition.id).toEqual(rules(edition));
      checked++;
    }
    expect(checked).toBe(105);
  });
  it("CR 3.7.5–6 sets the modifiers on every Experience and Shield token", () => {
    for (const [name, modifier] of [
      ["Experience", 1],
      ["Shield", 0],
    ] as const) {
      const tokens = allCards.filter((c) => c.title === name && c.types.includes("token"));
      expect(tokens.length).toBeGreaterThan(6);
      for (const token of tokens)
        expect(token, token.id).toMatchObject({
          cardType: "upgrade",
          upgradePower: modifier,
          upgradeHp: modifier,
        });
    }
  });
  it("uses the publisher HP for both standard Eta-2 Light Interceptor printings", () => {
    for (const code of ["IC27_192", "TWI_244"]) {
      expect(getCardBySetCode(code)).toMatchObject({
        title: "Eta-2 Light Interceptor",
        power: 3,
        hp: 4,
      });
    }
  });
  it("uses a single owner and the correct front for every printing", () => {
    const seen = new Set<string>();
    for (const card of allCards) {
      for (const p of card.printings) {
        expect(seen.has(p.id), p.id).toBe(false);
        seen.add(p.id);
        expect(getSwuPrintingInfo(p.id)?.imageUrl).toBe(p.imageUrl);
      }
    }
  });
  it("keeps the two leader identities and the deployed arena", () => {
    const leader = getCardBySetCode("HMW_004");
    expect(leader.title).toBe("Grand Moff Tarkin");
    expect(leader.backSideTitle).toBe("The Death Star");
    expect(leader.backSideSubtitle).toBe("Icon of Tyranny");
    expect(leader.arena).toBe("space");
  });
  it("does not grant a conditional keyword to its source at setup", () => {
    const unit = getCardBySetCode("HMW_090");
    expect(unit.text).toContain("gains Grit");
    expect(unit.keywords ?? []).not.toContain("grit");
  });
});

describe("SWU CR 9.2.2 constructed legality", () => {
  it.each(["ASH_011", "ASH_052", "ASH_079", "ASH_248", "SEC_179"])(
    "applies the Premier suspension to every treatment of %s",
    (key) => {
      const card = getCardBySetCode(key);
      for (const id of [card.id, ...card.printings.map((p) => p.id)]) {
        expect(swuCardLegality(id, "premier")).toBe("suspended");
        expect(swuCardLegality(id, "eternal")).toBe("legal");
      }
    },
  );
  it("keeps Data Vault suspended only in Eternal", () => {
    expect(swuCardLegality("JTL_024", "eternal")).toBe("suspended");
    expect(swuCardLegality("JTL_024", "premier")).toBe("legal");
  });
  it("includes reprints and distinguishes old sets, token upgrades and unknown IDs", () => {
    expect(swuCardLegality("SOR_001", "premier")).toBe("rotated");
    expect(swuCardLegality("SOR_001", "eternal")).toBe("legal");
    expect(swuCardLegality("IC27_027", "premier")).toBe("legal");
    expect(swuCardLegality("SOR_039", "premier")).toBe("legal");
    expect(swuCardLegality("7816991190", "eternal")).toBe("token");
    expect(swuCardLegality("HMW_999", "premier")).toBe("unknown");
  });
});
