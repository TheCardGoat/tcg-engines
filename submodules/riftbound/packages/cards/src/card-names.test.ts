import { describe, expect, it } from "vitest";
import { getRiftboundCardName } from "./card-names.ts";
import { allRiftboundCards } from "./index.ts";
import { getGameplayCard, getGameplayCardName, gameplayCards } from "./gameplay/index.ts";
import { resolveRiftboundCardText } from "./localization.ts";

describe("qualified Riftbound display names", () => {
  it.each([
    ["ogs-023-024", "Garen, Might of Demacia, Starter"],
    ["ogs-007-024", "Garen, Rugged"],
    ["ogs-013-024", "Garen, Commander"],
    ["ogn-066a-298", "Ahri, Alluring"],
    ["ogn-269-298", "Sett, The Boss"],
    ["rad-141-167", "Ziggs, Hexplosives Expert"],
    ["ven-192-star-166", "Nasus, Curator of the Sands"],
  ])("uses the full identity for %s in catalog and gameplay displays", (id, expected) => {
    expect(getRiftboundCardName(id)).toBe(expected);
    expect(getGameplayCardName(id)).toBe(expected);
    expect(getRiftboundCardName(id, expected)).toBe(expected);
  });

  it("qualifies every legend and keeps alternate printings consistent", () => {
    for (const card of allRiftboundCards.filter((card) => card.cardType.includes("legend"))) {
      const name = getRiftboundCardName(card.canonicalId);
      expect(name, card.canonicalId).toContain(`, ${card.name}`);
      expect(getGameplayCardName(card.canonicalId), card.canonicalId).toBe(name);
      for (const printing of card.printings) expect(getRiftboundCardName(printing.id)).toBe(name);
    }
  });

  it("keeps display subtitles aligned with every imported champion printing", () => {
    for (const card of gameplayCards.filter((card) => card.champion && card.kind === "unit")) {
      expect(getRiftboundCardName(card.id), card.id).toBe(card.name);
    }
  });

  it("keeps champion identity and variant in translated legends", () => {
    const text = resolveRiftboundCardText("ogs-023-024", "pt-BR", {
      name: "Might of Demacia, Starter",
    });
    expect(text.name).toMatch(/^Garen, .+, Starter$/);
    expect(text.name).not.toContain("Might of Demacia");
  });

  it("keeps source data, ordinary card names, and unknown fallbacks intact", () => {
    expect(getGameplayCard("ogs-023-024").name).toBe("Might of Demacia, Starter");
    expect(allRiftboundCards.find((card) => card.canonicalId === "ogs-023-024")?.name).toBe(
      "Might of Demacia",
    );
    expect(getRiftboundCardName("ogn-280-298")).toBe("Grove of the God-Willow");
    expect(getRiftboundCardName("unknown", "Custom card")).toBe("Custom card");
  });
});
