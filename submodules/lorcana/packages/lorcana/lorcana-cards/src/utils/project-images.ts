import { getGameCardImageConfig, resolveCardImageUrl } from "@tcg/shared/cards";
import {
  getCardImageMetadata,
  getPrintingImageSegments,
  type PrintingImageSource,
} from "./printing-image";
import groups from "./project-images.generated.json";

const available = new Map<string, ReadonlySet<string>>();
for (const [formats, keys] of Object.entries(groups)) {
  const modes = new Set(formats.split(" "));
  for (const key of keys) available.set(key, modes);
}

type Format = "full" | "art_and_name" | "art_only";
interface ImageParams {
  set: string;
  cardNumber: string;
  language?: string;
}

/** Resolve one exact face. Do not silently substitute a base printing, promo or other language. */
export function getLorcanaProjectImageUrl(format: Format, params: ImageParams): string | undefined {
  const key = `${params.set}/${params.cardNumber}`;
  const config = getGameCardImageConfig("lorcana");
  const prefix = params.language?.toUpperCase().slice(0, 2);
  const language =
    prefix && config?.supportedLanguages?.includes(prefix) ? prefix : config?.defaultLanguage;
  const mode = format === "art_only" ? format : `${language}/${format}`;
  if (!available.get(key)?.has(mode)) return undefined;
  return resolveCardImageUrl("lorcana", format, { ...params, language }) || undefined;
}

export function lorcanaPrintingImageUrl(
  printing: Parameters<typeof getPrintingImageSegments>[0] & { id: string },
  language?: string,
  format: Format = "full",
): string | undefined {
  return getLorcanaProjectImageUrl(format, {
    ...getPrintingImageSegments(printing, language),
    language,
  });
}

export function lorcanaCardImageUrl(
  card: PrintingImageSource | undefined,
  language?: string,
): string | undefined {
  const { imageSet, imageCardNumber } = getCardImageMetadata(card, language);
  if (!imageSet || !imageCardNumber) return undefined;
  return getLorcanaProjectImageUrl("full", {
    set: imageSet,
    cardNumber: imageCardNumber,
    language,
  });
}
