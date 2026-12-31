//
// Quickdraw Quiver (ac-ac5-055) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/quickdraw-quiver.generated.ts";

export const QuickdrawQuiver = defineCard(acPrintedCard, {
  attachRestriction: {
    text: "Only an Avenging Guy Contender.",
    host: { type: "card", cardTypes: ["contender"], nameIncludes: "Avenging Guy" },
  },
  abilities: [
    {
      kind: "static",
      condition: { type: "selfAttached" },
      text: "Allow one extra Contender Weapon.",
      additionalWeaponAttachments: 1,
    },
    {
      kind: "activated",
      condition: { type: "selfAttached" },
      text: "Engage and discard a card to return an Arrow to hand.",
      phase: "primary",
      cost: { kind: "engage", target: { type: "source" } },
      discardCost: { min: 1, max: 1 },
      effects: [
        {
          type: "selectCards",
          min: 1,
          max: 1,
          prompt: "Return an Arrow from Oblivion",
          target: {
            type: "card",
            zones: ["oblivion"],
            controller: "friendly",
            nameIncludes: "Arrow",
          },
          moveRequirement: "hand",
          then: [{ type: "returnToHand", target: { type: "selected", zones: ["oblivion"] } }],
        },
      ],
    },
  ],
});
