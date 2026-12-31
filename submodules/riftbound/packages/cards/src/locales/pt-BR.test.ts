import { describe, expect, it } from "vitest";
import { allRiftboundCards, riftboundPortugueseTranslations } from "../index.ts";
import { riftboundTranslations } from "../generated/riftbound-translations.ts";
import { canonicalCards, getPortugueseGameplayTranslation, ruleTokens } from "../gameplay/index.ts";

const quantities: Record<string, string> = {
  two: "2",
  three: "3",
  four: "4",
  five: "5",
  six: "6",
  seven: "7",
  eight: "8",
  nine: "9",
  ten: "10",
  eleven: "11",
  sixteen: "16",
  twice: "2",
  dois: "2",
  duas: "2",
  três: "3",
  quatro: "4",
  cinco: "5",
  seis: "6",
  sete: "7",
  oito: "8",
  nove: "9",
  dez: "10",
  onze: "11",
  dezesseis: "16",
};
function significantQuantities(text: string | undefined): string[] {
  return (
    (text ?? "")
      .replace(/:rb_[^:]+:/g, "")
      .toLowerCase()
      .replace(
        /\b(two|three|four|five|six|seven|eight|nine|ten|eleven|sixteen|twice|dois|duas|três|quatro|cinco|seis|sete|oito|nove|dez|onze|dezesseis)\b/gu,
        (word) => quantities[word]!,
      )
      .match(/\d+/g)
      ?.filter((number) => Number(number) > 1)
      .sort() ?? []
  );
}

const keywordTranslations: Record<string, string> = {
  Assault: "Assalto",
  Shield: "Escudo",
  Ganking: "Ganking",
  Deflect: "Desviar",
  Hidden: "Oculto",
  Legion: "Legião",
  Tank: "Tanque",
  Temporary: "Temporário",
  Deathknell: "Último Suspiro",
  Accelerate: "Acelerar",
  Weaponmaster: "Mestre de Armas",
  Equip: "Equipar",
  Repeat: "Repetir",
  Disarm: "Desarmar",
  Deploy: "Implantar",
  Action: "Ação",
  Reaction: "Reação",
  Flow: "Fluxo",
  Ambush: "Emboscada",
  Hunt: "Caça",
  Level: "Nível",
};

describe("Brazilian Portuguese card translations", () => {
  it("resolves alternate printings through the canonical translation", () => {
    expect(getPortugueseGameplayTranslation("ogn-269-298")?.name).toBe("O Chefe");
    expect(getPortugueseGameplayTranslation("ogn-310-star-298")).toEqual(
      getPortugueseGameplayTranslation("ogn-269-298"),
    );
    expect(getPortugueseGameplayTranslation("unknown")).toBeUndefined();
  });
  it("covers every canonical card and resolves every official printing", () => {
    expect(riftboundPortugueseTranslations.cards).toHaveLength(
      canonicalCards.length + ruleTokens.length + 2,
    );
    for (const definition of canonicalCards) {
      const localized = getPortugueseGameplayTranslation(definition.id);
      expect(localized, definition.id).toBeDefined();
      for (const printing of definition.printings) {
        expect(getPortugueseGameplayTranslation(printing), printing).toEqual(localized);
      }
    }
    for (const token of ruleTokens)
      expect(getPortugueseGameplayTranslation(token.id), token.id).toBeDefined();
  });
  it("preserves source identities, symbols, and rules text", () => {
    const source = new Map(riftboundTranslations.cards.map((card) => [card.canonicalId, card]));
    // These official reprints include a badge/reminder omitted by the initial
    // English source. Shared translations retain the fuller printed text.
    for (const [canonicalId, printingId] of [
      ["sfd-049-221", "rad-179-167"],
      ["sfd-197-221", "sfd-247-221"],
    ] as const) {
      const printing = allRiftboundCards.find((card) => card.canonicalId === printingId);
      expect(printing, printingId).toBeDefined();
      source.set(canonicalId, {
        ...source.get(canonicalId)!,
        rulesTextPlain: printing!.rulesTextPlain,
      });
    }
    const ids = new Set<string>();
    for (const card of riftboundPortugueseTranslations.cards) {
      const english = source.get(card.canonicalId);
      if (!english && ruleTokens.some((token) => token.id === card.canonicalId)) {
        expect(card.name.trim()).not.toBe("");
        continue;
      }
      expect(english, card.canonicalId).toBeDefined();
      expect(ids.has(card.canonicalId)).toBe(false);
      ids.add(card.canonicalId);
      expect(card.name.trim()).not.toBe("");
      if (english?.rulesTextPlain?.trim() && english.rulesTextPlain.trim() !== "[NO TEXT]")
        expect(card.rulesTextPlain?.trim()).toBeTruthy();
      if (english?.effectTextPlain?.trim()) expect(card.effectTextPlain?.trim()).toBeTruthy();
      expect(card.rulesTextPlain?.match(/:rb_[a-z0-9_]+:/g) ?? []).toEqual(
        english?.rulesTextPlain?.match(/:rb_[a-z0-9_]+:/g) ?? [],
      );
      expect(card.effectTextPlain?.match(/:rb_[a-z0-9_]+:/g) ?? []).toEqual(
        english?.effectTextPlain?.match(/:rb_[a-z0-9_]+:/g) ?? [],
      );
      for (const field of ["rulesTextPlain", "effectTextPlain"] as const) {
        for (const [sourceKeyword, translatedKeyword] of Object.entries(keywordTranslations)) {
          const count = (text: string | undefined, keyword: string) =>
            text?.match(new RegExp(`\\[${keyword}(?: \\d+)?\\]`, "g"))?.length ?? 0;
          expect(
            count(card[field], translatedKeyword),
            `${card.canonicalId}: ${sourceKeyword}`,
          ).toBe(count(english?.[field], sourceKeyword));
        }
        expect(significantQuantities(card[field]), `${card.canonicalId}: ${field}`).toEqual(
          significantQuantities(english?.[field]),
        );
        expect(card[field]?.match(/\[>{1,2}\]/g) ?? []).toEqual(
          english?.[field]?.match(/\[>{1,2}\]/g) ?? [],
        );
      }
      for (const field of ["rulesTextPlain", "effectTextPlain"] as const) {
        const count = english?.[field]?.match(/\bGanking\b/g)?.length ?? 0;
        expect(card[field]?.match(/\bGanking\b/g)?.length ?? 0).toBe(count);
      }
    }
  });
});
