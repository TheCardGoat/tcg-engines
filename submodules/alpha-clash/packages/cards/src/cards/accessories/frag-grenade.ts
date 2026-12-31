//
// Frag Grenade (ac-st3-005) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { toss, enemyHost, spent } from "../../authoring/grenades.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/frag-grenade.generated.ts";

export const FragGrenade = defineCard(acPrintedCard, {
  abilities: [
    toss,
    {
      kind: "triggered",
      text: "When the opposing host attacks, deal 3 damage to it or target opposing Contender, then send this to Oblivion.",
      condition: enemyHost,
      trigger: { event: "attackDeclared" },
      effects: [
        {
          type: "chooseOne",
          prompt: "Frag Grenade",
          options: [
            {
              label: "Attached Clash card",
              effects: [
                {
                  type: "dealDamage",
                  amount: 3,
                  damageType: "non-clash",
                  target: { type: "attacking" },
                },
              ],
            },
            {
              label: "Opposing Contender",
              effects: [
                {
                  type: "dealDamage",
                  amount: 3,
                  damageType: "non-clash",
                  target: {
                    type: "declared",
                    index: 0,
                    selector: { type: "contender", controller: "opponent" },
                  },
                },
              ],
            },
          ],
        },
        spent,
      ],
    },
  ],
});
