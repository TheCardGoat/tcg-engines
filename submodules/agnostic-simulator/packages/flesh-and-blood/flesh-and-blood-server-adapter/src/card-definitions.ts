import { getFleshAndBloodPhysicalCanonicalId } from "@tcg/flesh-and-blood-cards/catalog-lookup";
import { getFabStructuredCard } from "@tcg/flesh-and-blood-cards/server-runtime";
import {
  toFabCardDefinition,
  type FabRegisteredCardDefinition,
} from "@tcg/flesh-and-blood-engine/catalog";

/**
 * Resolve an engine-native definition for a deck/instance card id.
 * Prefers structured modules (abilities/keywords) over the display catalog.
 * Accepts canonical ids, printing ids, or slugs.
 */
export function resolveFabEngineCardDefinition(
  cardId: string,
): FabRegisteredCardDefinition | undefined {
  const canonicalId = getFleshAndBloodPhysicalCanonicalId(cardId);
  if (!canonicalId) return undefined;

  const structured = getFabStructuredCard(canonicalId);
  return structured ? toFabCardDefinition(structured) : undefined;
}
