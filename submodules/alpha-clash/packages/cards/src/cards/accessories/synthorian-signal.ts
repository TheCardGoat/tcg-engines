import { SYNTHORIAN } from "../../authoring/tokens.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/synthorian-signal.generated.ts";

export const SynthorianSignal = defineCard(acPrintedCard, {
  effects: [
    {
      type: "createTokens",
      token: SYNTHORIAN,
      target: { type: "player", controller: "any", chosen: true },
      amount: { type: "answeredPlayInitialCost" },
    },
  ],
});
