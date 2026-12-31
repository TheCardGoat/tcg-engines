import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/tactical-vest.generated.ts";
export const TacticalVest = defineCard(acPrintedCard, {
  attachRestriction: {
    text: "Only an Alpha Hunter or Rogue Contender can hold this Weapon.",
    host: { type: "card", cardTypes: ["contender"], affiliations: ["alpha-hunter", "rogue"] },
  },
  abilities: [
    {
      kind: "static",
      text: "Attached Contender gets +0/+1.",
      condition: { type: "selfAttached" },
      statMod: { target: { type: "self" }, attack: 0, defense: 1 },
    },
    {
      kind: "triggered",
      text: "At the start of your turn, unattach this card.",
      trigger: { event: "startOfTurn" },
      effects: [{ type: "detach", target: { type: "source" } }],
    },
  ],
});
