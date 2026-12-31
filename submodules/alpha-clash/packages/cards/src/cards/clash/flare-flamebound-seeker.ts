//
// Flare, Flamebound Seeker (ac-ac3-138) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/flare-flamebound-seeker.generated.ts";

export const FlareFlameboundSeeker = defineCard(acPrintedCard, {
  keywords: ["flight", "unrivaled"],
  abilities: [
    {
      kind: "activated",
      text: "During your Primary Phase, you may engage this card. If you do, deal one damage to target Contender or Clash card.",
      phase: "primary",
      cost: { kind: "engage", target: { type: "self" } },
      effects: [
        {
          type: "dealDamage",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["clash", "contender"],
            chosen: true,
          },
          amount: 1,
          damageType: "non-clash",
        },
      ],
    },
    {
      kind: "triggered",
      text: "Whenever you play a red card during your Primary Phase, you may ready this card.",
      trigger: { event: "cardPlayed", duringPrimaryPhase: true },
      observer: { controller: "friendly", colors: ["red"] },
      optional: true,
      effects: [{ type: "ready", target: { type: "self" } }],
    },
    {
      kind: "triggered",
      text: "At the end of your turn, if you've dealt at least five damage with this card this turn, search your deck for a [Flare] Clash card and put it into play, then shuffle your deck.",
      trigger: { event: "endOfTurn" },
      condition: { type: "damageDealtThisTurn", comparison: { operator: "gte", value: 5 } },
      effects: [
        {
          type: "chooseOne",
          prompt: "Search for a Flare Clash card (you may find no card)",
          options: [
            {
              label: "Find a Flare Clash card",
              effects: [
                {
                  type: "chooseTarget",
                  prompt: "Choose a Flare Clash card",
                  target: {
                    type: "card",
                    controller: "friendly",
                    zones: ["deck"],
                    cardTypes: ["clash"],
                    nameIncludes: "Flare",
                    excludeKeywords: ["unrivaled"],
                  },
                  effects: [
                    {
                      type: "tutor",
                      controller: "friendly",
                      destination: "clash",
                      target: {
                        type: "card",
                        controller: "friendly",
                        zones: ["deck"],
                        cardTypes: ["clash"],
                        nameIncludes: "Flare",
                        excludeKeywords: ["unrivaled"],
                        chosen: true,
                      },
                    },
                  ],
                },
              ],
            },
            { label: "Find no card", effects: [] },
          ],
        },
        { type: "shuffleDeck", controller: "friendly" },
      ],
    },
  ],
});
