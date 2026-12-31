import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/heroes/azalea-ace-of-spades.generated.ts";
import { outlawAzaleaAbilities } from "../../authoring/arsenal-patterns.ts";

export const azaleaAceOfSpades = defineCard(
  fabCardIdentitiesByCanonicalId["Nw6hwpnJfGtBnM798jPGh"],
  { abilities: outlawAzaleaAbilities },
);
