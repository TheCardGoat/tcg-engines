import type { AcTarget } from "@tcg/alpha-clash-types";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/linn-the-nanite-assassin.generated.ts";

const bounty: AcTarget = {
  type: "declared",
  index: 1,
  optional: true,
  selector: { type: "card", controller: "opponent", zones: ["clash"], cardTypes: ["clash"] },
};

export const LinnTheNaniteAssassin = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Target opponent diminishes one card. Then, you may put one Bounty Counter on target Clash card you don't control.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "effectGroup",
          effects: [
            {
              type: "diminish",
              controller: "opponent",
              amount: 1,
              target: {
                type: "declared",
                index: 0,
                selector: { type: "player", controller: "opponent" },
              },
            },
            {
              type: "conditional",
              condition: { type: "targetIsLegal", target: bounty },
              then: [
                {
                  type: "optional",
                  prompt: "Put a Bounty Counter on the declared Clash?",
                  effects: [{ type: "addCounters", target: bounty, counter: "bounty", amount: 1 }],
                },
              ],
            },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      text: "At the end of your turn, if a Clash with Bounty Counters was defeated, you may return target non-Exclusive cheap Clash from any Oblivion.",
      trigger: { event: "endOfTurn" },
      condition: {
        type: "defeatedCount",
        hasCounter: "bounty",
        comparison: { operator: "gte", value: 1 },
      },
      recheckConditionOnResolution: true,
      optional: true,
      effects: [
        {
          type: "tutor",
          controller: "friendly",
          destination: "clash",
          amount: 1,
          target: {
            type: "declared",
            index: 0,
            optional: true,
            selector: {
              type: "card",
              controller: "any",
              zones: ["oblivion"],
              cardTypes: ["clash"],
              costAtMost: 2,
              excludeKeywords: ["exclusive"],
            },
          },
        },
      ],
    },
  ],
});
