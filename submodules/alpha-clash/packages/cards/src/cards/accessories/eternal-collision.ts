import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/eternal-collision.generated.ts";

export const EternalCollision = defineCard(acPrintedCard, {
  conditionalAttachCost: { removeCountersFor: "black" },
  abilities: [
    {
      kind: "static",
      text: "The holder gets +1/+1 and Barrage 1.",
      condition: { type: "selfAttached" },
      statMod: { target: { type: "self" }, attack: 1, defense: 1 },
      grantKeyword: { target: { type: "self" }, keyword: "barrage", value: 1 },
    },
    {
      kind: "triggered",
      text: "Detach at the end of each turn.",
      trigger: { event: "endOfTurn", eachPlayer: true },
      condition: { type: "selfAttached" },
      effects: [{ type: "detach", target: { type: "source" } }],
    },
  ],
});
