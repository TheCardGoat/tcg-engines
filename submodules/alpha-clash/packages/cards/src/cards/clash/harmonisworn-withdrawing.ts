import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/harmonisworn-withdrawing.generated.ts";
import { graft } from "../../authoring/synthoria.ts";
export const HarmoniswornWithdrawing = defineCard(acPrintedCard, {
  keywords: ["flight"],
  abilities: [graft("blue", "blue")],
});
