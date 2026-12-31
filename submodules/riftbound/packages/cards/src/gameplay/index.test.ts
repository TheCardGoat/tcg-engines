import { describe, expect, it } from "vitest";
import { officialGameplayCards } from "./official.ts";
import { gameplayMetadataCorrections } from "./corrections.ts";
import {
  gameplayCards,
  gameplayCardsById,
  gameplayProvenance,
  implementedCards,
  unsupportedCards,
  ruleTokens,
  ruleTokenProvenance,
  canonicalCards,
} from "./index.ts";

describe("executable Riftbound catalog", () => {
  it("preserves both official Porobot types", () => {
    expect(officialGameplayCards.find((card) => card.id === "ven-058-166")?.kind).toBe("unit");
    expect(gameplayCardsById.get("ven-058-166")).toMatchObject({
      kind: "unit",
      kinds: ["unit", "gear"],
      might: 2,
    });
    expect(officialGameplayCards.find((card) => card.id === "ven-058-166")?.kinds).toEqual([
      "unit",
      "gear",
    ]);
    for (const card of gameplayCards) {
      const kinds = card.kinds ?? [card.kind];
      expect(new Set(kinds).size, card.id).toBe(kinds.length);
      expect(kinds.length, card.id).toBeGreaterThan(0);
    }
  });
  it("implements Restorationist's printed unit type and Mordekaiser's alternate printing", () => {
    expect(gameplayCardsById.get("rad-120-167")).toMatchObject({
      kind: "unit",
      tags: ["Piltover"],
      might: 2,
    });
    expect(officialGameplayCards.find((card) => card.id === "rad-120-167")).toMatchObject({
      kind: "gear",
      tags: ["Device"],
    });
    expect(gameplayCardsById.get("rad-170-167")?.behavior).toEqual(
      gameplayCardsById.get("rad-143-167")?.behavior,
    );
  });
  it("implements Anvil as printed Fury gear while retaining the imported discrepancy", () => {
    expect(gameplayCardsById.get("rad-012-167")).toMatchObject({
      kind: "gear",
      domains: ["fury"],
      cost: { energy: 1, power: 0, domains: ["fury"] },
      behavior: {
        activated: [{ exhaust: true, cost: { energy: 2, power: 1, domains: ["fury"] } }],
      },
    });
    expect(officialGameplayCards.find((card) => card.id === "rad-012-167")).toMatchObject({
      kind: "unit",
      domains: ["fury"],
    });
  });
  it("preserves the Disarm cards' printed types, domains, and tags without rewriting imported evidence", () => {
    expect(gameplayCardsById.get("rad-055-167")?.tags).toEqual(["Piltover", "Mech"]);
    expect(gameplayCardsById.get("rad-054-167")?.tags).toEqual(["Bandle City", "Yordle"]);
    expect(gameplayCardsById.get("rad-093-167")).toMatchObject({
      domains: ["chaos"],
      cost: { energy: 4, power: 0, domains: ["chaos"] },
      tags: ["Bandle City", "Yordle"],
    });
    expect(officialGameplayCards.find((card) => card.id === "rad-093-167")?.domains).toEqual([
      "chaos",
    ]);
    expect(gameplayCardsById.get("rad-097-167")).toMatchObject({
      kind: "unit",
      tags: ["Bilgewater"],
      might: 1,
    });
    expect(officialGameplayCards.find((card) => card.id === "rad-097-167")?.kind).toBe("spell");
  });
  it("uses Command: Attack's printed spell type while preserving the incorrect gallery type", () => {
    expect(officialGameplayCards.find((card) => card.id === "rad-033-167")?.kind).toBe("gear");
    expect(gameplayCardsById.get("rad-033-167")).toMatchObject({ kind: "spell", tags: [] });
    expect(gameplayMetadataCorrections["rad-033-167"].sourceUrl).toContain(
      "b025756992e22af480902e13b01e25acbc747221",
    );
  });
  it.each([
    ["rad-113-167", ["Bilgewater", "Dragon"]],
    ["rad-115-167", ["Bilgewater"]],
    ["ven-086-166", ["Gangplank", "Bilgewater", "Pirate"]],
    ["ven-181-166", ["Gangplank", "Bilgewater", "Pirate"]],
  ] as const)("retains printed tags from the official Radiance image for %s", (id, tags) => {
    expect(gameplayCardsById.get(id)?.tags).toEqual(tags);
    expect(officialGameplayCards.find((card) => card.id === id)?.tags).not.toEqual(tags);
    expect(gameplayMetadataCorrections[id].sourceUrl).toContain(
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/",
    );
  });
  it("assigns every official printing to exactly one canonical card", () => {
    const byId = new Map(officialGameplayCards.map((card) => [card.id, card]));
    const names = new Set<string>();
    const printings = new Set<string>();
    for (const definition of canonicalCards) {
      const canonical = byId.get(definition.id);
      expect(canonical, definition.id).toBeDefined();
      expect(names.has(canonical!.name), canonical!.name).toBe(false);
      names.add(canonical!.name);
      expect(definition.printings).toContain(definition.id);
      for (const id of definition.printings) {
        expect(printings.has(id), id).toBe(false);
        printings.add(id);
        expect(byId.get(id)?.name, id).toBe(canonical!.name);
        expect(gameplayCardsById.get(id)?.behavior, id).toEqual(
          gameplayCardsById.get(definition.id)?.behavior,
        );
      }
    }
    expect(printings).toEqual(new Set(byId.keys()));
  });
  it("corrects Karma's champion tag using the official image without rewriting imported evidence", () => {
    expect(officialGameplayCards.find((card) => card.id === "ogn-235-298")?.tags).toEqual([
      "Vi",
      "Ionia",
    ]);
    expect(gameplayCardsById.get("ogn-235-298")?.tags).toEqual(["Karma", "Ionia"]);
    expect(gameplayMetadataCorrections["ogn-235-298"].sourceUrl).toMatch(
      /^https:\/\/cmsassets.rgpub.io\//,
    );
  });
  it("uses printed Radiance traits while preserving the imported disagreements", () => {
    for (const id of ["rad-003-167", "rad-004-167", "rad-006-167", "rad-009-167", "rad-016-167"]) {
      expect(gameplayCardsById.get(id)?.domains).toEqual(["fury"]);
      expect(gameplayCardsById.get(id)?.cost.domains).toEqual(["fury"]);
      if (id === "rad-004-167") expect(gameplayMetadataCorrections[id]).toBeUndefined();
      else
        expect(gameplayMetadataCorrections[id].sourceUrl).toMatch(
          /^https:\/\/cmsassets.rgpub.io\//,
        );
    }
    expect(gameplayCardsById.get("rad-012-167")).toMatchObject({
      kind: "gear",
      domains: ["fury"],
      cost: { energy: 1, power: 0, domains: ["fury"] },
    });
    expect(gameplayMetadataCorrections["rad-012-167"].sourceUrl).toMatch(
      /^https:\/\/cmsassets.rgpub.io\//,
    );
    expect(gameplayCardsById.get("rad-016-167")).toMatchObject({
      kind: "unit",
      might: 4,
      tags: ["Shurima"],
    });
    expect(gameplayCardsById.get("rad-003-167")?.tags).toEqual(["Bilgewater"]);
    expect(gameplayCardsById.get("rad-005-167")?.tags).toEqual(["Shadow Isles", "Spirit"]);
    expect(gameplayCardsById.get("rad-008-167")?.tags).toEqual(["Demacia", "Yordle"]);
    expect(gameplayCardsById.get("rad-009-167")?.tags).toEqual(["Bandle City", "Yordle", "Mech"]);
    expect(officialGameplayCards.find((c) => c.id === "rad-012-167")?.kind).toBe("unit");
    expect(officialGameplayCards.find((c) => c.id === "rad-016-167")?.kind).toBe("spell");
    expect(officialGameplayCards.find((c) => c.id === "rad-004-167")?.cost.domains).toEqual([
      "fury",
    ]);
  });
  it("keeps the corrected domains and Kai'Sa stat tied to the official source", () => {
    for (const [domain, numbers] of [
      ["fury", ["001", "004", "012", "016", "017"]],
      ["calm", ["024"]],
      ["mind", ["067"]],
      ["body", ["073", "081"]],
      ["chaos", ["093", "102", "106", "108", "111"]],
    ] as const) {
      for (const number of numbers) {
        const id = "rad-" + number + "-167";
        const source = officialGameplayCards.find((c) => c.id === id);
        expect(source?.domains, id).toEqual([domain]);
        expect(gameplayCardsById.get(id)?.cost, id).toEqual(source?.cost);
        expect(gameplayMetadataCorrections[id]?.domains, id).toBeUndefined();
      }
    }
    expect(gameplayCardsById.get("rad-sp4-005")?.might).toBe(5);
    expect(gameplayMetadataCorrections["rad-sp4-005"]).toBeUndefined();
  });
  it("retains official provenance and a complete six-set reference pool", () => {
    expect(gameplayProvenance.source).toBe("riot-card-gallery");
    expect(gameplayProvenance.selectedSets).toEqual(["OGN", "OGS", "SFD", "UNL", "VEN", "RAD"]);
    expect(gameplayProvenance.sha256).toMatch(/^[a-f0-9]{64}$/);
    for (const [set, last] of [
      ["ogn", 298],
      ["ogs", 24],
      ["sfd", 221],
      ["unl", 219],
      ["ven", 166],
      ["rad", 167],
    ] as const) {
      for (let number = 1; number <= last; number++) {
        const id = `${set}-${String(number).padStart(3, "0")}-${String(last).padStart(3, "0")}`;
        expect(gameplayCardsById.has(id), id).toBe(true);
      }
    }
  });
  it("implements the complete Origins, Proving Grounds, and Spiritforged reference pool", () => {
    expect(
      implementedCards.filter((card) => card.id.startsWith("ogn-") || card.id.startsWith("ogs-")),
    ).toHaveLength(376);
    expect(officialGameplayCards).toHaveLength(1406);
    expect(gameplayCards).toHaveLength(1411);
    expect(implementedCards).toHaveLength(1411);
    expect(gameplayCardsById.get("rad-019-167")?.tags).toEqual(["Freljord"]);
    expect(gameplayCardsById.get("rad-033-167")?.kind).toBe("spell");
    expect(gameplayCardsById.get("rad-069-167")).toMatchObject({
      kind: "gear",
      domains: ["mind"],
      cost: { energy: 9, power: 2, domains: ["mind"] },
    });
    expect(gameplayCardsById.get("rad-026-167")).toMatchObject({
      domains: ["calm"],
      tags: ["Freljord"],
    });
    expect(gameplayCardsById.get("rad-156-167")).toMatchObject({
      domains: ["order"],
      tags: ["Jarvan IV"],
      cost: { energy: 2, power: 1, domains: [] },
    });
    expect(gameplayCardsById.get("rad-154-167")).toMatchObject({
      domains: ["chaos"],
      cost: { energy: 2, power: 0, domains: ["chaos"] },
    });
    expect(gameplayCardsById.get("rad-150-167")?.might).toBeUndefined();
    expect(gameplayCardsById.get("rad-150-167")?.mightBonus).toBe(3);
    expect(gameplayCardsById.get("rad-146-167")?.tags).toEqual(["Orianna"]);
    for (const id of ["rad-141-167", "rad-169-167"])
      expect(gameplayCardsById.get(id)?.tags).toEqual(["Ziggs"]);
    expect(gameplayCardsById.get("rad-136-167")).toMatchObject({ kind: "gear", tags: [] });
    for (const id of ["rad-137-167", "rad-137a-167"])
      expect(gameplayCardsById.get(id)?.tags).toContain("Spirit");

    expect(gameplayCardsById.get("rad-134-167")).toMatchObject({
      domains: ["order"],
      cost: { energy: 7, power: 1, domains: ["order"] },
    });
    expect(unsupportedCards).toHaveLength(0);
    expect(implementedCards.filter((card) => card.id.startsWith("sfd-"))).toHaveLength(288);
    expect(implementedCards.filter((card) => card.id.startsWith("ven-"))).toHaveLength(237);
    expect(unsupportedCards.every((card) => /^(unl|rad)-/.test(card.id))).toBe(true);
    expect(gameplayCardsById.get("sfd-059-221")?.behavior?.copyUnitTextOnAttach).toBe(true);
    expect(gameplayCardsById.get("sfd-161-221")).toMatchObject({
      kind: "gear",
      tags: ["Equipment"],
      mightBonus: 3,
    });
    expect(gameplayCardsById.get("ogn-269-298")?.behavior).toEqual(
      gameplayCardsById.get("ogn-310-star-298")?.behavior,
    );
    expect(implementedCards.length + unsupportedCards.length).toBe(gameplayCards.length);
    for (const definition of canonicalCards)
      for (const id of definition.printings) expect(gameplayCardsById.has(id), id).toBe(true);
  });
  it("preserves later-set evidence and never treats unknown rules as vanilla", () => {
    expect(gameplayProvenance.excludedRecords.map((entry) => entry.id)).toEqual([
      "unl-t04",
      "unl-t08",
    ]);
    expect(gameplayCardsById.has("unl-t04")).toBe(false);
    expect(gameplayCardsById.has("unl-t08")).toBe(false);
    expect(gameplayCardsById.get("rad-009-167")?.kind).toBe("unit");
    expect(gameplayCardsById.get("unl-147-219")?.behavior).toMatchObject({
      unitEntryBattlefield: "unl-t01",
      passive: "enemyUntargetable",
      unitAura: { other: true, might: 2 },
    });
    expect(gameplayCardsById.get("unl-t01")?.behavior).toMatchObject({
      unitsMoveHereFromAnywhere: true,
    });
    expect(gameplayCardsById.get("unl-195-219")?.behavior).toMatchObject({
      triggers: [{ event: "conquer", scope: "friendly", optional: true, exhaust: true }],
    });
    expect(gameplayCardsById.get("rad-167-167")?.behavior).toMatchObject({
      additionalLegendChoices: 3,
    });
    expect(gameplayCardsById.get("rad-069-167")?.behavior).toMatchObject({
      triggers: [{ event: "play" }, { event: "drawBatch" }],
    });
    expect(gameplayCardsById.get("unl-t06")?.behavior).toEqual({ effects: [] });
    for (const id of ["unl-185-219", "unl-228-219", "unl-228-star-219"])
      expect(gameplayCardsById.get(id)?.behavior).toEqual(
        gameplayCardsById.get("unl-185-219")?.behavior,
      );
    for (const set of ["ven", "rad"])
      for (const [index, domain] of ["fury", "calm", "mind", "body", "chaos", "order"].entries())
        expect(gameplayCardsById.get(`${set}-r0${index + 1}`)).toMatchObject({
          kind: "rune",
          domains: [domain],
          behavior: { effects: [] },
        });
  });
  it("adds rules-defined tokens without claiming gallery printing provenance", () => {
    expect(ruleTokens.map((token) => token.id)).toEqual([
      "token:sand-soldier",
      "token:mech",
      "token:tentacle",
      "token:shadow-clone",
      "token:bomb",
    ]);
    expect(ruleTokenProvenance.rulesVersion).toBe("2026-10-09");
    expect(ruleTokenProvenance.rules).toEqual({
      "token:sand-soldier": "187.3",
      "token:mech": "187.4",
      "token:tentacle": "187.10",
      "token:shadow-clone": "187.11",
      "token:bomb": "187.12",
    });
    for (const token of ruleTokens) {
      expect(officialGameplayCards.some((card) => card.id === token.id)).toBe(false);
      expect(gameplayCardsById.get(token.id)).toMatchObject({
        token: true,
        kind: token.id === "token:bomb" ? "gear" : "unit",
        domains: [],
        cost: { energy: 0, power: 0, domains: [] },
        behavior: { effects: [] },
        sourceUrl: ruleTokenProvenance.sourceUrl,
      });
    }
    expect(gameplayCardsById.get("token:shadow-clone")).toMatchObject({
      might: 0,
      tags: [],
      behavior: {
        triggers: [
          {
            event: "attack",
            optional: true,
            cardCosts: [{ type: "banish", from: "trash", kinds: ["unit"], amount: 1 }],
            effects: [{ type: "keyword", to: "self", keyword: "assault", amount: 4 }],
          },
        ],
      },
    });
    expect(gameplayCardsById.size).toBe(gameplayCards.length);
    expect(gameplayCardsById.get("token:sand-soldier")).toMatchObject({
      might: 2,
      tags: ["Shurima"],
    });
    expect(gameplayCardsById.get("token:mech")).toMatchObject({ might: 3, tags: ["Mech"] });
    expect(gameplayCardsById.get("token:tentacle")).toMatchObject({
      might: 1,
      tags: ["Bilgewater"],
    });
  });
  it("preserves champion subtitles and binds alternate arts to the same behavior", () => {
    expect(gameplayCardsById.get("ogn-039-298")?.name).toBe("Kai'Sa, Survivor");
    expect(gameplayCardsById.get("ogn-039a-298")?.behavior).toEqual(
      gameplayCardsById.get("ogn-039-298")?.behavior,
    );
    expect(gameplayCardsById.get("ogs-007-024")?.name).not.toBe(
      gameplayCardsById.get("ogs-013-024")?.name,
    );
  });
  it("defines all six basic rune domains even when gallery metadata omits them", () => {
    for (const [id, domain] of [
      ["007", "fury"],
      ["042", "calm"],
      ["089", "mind"],
      ["126", "body"],
      ["166", "chaos"],
      ["214", "order"],
    ]) {
      expect(gameplayCardsById.get(`ogn-${id}-298`)).toMatchObject({
        kind: "rune",
        domains: [domain],
        behavior: { effects: [] },
      });
    }
  });
});
