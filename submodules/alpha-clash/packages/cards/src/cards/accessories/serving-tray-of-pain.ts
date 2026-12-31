//
// Serving Tray of Pain (ac-ac5-145) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/serving-tray-of-pain.generated.ts";

export const ServingTrayOfPain = defineCard(acPrintedCard, {
  attachRestriction: {
    text: "Only a Paul Contender.",
    host: { type: "card", cardTypes: ["contender"], nameIncludes: "Paul" },
  },
  abilities: [
    {
      kind: "triggered",
      condition: { type: "hostControlledBy", controller: "friendly" },
      trigger: { event: "attached" },
      oncePerTurn: true,
      text: "Reveal two. You may take a Weapon. Put the rest in Oblivion.",
      effects: [
        {
          type: "lookTopPick",
          amount: 2,
          optionalPick: true,
          revealWindow: true,
          remainderDestination: "oblivion",
          target: {
            type: "card",
            zones: ["deck"],
            controller: "friendly",
            cardTypes: ["accessory"],
            subtypes: ["weapon", "contender-weapon"],
          },
        },
      ],
    },
    {
      kind: "triggered",
      condition: { type: "isObstructor", target: { type: "contender", controller: "friendly" } },
      trigger: { event: "obstructDeclared" },
      text: "Detach when your Contender obstructs.",
      effects: [{ type: "detach", target: { type: "source" } }],
    },
  ],
});
