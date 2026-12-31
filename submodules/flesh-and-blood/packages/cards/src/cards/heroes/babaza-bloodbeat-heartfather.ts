import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/heroes/babaza-bloodbeat-heartfather.generated.ts";
import { babazaAbilities } from "../../authoring/brute-patterns.ts";

export const babazaBloodbeatHeartfather = defineCard(
  fabCardIdentitiesByCanonicalId["bMPQLLHcbPKkqDdFmH69f"],
  { abilities: babazaAbilities },
);
