import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/pestilence-noxious-one.generated.ts";

const loss = {
  type: "count",
  target: {
    type: "card",
    zones: ["clash"],
    cardTypes: ["clash"],
    controller: "friendly",
    characterName: "Pestilence",
  },
  times: -1,
} as const;

export const PestilenceNoxiousOne = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "While open, may engage after an opposing Clash is defeated to send an Accessory.",
      trigger: { event: "defeated" },
      observer: { controller: "opponent", cardTypes: ["clash"] },
      optional: true,
      cost: { kind: "engage", target: { type: "source" } },
      condition: { type: "portal", open: true },
      effects: [
        {
          type: "sendToOblivion",
          target: {
            type: "card",
            zones: ["accessory", "clash"],
            cardTypes: ["accessory"],
            chosen: true,
          },
        },
      ],
    },
    {
      kind: "triggered",
      text: "On defeat, subtract the number of friendly Pestilence Clash cards from a target's attack and defense.",
      trigger: { event: "defeated" },
      effects: [
        {
          type: "modifyStats",
          target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
          attack: loss,
          defense: loss,
          duration: "endOfClashOrTurn",
        },
      ],
    },
  ],
});
