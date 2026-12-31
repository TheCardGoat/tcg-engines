import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/equipment/dark-arcanite-plating.generated.ts";
import { shadowResist } from "../shared/keywords.ts";

export const darkArcanitePlating = defineCard(
  fabCardIdentitiesByCanonicalId["d8phHq8KDHznwJHL86LMR"],
  { keywords: [shadowResist(1)] },
);
