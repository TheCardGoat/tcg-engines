import type { RiftboundTranslationCatalog } from "@tcg/riftbound-types";
import translationsJson from "./riftbound-translations.json" with { type: "json" };

export const riftboundTranslations = translationsJson as RiftboundTranslationCatalog;
