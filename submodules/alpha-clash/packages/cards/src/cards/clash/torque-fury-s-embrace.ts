//
// Torque, Fury's Embrace (ac-ac3-124) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/torque-fury-s-embrace.generated.ts";

export const TorqueFurySEmbrace = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    // Current official errata and Comprehensive Rulebook v8.0: all damage, Clash target.
    {
      kind: "static",
      text:
        "This card gets +X/+0, where X is equal to the amount of non-clash " +
        "damage dealt this turn.",
      statMod: {
        target: { type: "source" },
        attack: { type: "nonClashDamageDealtThisTurn", controller: "any" },
      },
    },
    {
      kind: "activated",
      text:
        "Once per turn, during your Primary Phase, you may engage this card. " +
        "If you do, deal damage to target Clash card equal to this card's " +
        "attack power.",
      cost: { kind: "engage", target: { type: "self" } },
      oncePerTurn: true,
      phase: "primary",
      effects: [
        {
          type: "dealDamage",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["clash"],
            zones: ["clash"],
            chosen: true,
          },
          amount: { type: "sourceProperty", property: "attack" },
          damageType: "non-clash",
        },
      ],
    },
  ],
});
