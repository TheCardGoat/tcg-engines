import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/remote-detonation.generated.ts";
const accessory = {
  type: "declared",
  index: 0,
  selector: {
    type: "card",
    cardTypes: ["accessory"],
    zones: ["accessory", "clash"],
    controller: "friendly",
    nonToken: true,
  },
} as const;
const weapon = {
  type: "declared",
  index: 1,
  selector: {
    type: "card",
    cardTypes: ["accessory"],
    zones: ["accessory", "clash"],
    subtypes: ["weapon"],
    attached: true,
  },
} as const;
export const RemoteDetonation = defineCard(acPrintedCard, {
  effects: [
    { type: "sendToOblivion", target: accessory },
    {
      type: "conditional",
      condition: { type: "movedCountAtLeast", value: 1 },
      then: [{ type: "sendToOblivion", target: weapon }],
    },
  ],
});
