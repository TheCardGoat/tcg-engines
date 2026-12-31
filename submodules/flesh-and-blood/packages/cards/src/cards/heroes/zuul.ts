import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/heroes/zuul.generated.ts";
import { zuulAbilities } from "../../authoring/brute-patterns.ts";

export const zuul = defineCard(fabCardIdentitiesByCanonicalId["cH8fWmKp7nmcFhGQnKtD9"], {
  abilities: zuulAbilities,
});
