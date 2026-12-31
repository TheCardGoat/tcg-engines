import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/major-dean-leading-the-elite.generated.ts";

const hunters = {
  type: "card",
  controller: "friendly",
  zones: ["clash"],
  cardTypes: ["clash"],
  affiliations: ["alpha-hunter"],
} as const;

export const MajorDeanLeadingTheElite = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "portalActivated" },
      healthThreshold: 25,
      text: "May engage on Portal to draw with two Alpha Hunter Clash cards, then choose up to one bonus.",
      optional: true,
      cost: { kind: "engage", target: { type: "source" } },
      effects: [
        {
          type: "conditional",
          condition: {
            type: "cardCount",
            target: hunters,
            comparison: { operator: "gte", value: 2 },
          },
          then: [{ type: "draw", controller: "friendly", amount: 1 }],
        },
        {
          type: "chooseOne",
          prompt: "Choose a bonus for Alpha Hunters",
          options: [
            {
              label: "Attack for armed Hunters",
              effects: [
                {
                  type: "modifyStats",
                  target: { ...hunters, hasAttachedWeapon: true },
                  attack: 1,
                  duration: "endOfTurn",
                },
              ],
            },
            {
              label: "Defense",
              effects: [
                { type: "modifyStats", target: hunters, defense: 1, duration: "endOfTurn" },
              ],
            },
            {
              label: "Ready a Hunter without attacking",
              effects: [
                {
                  type: "bindTarget",
                  binding: "readyHunter",
                  target: {
                    type: "card",
                    zones: ["clash"],
                    cardTypes: ["clash"],
                    affiliations: ["alpha-hunter"],
                    status: "engaged",
                    chosen: true,
                  },
                },
                { type: "ready", target: { type: "bound", binding: "readyHunter" } },
                {
                  type: "preventAttacking",
                  target: { type: "bound", binding: "readyHunter" },
                  duration: "endOfTurn",
                },
              ],
            },
            { label: "No bonus", effects: [] },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      trigger: { event: "portalActivated" },
      healthThreshold: 10,
      text: "May engage on Portal to grant Breakthrough to the next friendly Alpha Hunter Clash to receive a Weapon.",
      optional: true,
      cost: { kind: "engage", target: { type: "source" } },
      effects: [{ type: "grantOnNextWeapon", target: hunters, keyword: "breakthrough" }],
    },
  ],
});
