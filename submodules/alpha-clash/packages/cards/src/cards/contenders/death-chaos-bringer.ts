import type { AcAbility } from "@tcg/alpha-clash-types";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/death-chaos-bringer.generated.ts";
const deathLost = (event: "defeated" | "sentToOblivion"): AcAbility => ({
  kind: "triggered",
  text: "When a Death Clash you control is defeated or sent to Oblivion, you may engage this card. If you do, draw one, then up to one target Clash you control gets +1/+1 until end of turn.",
  healthThreshold: 30,
  trigger: { event },
  observer: { controller: "friendly", characterName: "Death", cardTypes: ["clash"] },
  optional: true,
  cost: { kind: "engage", target: { type: "source" } },
  effects: [
    {
      type: "effectGroup",
      effects: [
        { type: "draw", controller: "friendly", amount: 1 },
        {
          type: "modifyStats",
          target: {
            type: "declared",
            index: 0,
            optional: true,
            selector: {
              type: "card",
              controller: "friendly",
              cardTypes: ["clash"],
              zones: ["clash"],
            },
          },
          attack: 1,
          defense: 1,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
export const DeathChaosBringer = defineCard(acPrintedCard, {
  abilities: [
    deathLost("defeated"),
    deathLost("sentToOblivion"),
    {
      kind: "activated",
      text: "Once per turn, during your Primary Phase, put target black Clash costing two or less from your Oblivion into play. At the end of your turn, banish that card.",
      oncePerTurn: true,
      phase: "primary",
      condition: {
        type: "contenderHealth",
        controller: "friendly",
        comparison: { operator: "lte", value: 10 },
      },
      effects: [
        {
          type: "tutor",
          controller: "friendly",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["oblivion"],
            cardTypes: ["clash"],
            colors: ["black"],
            costAtMost: 2,
            chosen: true,
          },
          destination: "clash",
          banishAtEndOfTurn: true,
        },
      ],
    },
  ],
});
