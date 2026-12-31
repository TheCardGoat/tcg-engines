import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/sinai-reacting-quickly.generated.ts";

export const SinaiReactingQuickly = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Challenge: If armed, ready this but do not attack again this turn.",
      trigger: { event: "dealtClashDamageToContender" },
      condition: { type: "hasAttachedWeapon" },
      effects: [
        { type: "ready", target: { type: "self" } },
        { type: "preventAttacking", target: { type: "self" }, duration: "endOfTurn" },
      ],
    },
    {
      kind: "activated",
      text: "Counter - Play: Engage to attach an unattached Weapon costing one or less to target friendly Clash card.",
      counter: "play",
      cost: { kind: "engage", target: { type: "self" } },
      effects: [
        {
          type: "optionalAttach",
          required: true,
          weapon: {
            type: "card",
            zones: ["accessory", "clash"],
            cardTypes: ["accessory"],
            subtypes: ["weapon"],
            unattached: true,
            costAtMost: 1,
          },
          host: {
            type: "declared",
            index: 0,
            selector: {
              type: "card",
              zones: ["clash"],
              controller: "friendly",
              cardTypes: ["clash"],
            },
          },
        },
      ],
    },
  ],
});
