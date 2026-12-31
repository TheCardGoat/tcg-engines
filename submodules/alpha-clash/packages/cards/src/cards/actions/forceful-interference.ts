import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/forceful-interference.generated.ts";
const remove = {
  type: "removeCountersAmong",
  min: 1,
  max: 1,
  target: {
    type: "card",
    zones: ["contender", "clash", "accessory", "clashground"],
    controller: "friendly",
  },
} as const;
const accessory = {
  type: "card",
  zones: ["clash", "accessory"],
  cardTypes: ["accessory"],
  chosen: true,
} as const;
export const ForcefulInterference = defineCard(acPrintedCard, {
  effects: [],
  modes: [
    {
      label: "Remove a Streak Counter to send an Accessory",
      effects: [
        { ...remove, counter: "streak", then: [{ type: "sendToOblivion", target: accessory }] },
      ],
    },
    {
      label: "Remove any counter to send a Relic",
      effects: [
        {
          ...remove,
          then: [{ type: "sendToOblivion", target: { ...accessory, subtypes: ["relic"] } }],
        },
      ],
    },
  ],
});
