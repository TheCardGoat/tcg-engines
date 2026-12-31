//
// Guardian's Defense (ac-st3-009) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/guardian-s-defense.generated.ts";

export const GuardianSDefense = defineCard(acPrintedCard, {
  attachRestriction: {
    text: "Only Warcry.",
    host: { type: "card", cardTypes: ["clash"], characterName: "Warcry" },
  },
  abilities: [
    {
      kind: "static",
      condition: { type: "selfAttached" },
      text: "The attached Clash gets +0/+1.",
      statMod: { target: { type: "self" }, defense: 1 },
    },
    {
      kind: "activated",
      condition: { type: "selfAttached" },
      text: "Engage and exhaust the attached Clash to stop a chosen opposing Clash from attacking this turn.",
      counter: "play",
      cost: { kind: "exhaust", engage: true, target: { type: "self" } },
      effects: [
        {
          type: "preventAttacking",
          target: {
            type: "card",
            cardTypes: ["clash"],
            zones: ["clash"],
            controller: "opponent",
            chosen: true,
          },
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
