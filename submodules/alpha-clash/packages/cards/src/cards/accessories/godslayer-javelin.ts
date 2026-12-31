//
// Godslayer Javelin (ac-tp1-035) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { detachJavelin } from "../../authoring/war.ts";
const victim = {
  type: "declared",
  index: 0,
  optional: true,
  selector: { type: "card", zones: ["clash"], cardTypes: ["clash"], controller: "opponent" },
} as const;
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/godslayer-javelin.generated.ts";

export const GodslayerJavelin = defineCard(acPrintedCard, {
  keywords: ["unrivaled"],
  attachRestriction: {
    text: "Attach only to a Torque or War Contender.",
    host: {
      type: "card",
      zones: ["contender"],
      cardTypes: ["contender"],
      characterNames: ["Torque", "War"],
    },
  },
  abilities: [
    {
      kind: "static",
      text: "Attached Contender gets +2/+0 and may detach this on Attack.",
      condition: { type: "selfAttached" },
      statMod: { target: { type: "self" }, attack: 2, defense: 0 },
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          trigger: { event: "attackDeclared" },
          text: "Detach Godslayer Javelin to deal two damage to your Contender and send up to one opposing Clash to Oblivion? Exclusive gives your Contender +2/+2.",
          optional: true,
          effects: [
            detachJavelin([
              {
                type: "dealDamage",
                target: { type: "contender", controller: "friendly" },
                damageType: "non-clash",
                amount: 2,
              },
              { type: "bindTarget", binding: "victim", target: victim },
              {
                type: "conditional",
                condition: { type: "boundCardHasKeyword", binding: "victim", keyword: "exclusive" },
                then: [
                  { type: "sendToOblivion", target: victim },
                  {
                    type: "conditional",
                    condition: { type: "movedCountAtLeast", value: 1 },
                    then: [
                      {
                        type: "modifyStats",
                        target: { type: "contender", controller: "friendly" },
                        attack: 2,
                        defense: 2,
                        duration: "startOfGrantedNextTurn",
                      },
                    ],
                  },
                ],
                otherwise: [{ type: "sendToOblivion", target: victim }],
              },
            ]),
          ],
        },
      },
    },
  ],
});
