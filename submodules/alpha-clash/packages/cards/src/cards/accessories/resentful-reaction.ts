import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/resentful-reaction.generated.ts";

export const ResentfulReaction = defineCard(acPrintedCard, {
  effects: [
    { type: "optional", prompt: "Activate the Portal?", effects: [{ type: "activatePortal" }] },
    {
      type: "conditional",
      condition: { type: "portal", open: false },
      then: [
        {
          type: "grantAbility",
          target: {
            type: "card",
            cardTypes: ["clash"],
            controller: "friendly",
            zones: ["clash"],
            chosen: true,
          },
          duration: "endOfTurn",
          ability: {
            kind: "static",
            text: "Prevent all damage to this card this turn.",
            preventDamage: { target: { type: "self" }, damageType: "any" },
          },
        },
      ],
    },
  ],
});
