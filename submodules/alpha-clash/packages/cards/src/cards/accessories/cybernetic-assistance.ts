import { nanoshields } from "../../authoring/tokens.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/cybernetic-assistance.generated.ts";

export const CyberneticAssistance = defineCard(acPrintedCard, {
  effects: [
    {
      type: "detach",
      target: { ...nanoshields, attached: true },
      thenIfDetached: [
        {
          type: "attach",
          weapon: nanoshields,
          host: {
            type: "declared",
            index: 0,
            selector: {
              type: "card",
              zones: ["clash"],
              controller: "friendly",
              cardTypes: ["clash"],
              chosen: true,
              excludeOwnTokenWeapon: "Nanoshield",
            },
          },
          then: [
            {
              type: "optional",
              prompt: "Draw a card?",
              effects: [{ type: "draw", controller: "friendly", amount: 1 }],
            },
          ],
        },
      ],
    },
  ],
});
