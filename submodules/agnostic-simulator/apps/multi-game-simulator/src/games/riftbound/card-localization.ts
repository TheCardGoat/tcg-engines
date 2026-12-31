import { createContext, useContext, useMemo, useSyncExternalStore } from "react";
import { normalizeRiftboundLocale, resolveRiftboundCardText } from "@tcg/riftbound-cards";
import type { RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import { useSimulatorRoute, useSimulatorUserSettings } from "../../simulator/providers";
import { entityFor as createEntity } from "./riftbound-entity";

export const RiftboundMatchLanguage = createContext<string | undefined>(undefined);

const preferenceKey = "riftbound.card-locale";
const preferenceEvent = "riftbound-card-locale-change";

const listeners = new Set<() => void>();
let languageObserver: MutationObserver | undefined;
const notify = () => {
  for (const listener of listeners) listener();
};
function subscribe(listener: () => void) {
  if (!listeners.size) {
    languageObserver = new MutationObserver(notify);
    languageObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["lang"],
    });
    window.addEventListener("storage", notify);
    window.addEventListener(preferenceEvent, notify);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      languageObserver?.disconnect();
      languageObserver = undefined;
      window.removeEventListener("storage", notify);
      window.removeEventListener(preferenceEvent, notify);
    }
  };
}
const pageLocale = () => document.documentElement.lang || "en-US";
const readPreference = () => {
  try {
    return localStorage.getItem(preferenceKey) ?? "";
  } catch {
    return "";
  }
};
export function setRiftboundCardLocale(locale: string) {
  try {
    if (locale) localStorage.setItem(preferenceKey, normalizeRiftboundLocale(locale));
    else localStorage.removeItem(preferenceKey);
  } catch {
    return;
  }
  window.dispatchEvent(new Event(preferenceEvent));
}
const serverLocale = () => "en-US";

export function cardDisplayText(id: string, state: RiftboundClientMatchStateV1, locale: string) {
  const source = state.cardDefinitions[id];
  return resolveRiftboundCardText(id, locale, {
    name: source?.name ?? "Unknown card",
    rulesTextPlain: source?.rulesText,
    effectTextPlain: source?.effectText,
  });
}

/** Viewer preference affects presentation only, including replay and private inspection. */
export function useRiftboundPresentation() {
  const { userSettings } = useSimulatorUserSettings();
  const { matchPageData } = useSimulatorRoute();
  const language = useSyncExternalStore(subscribe, pageLocale, serverLocale);
  const preference = useSyncExternalStore(subscribe, readPreference, () => "");
  const matchLanguage = useContext(RiftboundMatchLanguage);
  const locale = normalizeRiftboundLocale(
    matchLanguage ||
      preference ||
      userSettings?.locale ||
      matchPageData?.userSettings?.locale ||
      language,
  );
  return useMemo(
    () => ({
      locale,
      preference,
      matchLanguage,
      entityFor: (...[card, state, reveal = true]: Parameters<typeof createEntity>) =>
        createEntity(card, state, reveal, locale),
      cardName: (id: string, state: RiftboundClientMatchStateV1) =>
        cardDisplayText(id, state, locale).name,
    }),
    [locale, preference, matchLanguage],
  );
}
