import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/heroes/vyle-catalyst-of-collapse.generated.ts";
import { vyleAbilities } from "../../authoring/arsenal-patterns.ts";

export const vyleCatalystOfCollapse = defineCard(
  fabCardIdentitiesByCanonicalId["kjK7Hm7RRHLbJ9PWBHKf9"],
  { abilities: vyleAbilities },
);
