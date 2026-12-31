import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/heroes/azalea-lone-vigilante.generated.ts";
import { outlawAzaleaAbilities } from "../../authoring/arsenal-patterns.ts";

export const azaleaLoneVigilante = defineCard(
  fabCardIdentitiesByCanonicalId["HgLFRQrGzgLbTC6MBR8Dk"],
  { abilities: outlawAzaleaAbilities },
);
