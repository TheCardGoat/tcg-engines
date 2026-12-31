//
// Dragon's Breath (ac-ac7-162) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/dragon-s-breath.generated.ts";

export const DragonSBreath = defineCard(acPrintedCard, {
  symbols: ["dragon"],
  abilities: [
    {
      kind: "activated",
      text: "Engage: Wrath: Deal one damage to every Clash card.",
      cost: { kind: "engage", target: { type: "self" } },
      effects: [
        {
          type: "optional",
          // Wrath (rule 704.29): reveal a [Dragon Symbol] Clash card from the
          // hand with a cost greater than this card's (2), bottom-deck it;
          // declining means the breath never resolves.
          prompt: "Wrath - reveal a [Dragon Symbol] Clash card of cost 3+ from your hand?",
          effects: [
            {
              type: "chooseTarget",
              target: {
                type: "card",
                controller: "friendly",
                cardTypes: ["clash"],
                zones: ["hand"],
                affiliations: ["dragon"],
                costAtLeast: 3,
              },
              prompt: "Reveal a [Dragon Symbol] Clash card of cost 3+",
              effects: [
                { type: "revealCards", target: { type: "card", zones: ["hand"], chosen: true } },
                {
                  type: "returnToDeckBottom",
                  target: { type: "card", zones: ["hand"], chosen: true },
                },
                {
                  type: "dealDamage",
                  target: { type: "card", cardTypes: ["clash"], zones: ["clash"] },
                  amount: 1,
                  damageType: "non-clash",
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
