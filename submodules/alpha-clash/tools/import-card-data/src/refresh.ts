/** Protect exact reviewed descriptions from harmless upstream typography.
 * New lines delimiting separate abilities are significant. */
export function keepReviewedText<T extends { readonly id: string | null; readonly text?: string }>(
  previous: readonly T[],
  next: readonly T[],
): T[] {
  const prior = new Map(previous.map((card) => [card.id, card.text]));
  const comparable = (text: string) => text.replaceAll("’", "'").replace(/\n{2,}/g, "\n");
  return next.map((card) => {
    const text = card.id ? prior.get(card.id) : undefined;
    if (text === undefined || card.text === undefined || comparable(text) !== comparable(card.text))
      return card;
    return { ...card, text };
  });
}

export function requireRetainedIds(
  label: string,
  before: readonly string[],
  after: readonly string[],
) {
  const ids = new Set(after);
  if (ids.size !== after.length) throw new Error("Duplicate " + label + " identity");
  const missing = before.filter((id) => !ids.has(id));
  if (missing.length) {
    throw new Error(
      "Review missing " + label + " identities before replacing the catalog: " + missing.join(", "),
    );
  }
}

export function approvedPrintings(manifest: unknown): Set<string> {
  if (
    !manifest ||
    typeof manifest !== "object" ||
    !("printings" in manifest) ||
    !manifest.printings ||
    typeof manifest.printings !== "object" ||
    Array.isArray(manifest.printings) ||
    !("missingPrintings" in manifest) ||
    !Array.isArray(manifest.missingPrintings) ||
    !manifest.missingPrintings.every((id) => typeof id === "string" && id.length > 0)
  )
    throw new Error("Missing artwork manifest");
  const ids = new Set(Object.keys(manifest.printings));
  if (!ids.size) throw new Error("Empty artwork manifest");
  // The reviewed, explicit fallback list is separate from the set of images.
  for (const id of manifest.missingPrintings) {
    if (ids.has(id)) throw new Error("Duplicate artwork or fallback " + id);
    ids.add(id);
  }
  return ids;
}

/** Reviewed same-name printings. Keep the representative whose text agrees
 * with the publisher gallery and CR 8, including for promos with older text.
 * Do not turn a suffix or a fuzzy title match into a new approval.
 * Columns: canonical card, former standalone printing, TCGplayer product.
 */
export const reviewedReprints: readonly (readonly [string, string, number])[] = [
  ["ac-ac1-067", "ac-vtd2-020-p-white", 699852],
  ["ac-ac6-007", "ac-vtd1-003-p-black", 699771],
  ["ac-ac1-001", "ac-cvp-008", 620120],
  ["ac-ac1-004", "ac-ac6-180", 655447],
  ["ac-ac1-011", "ac-ac1-012", 534940],
  ["ac-ac1-011", "ac-cvp-003", 620114],
  ["ac-ac1-017", "ac-cvp-007", 620123],
  ["ac-ac1-022", "ac-pp6-002", 620205],
  ["ac-ac1-026", "ac-cvp-005", 620122],
  ["ac-ac1-037", "ac-ac1-038", 534970],
  ["ac-ac1-040", "ac-pp6-001", 620207],
  ["ac-ac1-049", "ac-vtd2-002-p-white", 699807],
  ["ac-ac1-061", "ac-ac1-062", 534999],
  ["ac-ac1-082", "ac-ac1-083", 535025],
  ["ac-ac1-094", "ac-ac1-095", 535039],
  ["ac-ac1-121", "ac-ks-ac1-121", 535078],
  ["ac-ac1-122", "ac-ac1-123", 535074],
  ["ac-ac2-010", "ac-ac2-124", 535455],
  ["ac-ac2-031", "ac-ac2-125", 535456],
  ["ac-ac2-059", "ac-ac2-126", 535457],
  ["ac-ac2-109", "ac-ac2-127", 535458],
  ["ac-ac2-121", "ac-ac2-128", 535459],
  ["ac-ac2-123", "ac-ac2-129", 535460],
  ["ac-ac3-010", "ac-ac3-139", 550455],
  ["ac-ac3-037", "ac-ac3-140", 550456],
  ["ac-ac3-063", "ac-ac3-141", 550457],
  ["ac-ac3-092", "ac-ac3-142", 550458],
  ["ac-ac3-124", "ac-ac3-143", 550459],
  ["ac-ac3-137", "ac-ac3-144", 550460],
  ["ac-ac4-006", "ac-ac4-158", 587146],
  ["ac-ac4-030", "ac-vtd1-016-p-black", 699812],
  ["ac-ac4-037", "ac-ac4-159", 587147],
  ["ac-ac4-064", "ac-ac4-160", 587148],
  ["ac-ac4-092", "ac-ac4-161", 587149],
  ["ac-ac4-122", "ac-ac4-162", 587150],
  ["ac-ac5-038", "ac-st5-002", 623845],
  ["ac-ac5-054", "ac-ac5-152", 623810],
  ["ac-ac5-112", "ac-ac5-154", 623812],
  ["ac-db1-054", "ac-ac2-033", 535328],
  ["ac-db1-118", "ac-ac2-082", 535329],
  ["ac-db1-172", "ac-ac2-116", 535330],
  ["ac-ks-ac1-023", "ac-ac1-023", 534954],
  ["ac-ks-ac1-039", "ac-ac1-039", 534971],
  ["ac-ks-ac1-066", "ac-ac1-066", 535003],
  ["ac-ks-ac1-098", "ac-ac1-098", 535044],
  ["ac-ks-ac1-107", "ac-ac1-107", 535054],
  ["ac-sotv-047", "ac-sotv-055", 698904],
  ["ac-sotv-048", "ac-sotv-056", 698880],
];

export function retainedCardIds(
  cards: readonly {
    readonly id: string;
    readonly printings?: readonly { readonly id: string; readonly productId: number }[];
  }[],
): string[] {
  return cards.flatMap((card) => [
    card.id,
    ...reviewedReprints.flatMap(([canonical, id, productId]) =>
      canonical === card.id && card.printings?.some((p) => p.id === id && p.productId === productId)
        ? [id]
        : [],
    ),
  ]);
}
