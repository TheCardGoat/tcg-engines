//
// Cherry Bomb, Unimpressed (ac-tp1-027) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { NOVA_TOKEN_NAMES } from "../../authoring/tokens.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/cherry-bomb-unimpressed.generated.ts";

export const CherryBombUnimpressed = defineCard(acPrintedCard, {
  selfCostReduction: {
    pips: {
      red: {
        type: "count",
        target: {
          type: "card",
          controller: "friendly",
          zones: ["accessory", "clash"],
          cardTypes: ["accessory"],
          subtypes: ["relic"],
          exactNames: NOVA_TOKEN_NAMES,
          tokenOnly: true,
        },
      },
    },
  },
  abilities: [
    {
      kind: "static",
      text: "You may only play one [Cherry Bomb, Unimpressed] per turn.",
      playLimit: { controller: "friendly", amount: 1, names: ["Cherry Bomb, Unimpressed"] },
    },
  ],
});
