import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/invigorating-elixir.generated.ts";
export const InvigoratingElixir = defineCard(acPrintedCard, {
  effects: [
    {
      type: "draw",
      controller: "friendly",
      target: { type: "player", controller: "any", chosen: true },
      amount: 3,
    },
  ],
});
