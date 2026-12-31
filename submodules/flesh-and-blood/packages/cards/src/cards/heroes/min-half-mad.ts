import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/heroes/min-half-mad.generated.ts";
import { madAbilities } from "../../authoring/min-patterns.ts";

export const minHalfMad = defineCard(fabCardIdentitiesByCanonicalId["dB7CprqC9mgQTBqnQtjz8"], {
  abilities: madAbilities,
});
