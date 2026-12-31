//
// Zhao Li, the Chauffeur (ac-ac3-071) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/zhao-li-the-chauffeur.generated.ts";

export const ZhaoLiTheChauffeur = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Obstruct: You may attach a Weapon costing two or less to another friendly Rogue Clash card for free.",
      trigger: { event: "obstructDeclared" },
      condition: { type: "isObstructor" },
      optional: true,
      effects: [
        {
          type: "chooseTarget",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory"],
            subtypes: ["weapon"],
            zones: ["accessory"],
            costAtMost: 2,
          },
          effects: [
            { type: "bindTarget", binding: "weapon" },
            {
              type: "chooseTarget",
              target: {
                type: "card",
                controller: "friendly",
                cardTypes: ["clash"],
                zones: ["clash"],
                affiliations: ["rogue"],
                excludeSelf: true,
              },
              effects: [
                {
                  type: "attach",
                  weapon: { type: "bound", binding: "weapon" },
                  host: {
                    type: "card",
                    controller: "friendly",
                    cardTypes: ["clash"],
                    zones: ["clash"],
                    affiliations: ["rogue"],
                    excludeSelf: true,
                    chosen: true,
                  },
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
