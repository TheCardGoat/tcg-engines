//
// Zephyrstrike (ac-ac6-096) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/zephyrstrike.generated.ts";

export const Zephyrstrike = defineCard(acPrintedCard, {
  attachRestriction: {
    text: "Only Windhoof or Avenging Guy.",
    host: { type: "card", cardTypes: ["clash"], characterNames: ["Windhoof", "Avenging Guy"] },
  },
  abilities: [
    {
      kind: "static",
      condition: { type: "selfAttached" },
      text: "Attached card gets Barrage 2.",
      grantKeyword: { target: { type: "self" }, keyword: "barrage", value: 2 },
    },
  ],
});
