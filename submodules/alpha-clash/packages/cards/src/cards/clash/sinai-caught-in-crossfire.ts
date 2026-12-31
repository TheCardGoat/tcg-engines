import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/sinai-caught-in-crossfire.generated.ts";

export const SinaiCaughtInCrossfire = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["destroyer"] }],
  keywords: ["barrage"],
  keywordValues: { barrage: 1 },
});
