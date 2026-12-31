//
// Cao Ling, the Huntsman (ac-ac3-063) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import type { AcTarget } from "@tcg/alpha-clash-types";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/cao-ling-the-huntsman.generated.ts";

const accessoryTarget = {
  type: "card",
  controller: "opponent",
  cardTypes: ["accessory"],
  zones: ["clash", "accessory"],
  chosen: true,
} as const satisfies AcTarget;

// Both printings share the printed play-once line, so the name-scoped limit
// lists the whole [Cao Ling, the Hunstman] family.
const FAMILY_NAMES = ["Cao Ling, the Huntsman", "Cao Ling, the Huntsman (Iconic Rare)"];

export const CaoLingTheHuntsman = defineCard(acPrintedCard, {
  alternateCost: {
    text: "You may play this card without paying its resource cost by sending one Clash card you control with an initial resource cost of five or more to Oblivion.",
    payments: [
      {
        amount: 1,
        destination: "oblivion",
        target: {
          type: "card",
          controller: "friendly",
          zones: ["clash"],
          cardTypes: ["clash"],
          costAtLeast: 5,
        },
      },
    ],
  },
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: You may put target Accessory an opponent controls on top of its owner's deck.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "optional",
          prompt: "Put the declared Accessory on top of its owner's deck?",
          moveRequirement: { target: accessoryTarget, destination: "deck" },
          effects: [{ type: "returnToDeckTop", target: accessoryTarget }],
        },
      ],
    },
    {
      kind: "triggered",
      text: "At the end of your turn, if this card has an attached Weapon, ready this card.",
      trigger: { event: "endOfTurn" },
      condition: {
        type: "allOf",
        conditions: [{ type: "activeTurn", owner: "friendly" }, { type: "hasAttachedWeapon" }],
      },
      recheckConditionOnResolution: true,
      effects: [{ type: "ready", target: { type: "self" } }],
    },
    {
      kind: "static",
      text: "You may only play one [Cao Ling, the Hunstman] per turn.",
      playLimit: { controller: "friendly", amount: 1, names: FAMILY_NAMES },
    },
  ],
});
