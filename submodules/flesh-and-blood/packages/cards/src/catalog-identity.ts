/** One process-wide physical identity projection shared by public entry points. */
import { FAB_DOUBLE_FACED_CARD_SPECS } from "./authoring/reviewed-card-layouts.ts";
import { fleshAndBloodCatalog } from "./generated/flesh-and-blood-catalog.ts";
import { createCatalogIdentityProjection } from "./catalog-identity-projection.ts";

export const fleshAndBloodCatalogIdentityProjection = createCatalogIdentityProjection(
  fleshAndBloodCatalog.cards,
  FAB_DOUBLE_FACED_CARD_SPECS,
);
