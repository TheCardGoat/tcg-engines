import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { gameplayReferenceFromSnapshot, gameplaySets } from "../src/gameplay-reference.ts";

function card(set: string, overrides = {}) {
  return {
    id: `${set.toLowerCase()}-001`,
    collectorNumber: 1,
    name: "Official Unit",
    subtitle: "First",
    publicCode: `${set}-001/001`,
    set: { value: { id: set, label: set } },
    cardType: { type: [{ id: "unit", label: "Unit" }] },
    rarity: { value: { id: "common", label: "Common" } },
    domain: { values: [] },
    cardImage: {
      url: "https://cmsassets.rgpub.io/sanity/images/source/abcdefabcdefabcdefabcdefabcdefabcdefabcd-744x1039.png",
    },
    orientation: "portrait",
    illustrator: { values: [] },
    might: { value: { id: 2, label: "2" } },
    ...overrides,
  };
}
function payload() {
  const cards = gameplaySets.map((id) => card(id));
  return {
    sets: gameplaySets.map((id) => ({ id, name: id, collectorNumberMax: 1 })),
    cards,
    reportedTotal: cards.length,
  };
}
function snapshot(data: ReturnType<typeof payload>) {
  return {
    schemaVersion: 1,
    source: "riot-card-gallery",
    sourceUrl: "https://playriftbound.com/en-us/card-gallery/",
    locale: "en-US",
    fetchedAt: "2026-10-26T16:11:59.992Z",
    sha256: createHash("sha256").update(JSON.stringify(data)).digest("hex"),
    payload: data,
  };
}
describe("gameplay reference ingestion", () => {
  it("preserves both Unit and Gear from official image metadata", () => {
    const data = payload();
    data.cards[0] = card("OGN", {
      cardImage: {
        url: "https://cmsassets.rgpub.io/card.png",
        accessibilityText: "Riftbound Unit, Gear: Official Unit. Printed text.",
      },
    });
    const result = gameplayReferenceFromSnapshot(snapshot(data));
    expect(result.cards[0]).toMatchObject({ kind: "unit", kinds: ["unit", "gear"] });
    expect(result.cards[1].kinds).toBeUndefined();
  });
  it("does not merge a conflicting single-type accessibility label", () => {
    const data = payload();
    data.cards[0] = card("OGN", {
      cardImage: {
        url: "https://cmsassets.rgpub.io/card.png",
        accessibilityText: "Riftbound Spell: Official Unit. Printed text.",
      },
    });
    const result = gameplayReferenceFromSnapshot(snapshot(data));
    expect(result.cards[0].kind).toBe("unit");
    expect(result.cards[0].kinds).toBeUndefined();
  });
  it("preserves source checksum, selected sets, and full card identity", () => {
    const input = snapshot(payload());
    const result = gameplayReferenceFromSnapshot(input);
    expect(result.cards.map((card) => card.name)).toEqual(
      gameplaySets.map(() => "Official Unit, First"),
    );
    expect(result.provenance.sha256).toBe(input.sha256);
    expect(result.subtitles).toEqual(
      Object.fromEntries(gameplaySets.map((set) => [`${set.toLowerCase()}-001`, "First"])),
    );
    expect(result.provenance.selectedSets).toEqual([...gameplaySets]);
    expect(result.cards.every((card) => card.behavior === undefined)).toBe(true);
  });
  it("preserves equipment tags and Might Bonus separately from Might", () => {
    const data = payload();
    data.cards[2] = card("SFD", {
      cardType: { type: [{ id: "gear", label: "Gear" }] },
      tags: { tags: ["Equipment"] },
      mightBonus: { value: { id: 3, label: "+3" } },
      text: { richText: { type: "html", body: "<p>[Equip] :rb_rune_order:</p>" } },
      effect: { richText: { type: "html", body: "<p>[Assault 2]</p>" } },
    });
    expect(
      gameplayReferenceFromSnapshot(snapshot(data)).cards.find((card) => card.id === "sfd-001"),
    ).toMatchObject({
      kind: "gear",
      tags: ["Equipment"],
      might: 2,
      mightBonus: 3,
      rulesText: "[Equip] :rb_rune_order:",
      effectText: "[Assault 2]",
    });
  });
  it("rejects tampering before selecting a subset", () => {
    const input = snapshot(payload());
    input.payload.reportedTotal++;
    expect(() => gameplayReferenceFromSnapshot(input)).toThrow("checksum mismatch");
  });
  it("requires all selected sets and every declared base number within each set", () => {
    const missingSet = payload();
    missingSet.sets.pop();
    expect(() => gameplayReferenceFromSnapshot(snapshot(missingSet))).toThrow(
      "missing required set RAD",
    );
    const missingCard = payload();
    missingCard.sets[0].collectorNumberMax = 2;
    missingCard.cards[0].publicCode = "OGN-001/002";
    expect(() => gameplayReferenceFromSnapshot(snapshot(missingCard))).toThrow(
      "missing base collector numbers 2",
    );
  });

  it("does not turn staged Legacy previews into playable cards", () => {
    const data = payload();
    const staged = {
      ...data,
      announcedSets: [{ id: "LGC", name: "Legacy", collectorNumberMax: 239 }],
      previewCards: [
        card("LGC", { id: "lgc-041-239", publicCode: "LGC-041/239", collectorNumber: 41 }),
      ],
      reportedTotal: data.reportedTotal + 1,
    };
    expect(gameplayReferenceFromSnapshot(snapshot(staged)).cards).toEqual(
      gameplayReferenceFromSnapshot(snapshot(data)).cards,
    );
  });
  it("fails on malformed selected cards while ignoring out-of-scope set records", () => {
    const otherSet = payload();
    otherSet.cards.push(card("FUTURE", { cardType: { type: [] } }));
    expect(gameplayReferenceFromSnapshot(snapshot(otherSet)).cards).toHaveLength(6);
    const malformed = payload();
    malformed.cards[0].cardType.type = [];
    expect(() => gameplayReferenceFromSnapshot(snapshot(malformed))).toThrow(
      "at least one type required",
    );
  });
});

