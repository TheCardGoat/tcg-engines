import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/heroes/babaza.generated.ts";
import { babazaAbilities } from "../../authoring/brute-patterns.ts";

export const babaza = defineCard(fabCardIdentitiesByCanonicalId["fwczTJBDpzCcNK8WpW89d"], {
  abilities: babazaAbilities,
});
