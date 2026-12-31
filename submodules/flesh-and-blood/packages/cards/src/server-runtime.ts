import { selectFabPresentationRecords } from "./presentation.ts";
import { fabPresentationCatalog } from "./presentation-catalog.ts";
import { PHYSICAL_STRUCTURED_CARDS_BY_CANONICAL_ID } from "./runtime-registry.ts";
export { loadFleshAndBloodStructuredCards } from "./runtime-registry.ts";
export { fleshAndBloodDeckCardLibrary } from "./deck-library.ts";

export function getFabStructuredCard(id: string) {
  return PHYSICAL_STRUCTURED_CARDS_BY_CANONICAL_ID.get(id);
}

export function selectCurrentFabPresentationRecords(
  references: readonly string[],
  printingIds: readonly string[],
) {
  return selectFabPresentationRecords(fabPresentationCatalog, references, printingIds);
}
