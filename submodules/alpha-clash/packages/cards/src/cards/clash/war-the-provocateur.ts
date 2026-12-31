//
// War, the Provocateur (ac-ac2-111) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/war-the-provocateur.generated.ts";

export const WarTheProvocateur = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Whenever this card is dealt clash damage, you may choose one — Deal one damage to another target Clash card. - Activate the Portal.",
      trigger: { event: "dealtClashDamage" },
      optional: true,
      effects: [
        {
          type: "chooseOne",
          prompt: "War, the Provocateur",
          options: [
            {
              label: "Deal one damage to another Clash card",
              effects: [
                {
                  type: "dealDamage",
                  target: { type: "card", controller: "any", cardTypes: ["clash"], chosen: true },
                  amount: 1,
                  damageType: "non-clash",
                },
              ],
            },
            { label: "Activate the Portal", effects: [{ type: "activatePortal" }] },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      text: "Whenever this card is dealt non-clash damage, you may choose one — Deal one damage to another target Clash card. - Activate the Portal.",
      trigger: { event: "dealtNonClashDamage" },
      optional: true,
      effects: [
        {
          type: "chooseOne",
          prompt: "War, the Provocateur",
          options: [
            {
              label: "Deal one damage to another Clash card",
              effects: [
                {
                  type: "dealDamage",
                  target: { type: "card", controller: "any", cardTypes: ["clash"], chosen: true },
                  amount: 1,
                  damageType: "non-clash",
                },
              ],
            },
            { label: "Activate the Portal", effects: [{ type: "activatePortal" }] },
          ],
        },
      ],
    },
  ],
});
