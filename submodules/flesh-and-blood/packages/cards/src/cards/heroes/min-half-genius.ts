import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/heroes/min-half-genius.generated.ts";
import { geniusAbilities } from "../../authoring/min-patterns.ts";

export const minHalfGenius = defineCard(fabCardIdentitiesByCanonicalId["6fdbbRdJnpTdgbHqmdtJm"], {
  abilities: geniusAbilities,
});
