import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/anzudak-enraged.generated.ts";

export const AnzudakEnraged = defineCard(acPrintedCard, {
  keywords: ["enrage"],
  keywordValues: { enrage: 3 },
});
