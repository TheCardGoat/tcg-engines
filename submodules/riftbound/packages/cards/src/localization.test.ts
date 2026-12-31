import { describe, expect, it } from "vitest";
import {
  resolveRiftboundCardText,
  getRiftboundCardTranslation,
  normalizeRiftboundLocale,
} from "./localization.ts";
import { canonicalCards } from "./gameplay/definitions.ts";
import aliases from "./locales/printing-aliases.json";
import { allRiftboundCards } from "./index.ts";

describe("shared Riftbound display resolver", () => {
  it("keeps the generated alias metadata aligned with canonical definitions", () => {
    expect(aliases).toEqual(
      Object.fromEntries(
        canonicalCards.flatMap((card) =>
          card.printings.filter((id) => id !== card.id).map((id) => [id, card.id]),
        ),
      ),
    );
  });
  it("resolves all catalog records and all reprints without gameplay imports", () => {
    for (const card of allRiftboundCards) {
      expect(getRiftboundCardTranslation(card.canonicalId, "pt"), card.canonicalId).toBeDefined();
      for (const printing of card.printings) {
        expect(getRiftboundCardTranslation(printing.id, "pt-BR")).toEqual(
          getRiftboundCardTranslation(card.canonicalId, "pt-BR"),
        );
      }
    }
  });
  it("normalizes platform Portuguese and falls back for unsupported locales", () => {
    expect(["pt", "pt-br", "pt_BR"].map(normalizeRiftboundLocale)).toEqual([
      "pt-BR",
      "pt-BR",
      "pt-BR",
    ]);
    expect(normalizeRiftboundLocale("de")).toBe("en-US");
    expect(normalizeRiftboundLocale("pt-PT")).toBe("en-US");
  });
  it("preserves a source variant when only the champion base name is translated", () => {
    expect(
      resolveRiftboundCardText("ogn-066a-298", "pt", { name: "Ahri, Alluring" }),
    ).toMatchObject({ name: "Ahri, Alluring", isFallback: true });
  });
  it("keeps English fallback fields and removes English HTML when plain text is translated", () => {
    const source = Object.freeze({
      name: "The Boss",
      rulesTextPlain: "English",
      rulesTextHtml: "<b>English</b>",
      flavorText: "Source flavor",
    });
    const text = resolveRiftboundCardText("ogn-310-star-298", "pt", source);
    expect(text.name).toBe("Sett, O Chefe");
    expect(text.rulesTextHtml).toBeUndefined();
    expect(text.flavorText).toBe(source.flavorText);
    expect(text.fallbackFields).toContain("flavorText");
    expect(text.isFallback).toBe(true);
    expect(source.name).toBe("The Boss");
    expect(resolveRiftboundCardText("unknown", "pt", source)).toMatchObject({
      ...source,
      locale: "en-US",
      isFallback: true,
    });
    expect(resolveRiftboundCardText("ogn-269-298", "en", source)).toMatchObject({
      ...source,
      name: "Sett, The Boss",
      isFallback: false,
    });
  });
});
