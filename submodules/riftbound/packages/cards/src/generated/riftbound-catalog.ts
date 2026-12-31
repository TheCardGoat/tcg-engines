import type { PopulatedRiftboundCatalog } from "@tcg/riftbound-types";
import catalogJson from "./riftbound-catalog.json" with { type: "json" };

export const riftboundCatalog = catalogJson as PopulatedRiftboundCatalog;
