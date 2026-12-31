import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/kheprius-between-worlds.generated.ts";
const friendly = {
  type: "card",
  zones: ["clash"],
  controller: "friendly",
  cardTypes: ["clash"],
} as const;
const bounce = {
  type: "selectCards",
  target: friendly,
  min: 0,
  max: 1,
  then: [{ type: "returnToHand", target: { type: "selected" } }],
} as const;
export const KhepriusBetweenWorlds = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: You may return a Clash card. With a closed Portal it must cost one.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "conditional",
          condition: { type: "portal", open: true },
          then: [bounce],
          otherwise: [{ ...bounce, target: { ...friendly, costAtMost: 1, costAtLeast: 1 } }],
        },
      ],
    },
    {
      kind: "activated",
      text: "Counter - Attack: U to remove a Scarab and optionally ready a Clash card.",
      counter: "attack",
      cost: { kind: "resources", cost: { total: 1, pips: { blue: 1 } } },
      effects: [
        {
          type: "removeCountersAmong",
          min: 0,
          max: 1,
          target: { type: "card", zones: ["clash"], controller: "opponent", cardTypes: ["clash"] },
          counter: "scarab",
          then: [
            {
              type: "selectCards",
              target: friendly,
              min: 0,
              max: 1,
              then: [{ type: "ready", target: { type: "selected" } }],
            },
          ],
        },
      ],
    },
  ],
});
