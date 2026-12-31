import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/equipment/dark-arcanite-gloves.generated.ts";
import { shadowResist } from "../shared/keywords.ts";

export const darkArcaniteGloves = defineCard(
  fabCardIdentitiesByCanonicalId["qz9pmhmhpBqHBMG7b9J9m"],
  { keywords: [shadowResist(1)] },
);
