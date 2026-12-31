import { SYNTHORIAN } from "../../authoring/tokens.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/harmonisworn-incoming-threat.generated.ts";

export const HarmoniswornIncomingThreat = defineCard(acPrintedCard, {
  keywords: ["interception"],
  abilities: [
    {
      kind: "triggered",
      text: "Create a Synthorian on attachment.",
      trigger: { event: "attached" },
      effects: [{ type: "createTokens", amount: 1, token: SYNTHORIAN }],
    },
  ],
});
