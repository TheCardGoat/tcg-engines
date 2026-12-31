//
// Stealth Suit (ac-ac6-133) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
const host = {
  type: "card",
  zones: ["clash"],
  cardTypes: ["clash"],
  affiliations: ["alpha-hunter", "rogue"],
} as const;
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/stealth-suit.generated.ts";

export const StealthSuit = defineCard(acPrintedCard, {
  attachRestriction: { text: "Only Alpha Hunters and Rogues.", host: host },
  conditionalAttachCost: {
    reduction: {
      color: "blue",
      target: {
        type: "card",
        controller: "opponent",
        zones: ["clash", "accessory", "clashground", "contender"],
      },
      counter: "bounty",
    },
  },
  abilities: [
    {
      kind: "static",
      text: "The host gets +1/+1.",
      condition: { type: "selfAttached" },
      statMod: { target: { type: "self" }, attack: 1, defense: 1 },
    },
    {
      kind: "triggered",
      text: "After a friendly Clash successfully Ambushes, you may attach this for free.",
      trigger: { event: "friendlyClashAmbushed" },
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
