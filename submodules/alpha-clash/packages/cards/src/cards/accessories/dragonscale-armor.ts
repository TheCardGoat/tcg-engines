//
// Dragonscale Armor (ac-ac4-053) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/dragonscale-armor.generated.ts";

export const DragonscaleArmor = defineCard(acPrintedCard, {
  attachRestriction: {
    text: "This Weapon can only be attached to a [Khagan] Contender.",
    host: { type: "card", cardTypes: ["contender"], nameIncludes: "Khagan" },
  },
  abilities: [
    {
      kind: "triggered",
      text: "If the attached Contender loses health during an opponent's turn, attached Contender and Clash cards you control get +0/+1 until end of turn.",
      trigger: { event: "contenderLostHealth" },
      observer: { cardTypes: ["contender"], controller: "any" },
      condition: {
        type: "allOf",
        conditions: [{ type: "eventCardIsHost" }, { type: "activeTurn", owner: "opponent" }],
      },
      effects: [
        {
          type: "modifyStats",
          target: { type: "eventCard", zones: ["contender"] },
          attack: 0,
          defense: 1,
          duration: "endOfTurn",
        },
        {
          type: "modifyStats",
          target: {
            type: "card",
            cardTypes: ["clash"],
            controller: "friendly",
            zones: ["clash"],
          },
          attack: 0,
          defense: 1,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
