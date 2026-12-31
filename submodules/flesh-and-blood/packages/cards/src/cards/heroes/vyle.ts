import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/heroes/vyle.generated.ts";
import { vyleAbilities } from "../../authoring/arsenal-patterns.ts";

export const vyle = defineCard(fabCardIdentitiesByCanonicalId["K7JKp6wbHJBBffP9nnJFB"], {
  abilities: vyleAbilities,
});
