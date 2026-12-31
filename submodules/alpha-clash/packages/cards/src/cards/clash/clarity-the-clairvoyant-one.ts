//
// Clarity, the Clairvoyant One (ac-ac1-056) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/clarity-the-clairvoyant-one.generated.ts";

export const ClarityTheClairvoyantOne = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Your Contender gains one health.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "gainHealth",
          controller: "friendly",
          amount: 1,
        },
      ],
    },
    {
      kind: "triggered",
      text: "Put a Clash card with an initial resource cost of two or less from the top of your deck into your hand.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "tutor",
          controller: "friendly",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            costAtMost: 2,
            zones: ["deck"],
          },
          destination: "hand",
          amount: 1,
        },
      ],
    },
  ],
});
