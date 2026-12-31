import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/on-the-mend.generated.ts";

export const OnTheMend = defineCard(acPrintedCard, {
  effects: [
    { type: "preventClashDamage" },
    { type: "bindTarget", binding: "attacker", target: { type: "attacking" } },
    {
      type: "gainHealth",
      controller: "any",
      target: { type: "contender", controller: "any", chosen: true },
      amount: { type: "boundProperty", binding: "attacker", property: "initialAttack" },
    },
  ],
});
