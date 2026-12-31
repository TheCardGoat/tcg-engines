import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/heroes/zuul-clubcaste.generated.ts";
import { zuulAbilities } from "../../authoring/brute-patterns.ts";

export const zuulClubcaste = defineCard(fabCardIdentitiesByCanonicalId["qf6R6Cr6GFLrGMbQt9fqw"], {
  abilities: zuulAbilities,
});
