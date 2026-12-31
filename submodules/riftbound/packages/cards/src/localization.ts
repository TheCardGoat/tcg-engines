import type { RiftboundCardTranslation } from "@tcg/riftbound-types";
import ptBR from "./locales/pt-BR.json" with { type: "json" };
import printingAliases from "./locales/printing-aliases.json" with { type: "json" };
import { getRiftboundCardName } from "./card-names.ts";

const aliases: Readonly<Record<string, string>> = printingAliases;
const portuguese = new Map<string, RiftboundCardTranslation>(
  ptBR.cards.map((card) => [card.canonicalId, card]),
);

/** Accept platform `pt-br` and language-only `pt` for Brazilian card content. */
export function normalizeRiftboundLocale(locale = "en-US"): "en-US" | "pt-BR" {
  return /^(pt|pt-br)$/i.test(locale.trim().replaceAll("_", "-")) ? "pt-BR" : "en-US";
}

export function getRiftboundCardTranslation(id: string, locale: string) {
  return normalizeRiftboundLocale(locale) === "pt-BR"
    ? portuguese.get(aliases[id] ?? id)
    : undefined;
}

export type RiftboundDisplayText = Omit<RiftboundCardTranslation, "canonicalId">;

/** Presentation only: never replace engine definitions or printing/image metadata. */
export function resolveRiftboundCardText(id: string, locale: string, source: RiftboundDisplayText) {
  const translated = getRiftboundCardTranslation(id, locale);
  const requestedEnglish = /^en(?:[-_]|$)/i.test(locale.trim()) || !locale.trim();
  const text = { ...source };
  const fallbackFields: string[] = [];
  for (const field of ["name", "rulesTextPlain", "effectTextPlain", "flavorText"] as const) {
    const value = translated?.[field];
    if (value !== undefined) text[field] = value;
    else if (source[field]) fallbackFields.push(field);
  }
  // Some display sources include an untranslated variant after the champion's name.
  // Preserve it when the catalog translation only supplies that same base name.
  if (translated && source.name.startsWith(`${translated.name}, `)) {
    text.name = source.name;
    fallbackFields.push("name");
  }
  // Never let an English HTML field override translated plain text in a consumer.
  if (translated?.rulesTextPlain !== undefined) text.rulesTextHtml = translated.rulesTextHtml;
  if (translated?.effectTextPlain !== undefined) text.effectTextHtml = translated.effectTextHtml;
  text.name = getRiftboundCardName(id, text.name);
  return {
    ...text,
    locale: translated ? "pt-BR" : "en-US",
    isFallback: !requestedEnglish && (!translated || fallbackFields.length > 0),
    fallbackFields: requestedEnglish ? [] : fallbackFields,
  };
}
