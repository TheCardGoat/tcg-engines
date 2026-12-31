import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/alternative-strike.generated.ts";
const damage = {
  type: "dealDamage",
  target: { type: "declared", index: 0, selector: { type: "contenderOrClash", controller: "any" } },
  amount: 2,
  damageType: "non-clash",
} as const;
const send = {
  type: "sendToOblivion",
  target: {
    type: "declared",
    index: 0,
    selector: {
      type: "card",
      cardTypes: ["accessory"],
      zones: ["accessory", "clash"],
      excludeSubtypes: ["trap"],
      controller: "any",
    },
  },
} as const;
export const AlternativeStrike = defineCard(acPrintedCard, {
  effects: [],
  modes: [
    { label: "Deal two damage to a Contender or Clash card", effects: [damage] },
    { label: "Send a non-Trap Accessory to Oblivion", effects: [send] },
    {
      label: "Choose both",
      condition: { type: "portal", open: true },
      effects: [damage, { ...send, target: { ...send.target, index: 1 } }],
    },
  ],
});
