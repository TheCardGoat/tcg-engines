import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/heroes/min-genius.generated.ts";
import { geniusAbilities } from "../../authoring/min-patterns.ts";

export const minGenius = defineCard(fabCardIdentitiesByCanonicalId["8HF69TPRhGhp9GCkjrqJz"], {
  abilities: geniusAbilities,
});
