import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/staunch-defense.generated.ts";

export const StaunchDefense = defineCard(acPrintedCard, {
  responseCondition: { type: "portal", open: true },
  effects: [],
  modes: [
    {
      label: "Your Contender gains five health",
      effects: [{ type: "gainHealth", controller: "friendly", amount: 5 }],
    },
    {
      label: "Target Clash card gets +3/+3 until end of turn",
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            cardTypes: ["clash"],
            zones: ["clash"],
            controller: "any",
            chosen: true,
          },
          attack: 3,
          defense: 3,
          duration: "endOfTurn",
        },
      ],
    },
    {
      label: "Protect a friendly Clash card with initial cost two or less this turn",
      effects: [
        {
          type: "grantProtection",
          target: {
            type: "card",
            cardTypes: ["clash"],
            zones: ["clash"],
            controller: "friendly",
            costAtMost: 2,
            chosen: true,
          },
          damageType: "any",
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
