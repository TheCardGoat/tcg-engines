//
// Energy Blades (ac-ac6-132) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
const host = {
  type: "card",
  zones: ["clash"],
  cardTypes: ["clash"],
  planets: ["Mecha Drailia"],
} as const;
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/energy-blades.generated.ts";

export const EnergyBlades = defineCard(acPrintedCard, {
  attachRestriction: { text: "Only Mecha Drailia.", host: host },
  abilities: [
    {
      kind: "static",
      text: "The host gains +2 attack and Superspeed this turn on attacking a card with a Bounty Counter.",
      condition: { type: "selfAttached" },
      statMod: { target: { type: "self" }, attack: 2, defense: 0 },
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          text: "On attack, if the defender has a Bounty Counter, gain Superspeed for the turn.",
          trigger: { event: "attackDeclared" },
          condition: { type: "clashTargetHasCounter", counter: "bounty" },
          recheckConditionOnResolution: true,
          effects: [
            {
              type: "gainKeyword",
              target: { type: "source" },
              duration: "endOfTurn",
              keyword: "superspeed",
            },
          ],
        },
      },
    },
    {
      kind: "triggered",
      text: "When an opposing Clash receives a Bounty Counter, you may attach this for free.",
      trigger: { event: "opposingClashMarked" },
      effects: [
        {
          type: "optionalAttach",
          weapon: { type: "source" },
          host: { ...host, controller: "friendly" },
        },
      ],
    },
  ],
});
