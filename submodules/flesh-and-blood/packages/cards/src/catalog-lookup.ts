import { allFleshAndBloodCards, fleshAndBloodCatalogIdentityProjection } from "./catalog.ts";
import { fleshAndBloodCatalog } from "./generated/flesh-and-blood-catalog.ts";
export {
  getFleshAndBloodCard,
  getFleshAndBloodPhysicalCanonicalId,
  fleshAndBloodPublicCardIdentities,
} from "./catalog.ts";
// Server consumers use these narrow lookups so a bundled backend can read one
// record without constructing the full authoring catalog.
export { fabDefaultPrintingId } from "./cdn.ts";
export const fleshAndBloodCardsByCanonicalId: Pick<
  typeof fleshAndBloodCatalogIdentityProjection.cardsByCanonicalId,
  "get" | "has" | "values" | "keys"
> = fleshAndBloodCatalogIdentityProjection.cardsByCanonicalId;
export const fleshAndBloodCardsByPrintingId: Pick<
  typeof fleshAndBloodCatalogIdentityProjection.cardsByPrintingId,
  "get"
> = fleshAndBloodCatalogIdentityProjection.cardsByPrintingId;
export const fabSets = fleshAndBloodCatalog.sets;
export const fabPhysicalIds = new Set(allFleshAndBloodCards.map((card) => card.canonicalId));
export function listFabPhysicalCards() {
  return allFleshAndBloodCards;
}
