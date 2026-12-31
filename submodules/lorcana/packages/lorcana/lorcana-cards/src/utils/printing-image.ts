import type { LorcanaCardDefinition } from "@tcg/lorcana-types";

export type PrintingImageSource = Pick<LorcanaCardDefinition, "cardNumber" | "printings" | "set">;

interface CardImageMetadata {
  imageCardNumber?: string;
  imageSet?: string;
}

function normalizeImageSetCode(value: string | undefined): string | undefined {
  if (!value) {
    return undefined;
  }

  const upper = value.toUpperCase();
  const sheet = /^([PGQCD])(\d+)$/.exec(upper);
  if (sheet) return sheet[1] + sheet[2].padStart(2, "0");
  if (upper.startsWith("SET")) {
    return upper.replace(/^SET/, "").padStart(3, "0");
  }
  if (/^\d+$/.test(upper)) {
    return upper.padStart(3, "0");
  }
  return upper;
}

function getImageSetFromPrintingId(printingId: string | undefined): string | undefined {
  if (!printingId) {
    return undefined;
  }

  const match = printingId.toUpperCase().match(/^SET\d+-([A-Z]+\d*)-\d/);
  return match ? normalizeImageSetCode(match[1]) : undefined;
}

// Printed numbers are unchanged. Only the two English 26/P2 image paths
// need the publisher culture ID. In DE, FR and IT, 1433 is the sole edition.
function filenameNumber(
  set: string | undefined,
  number: string | undefined,
  id: string | undefined,
  language?: string,
) {
  if (set !== "P02" || number !== "026") return number;
  if (id === "set7-p2-026-promo-2") return "026_1663";
  const locale = language?.slice(0, 2).toUpperCase();
  if (id === "set7-p2-026-promo" && !["DE", "FR", "IT"].includes(locale ?? "")) return "026_1433";
  return number;
}

/** Common path contract for the simulator, catalog, profiles and Atelier. */
export function getPrintingImageSegments(
  printing: {
    id?: string;
    set: string;
    promoSheetCode?: string;
    collectorNumber?: string;
    cardNumber: number;
  },
  language?: string,
): { set: string; cardNumber: string } {
  const sheet = printing.promoSheetCode ?? printing.set;
  const set = normalizeImageSetCode(sheet) ?? sheet;
  const number = (printing.collectorNumber ?? String(printing.cardNumber)).padStart(3, "0");
  return { set, cardNumber: filenameNumber(set, number, printing.id, language) ?? number };
}

export function getCardImageMetadata(
  definition: PrintingImageSource | undefined,
  language?: string,
): CardImageMetadata {
  const primaryPrinting = definition?.printings?.[0];
  const imageSet =
    getImageSetFromPrintingId(primaryPrinting?.id) ??
    normalizeImageSetCode(primaryPrinting?.setCode) ??
    normalizeImageSetCode(definition?.set);
  const collectorNumber = primaryPrinting?.collectorNumber ?? definition?.cardNumber;
  const imageCardNumber =
    collectorNumber === undefined ? undefined : String(collectorNumber).padStart(3, "0");

  return {
    imageCardNumber: filenameNumber(imageSet, imageCardNumber, primaryPrinting?.id, language),
    imageSet,
  };
}
