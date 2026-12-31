import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/alpha-aster-the-omnipotent.generated.ts";
import type { AcAbility } from "@tcg/alpha-clash-types";
const loss = (event: "defeated" | "sentToOblivion"): AcAbility => ({
  kind: "triggered",
  text: "Draw at the first qualifying loss on an opponent's turn with the Portal open.",
  trigger: { event },
  observer: { controller: "friendly", cardTypes: ["clash"], affiliations: ["alpha", "harbinger"] },
  condition: {
    type: "allOf",
    conditions: [
      { type: "portal", open: true },
      { type: "activeTurn", owner: "opponent" },
    ],
  },
  healthThreshold: 30,
  oncePerTurn: true,
  oncePerTurnKey: "opposing-loss",
  effects: [{ type: "draw", controller: "friendly", amount: 1 }],
});
export const AlphaAsterTheOmnipotent = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "While the Portal is open, this Contender gets +1/-1.",
      healthThreshold: 30,
      condition: { type: "portal", open: true },
      statMod: { target: { type: "source" }, attack: 1, defense: -1 },
    },
    {
      kind: "activated",
      text: "Engage this Contender to grant the next eligible entry its color abilities.",
      phase: "primary",
      oncePerTurn: true,
      condition: {
        type: "contenderHealth",
        controller: "friendly",
        comparison: { operator: "lte", value: 30 },
      },
      cost: { kind: "engage", target: { type: "source" } },
      effects: [
        {
          type: "grantNextEntry",
          target: {
            type: "card",
            zones: ["clash"],
            cardTypes: ["clash"],
            controller: "friendly",
            affiliations: ["alpha", "harbinger"],
            nonToken: true,
          },
          triggers: {
            black: {
              kind: "triggered",
              text: "Banish up to one card from each Oblivion.",
              trigger: { event: "enterPlay" },
              effects: (["friendly", "opponent"] as const).map((controller) => ({
                type: "selectCards",
                target: { type: "card", zones: ["oblivion"], controller },
                min: 0,
                max: 1,
                then: [{ type: "banish", target: { type: "selected", zones: ["oblivion"] } }],
              })),
            },
            green: {
              kind: "triggered",
              text: "Return the chosen card to its owner's deck under the top card.",
              trigger: { event: "enterPlay" },
              optional: true,
              effects: [
                {
                  type: "tutor",
                  target: { type: "card", zones: ["oblivion"], controller: "any", chosen: true },
                  destination: "secondFromTop",
                  controller: "any",
                },
              ],
            },
            white: {
              kind: "triggered",
              text: "Foretell two.",
              trigger: { event: "enterPlay" },
              effects: [{ type: "foretell", amount: 2 }],
            },
            blue: {
              kind: "triggered",
              text: "Recover a banished Clash costing no more than this Clash.",
              trigger: { event: "enterPlay" },
              effects: [
                { type: "bindTarget", binding: "incoming", target: { type: "source" } },
                {
                  type: "selectCards",
                  target: {
                    type: "card",
                    zones: ["banished"],
                    cardTypes: ["clash"],
                    controller: "friendly",
                    costAtMostBinding: "incoming",
                  },
                  min: 0,
                  max: 1,
                  then: [
                    { type: "returnToHand", target: { type: "selected", zones: ["banished"] } },
                  ],
                },
              ],
            },
            red: {
              kind: "triggered",
              text: "Draw one, then discard one.",
              trigger: { event: "enterPlay" },
              effects: [
                { type: "draw", controller: "friendly", amount: 1 },
                { type: "discard", controller: "friendly", amount: 1 },
              ],
            },
          },
        },
      ],
    },
    loss("defeated"),
    loss("sentToOblivion"),
  ],
});
