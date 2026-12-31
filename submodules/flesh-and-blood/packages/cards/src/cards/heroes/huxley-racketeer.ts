import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/heroes/huxley-racketeer.generated.ts";
import { huxleyAbilities } from "../../authoring/boost-patterns.ts";

export const huxleyRacketeer = defineCard(fabCardIdentitiesByCanonicalId["jFqkWjJM7JfJmKjRRHTcn"], {
  abilities: huxleyAbilities,
});