describe("later-set reference integrity", () => {
  function accessory(id = "unl-t08", name = "XP Tracker") {
    return card("UNL", {
      id,
      name,
      publicCode: id === "unl-t08" ? "UNL-T08" : "UNL-T04",
      cardType: { type: [], superType: [{ id: "token", label: "Token" }] },
    });
  }
  it("excludes only reviewed accessories and records them in provenance", () => {
    const data = payload();
    data.cards.push(accessory("unl-t04", "Buff"), accessory());
    const result = gameplayReferenceFromSnapshot(snapshot(data));
    expect(result.cards).toHaveLength(6);
    expect(result.provenance.excludedRecords.map((entry) => entry.id)).toEqual([
      "unl-t04",
      "unl-t08",
    ]);
    expect(result.provenance.sha256).toBe(snapshot(data).sha256);
  });
  it("requires review when an accessory ID becomes a playable card or changes identity", () => {
    for (const changed of [
      accessory("unl-t08", "New Card"),
      { ...accessory(), cardType: { type: [{ id: "unit", label: "Unit" }] } },
      {
        ...accessory(),
        cardImage: {
          ...accessory().cardImage,
          accessibilityText: "Riftbound Unit: XP Tracker. Rules text.",
        },
      },
    ]) {
      const data = payload();
      data.cards.push(changed);
      expect(() => gameplayReferenceFromSnapshot(snapshot(data))).toThrow();
    }
  });
  it("does not hide an unknown missing type in a later set", () => {
    const data = payload();
    data.cards[3].cardType.type = [];
    expect(() => gameplayReferenceFromSnapshot(snapshot(data))).toThrow(
      "at least one type required",
    );
  });
  it("accepts Riot's explicit accessibility type without inventing a card type", () => {
    const data = payload();
    data.cards[5] = card("RAD", {
      cardType: { type: [] },
      cardImage: {
        ...data.cards[5].cardImage,
        accessibilityText: "Riftbound Unit: Official Unit. A rules sentence.",
      },
    });
    expect(
      gameplayReferenceFromSnapshot(snapshot(data)).cards.find((card) => card.id === "rad-001")
        ?.kind,
    ).toBe("unit");
  });
});
