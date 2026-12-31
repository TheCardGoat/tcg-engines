//
// Torture Device (ac-ac6-065) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/torture-device.generated.ts";

export const TortureDevice = defineCard(acPrintedCard, {
  attachRestriction: {
    text: "Only Cadavros.",
    host: {
      type: "card",
      zones: ["contender"],
      cardTypes: ["contender"],
      characterName: "Cadavros",
    },
  },
  abilities: [
    {
      kind: "static",
      condition: { type: "selfAttached" },
      text: "Cadavros gets +1 attack and heals one for your first friendly Clash sent to Oblivion each turn.",
      statMod: { target: { type: "self" }, attack: 1, defense: 0 },
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          text: "Heal one for your first friendly Clash sent this turn.",
          trigger: { event: "firstOwnClashSent" },
          effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
        },
      },
    },
    {
      kind: "static",
      condition: {
        type: "allOf",
        conditions: [
          { type: "selfAttached" },
          {
            type: "cardCount",
            target: {
              type: "card",
              zones: ["clash"],
              controller: "friendly",
              cardTypes: ["clash"],
              characterName: "Thragor",
            },
            comparison: { operator: "gte", value: 1 },
          },
        ],
      },
      text: "While you control a Thragor Clash, Cadavros gets Necrotic.",
      grantKeyword: { target: { type: "self" }, keyword: "necrotic" },
    },
  ],
});
