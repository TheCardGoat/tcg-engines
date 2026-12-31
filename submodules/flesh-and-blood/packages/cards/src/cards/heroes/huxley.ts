import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/heroes/huxley.generated.ts";
import { huxleyAbilities } from "../../authoring/boost-patterns.ts";

export const huxley = defineCard(fabCardIdentitiesByCanonicalId["Pz6BNBRPcdNHCwKtTWfjG"], {
  abilities: huxleyAbilities,
});
