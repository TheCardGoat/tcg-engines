import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/heroes/min-mad.generated.ts";
import { madAbilities } from "../../authoring/min-patterns.ts";

export const minMad = defineCard(fabCardIdentitiesByCanonicalId["9TcBHhhCRpnM8z8p67PBM"], {
  abilities: madAbilities,
});
