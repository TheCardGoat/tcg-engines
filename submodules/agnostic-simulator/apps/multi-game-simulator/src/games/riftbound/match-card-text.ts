import { getLocale } from "../../paraglide/runtime.js";
import { getRiftboundCardTranslation, resolveRiftboundCardText } from "@tcg/riftbound-cards";
import { getGameplayCardName } from "@tcg/riftbound-cards/gameplay";

export function matchCardName(id: string, fallback?: string) {
  const name = fallback ?? getGameplayCardName(id);
  return getLocale() === "en" ? name : resolveRiftboundCardText(id, getLocale(), { name }).name;
}

export function matchRulesText(id: string, fallback?: string) {
  return getRiftboundCardTranslation(id, getLocale())?.rulesTextPlain ?? fallback;
}
