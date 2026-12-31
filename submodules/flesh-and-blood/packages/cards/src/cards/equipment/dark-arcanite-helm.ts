import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/equipment/dark-arcanite-helm.generated.ts";
import { shadowResist } from "../shared/keywords.ts";

export const darkArcaniteHelm = defineCard(
  fabCardIdentitiesByCanonicalId["jgNGqKtKpgWftFtLpkQmz"],
  { keywords: [shadowResist(1)] },
);
