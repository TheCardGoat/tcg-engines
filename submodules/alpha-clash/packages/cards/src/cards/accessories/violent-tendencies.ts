//
// Violent Tendencies (ac-ac7-135) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/violent-tendencies.generated.ts";

export const ViolentTendencies = defineCard(acPrintedCard, {
  attachRestriction: {
    text: "Only Mecha Drailia or Alpha Hunter cards.",
    host: {
      type: "card",
      zones: ["clash"],
      cardTypes: ["clash"],
      planetOrAffiliation: { planet: "Mecha Drailia", affiliation: "alpha-hunter" },
    },
  },
  abilities: [
    {
      kind: "static",
      text: "The attached card gets +2/+2 and marks an opposing Clash on attack.",
      condition: { type: "selfAttached" },
      statMod: { target: { type: "self" }, attack: 2, defense: 2 },
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          text: "Put a Bounty Counter on target opposing Clash card.",
          trigger: { event: "attackDeclared" },
          effects: [
            {
              type: "addCounters",
              target: {
                type: "card",
                zones: ["clash"],
                cardTypes: ["clash"],
                controller: "opponent",
                chosen: true,
              },
              counter: "bounty",
              amount: 1,
            },
          ],
        },
      },
    },
  ],
});
