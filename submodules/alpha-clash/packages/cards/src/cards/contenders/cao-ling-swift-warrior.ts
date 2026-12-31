import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/cao-ling-swift-warrior.generated.ts";

export const CaoLingSwiftWarrior = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "Once per turn, engage to expose a set opposing card and optionally return it if it has Ambush.",
      phase: "primary",
      oncePerTurn: true,
      condition: {
        type: "contenderHealth",
        controller: "friendly",
        comparison: { operator: "lte", value: 25 },
      },
      cost: { kind: "engage", target: { type: "source" } },
      effects: [
        {
          type: "turnFaceUp",
          target: {
            type: "card",
            zones: ["accessory"],
            controller: "opponent",
            faceDown: true,
            chosen: true,
          },
          bind: "exposed",
        },
        {
          type: "conditional",
          condition: { type: "boundCardHasKeyword", binding: "exposed", keyword: "ambush" },
          then: [
            {
              type: "optional",
              prompt: "Return this Ambush card to hand?",
              effects: [{ type: "returnToHand", target: { type: "bound", binding: "exposed" } }],
            },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      text: "When attaching a Weapon to your Rogue Clash, may engage to ready it.",
      healthThreshold: 25,
      trigger: { event: "attached" },
      observer: {
        controller: "friendly",
        subtypes: ["weapon"],
        attachedToFriendly: true,
        attachedHostAffiliations: ["rogue"],
      },
      optional: true,
      cost: { kind: "engage", target: { type: "source" } },
      effects: [{ type: "ready", target: { type: "eventCard", zones: ["clash"] } }],
    },
    {
      kind: "triggered",
      trigger: { event: "attackDeclared" },
      healthThreshold: 15,
      text: "Gain one defense this turn and draw when attacking.",
      effects: [
        { type: "modifyStats", target: { type: "source" }, defense: 1, duration: "endOfTurn" },
        { type: "draw", controller: "friendly", amount: 1 },
      ],
    },
  ],
});
