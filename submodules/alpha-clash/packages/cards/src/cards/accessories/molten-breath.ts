//
// Molten Breath (ac-ac7-066) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/molten-breath.generated.ts";

export const MoltenBreath = defineCard(acPrintedCard, {
  deckRestrictions: [{ affiliations: ["dragon"] }],
  abilities: [
    {
      kind: "triggered",
      text: "On attachment, draw a card.",
      trigger: { event: "attached" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "static",
      condition: { type: "selfAttached" },
      text: "The host gains an attack trigger.",
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          trigger: { event: "attackDeclared" },
          text: "On attack, gain one attack this clash and deal one to each defending player's Clash card.",
          effects: [
            { type: "modifyStats", target: { type: "source" }, attack: 1, duration: "endOfClash" },
            {
              type: "dealDamage",
              amount: 1,
              damageType: "non-clash",
              target: {
                type: "card",
                zones: ["clash"],
                cardTypes: ["clash"],
                controller: "opponent",
              },
            },
          ],
        },
      },
    },
  ],
});
