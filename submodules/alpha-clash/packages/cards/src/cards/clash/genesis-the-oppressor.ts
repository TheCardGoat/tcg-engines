//
// Genesis, the Oppressor (ac-ac4-098) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/genesis-the-oppressor.generated.ts";

export const GenesisTheOppressor = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "If played from the Resource Zone, ready up to two resources.",
      trigger: { event: "enterPlay" },
      condition: { type: "playedFrom", zone: "resource" },
      effects: [
        {
          type: "selectCards",
          target: { type: "card", zones: ["resource"], controller: "friendly" },
          min: 0,
          max: 2,
          then: [{ type: "ready", target: { type: "selected" } }],
        },
      ],
    },
    {
      kind: "activated",
      text: "Engage blue resources to prevent the next clash damage from an attacking Clash card.",
      counter: "attack",
      effects: [
        {
          type: "selectCards",
          target: {
            type: "card",
            zones: ["resource"],
            controller: "friendly",
            status: "ready",
            colors: ["blue"],
            faceDown: false,
          },
          min: 0,
          max: {
            type: "count",
            target: { type: "card", zones: ["resource"], controller: "friendly" },
          },
          then: [
            { type: "engage", target: { type: "selected" } },
            {
              type: "preventNextGlobalDamage",
              damageType: "clash",
              duration: "endOfClash",
              amount: { type: "selectedCount" },
              target: {
                type: "card",
                zones: ["clash"],
                cardTypes: ["clash"],
                attacking: true,
                chosen: true,
              },
            },
          ],
        },
      ],
    },
    {
      kind: "activated",
      text: "Engage resources to prevent the next non-clash damage to a friendly Contender or Clash card.",
      counter: "play",
      effects: [
        {
          type: "selectCards",
          target: { type: "card", zones: ["resource"], controller: "friendly", status: "ready" },
          min: 0,
          max: {
            type: "count",
            target: { type: "card", zones: ["resource"], controller: "friendly" },
          },
          then: [
            { type: "engage", target: { type: "selected" } },
            {
              type: "preventNextDamage",
              target: { type: "contenderOrClash", controller: "friendly", chosen: true },
              damageType: "non-clash",
              duration: "endOfTurn",
              amount: { type: "selectedCount" },
            },
          ],
        },
      ],
    },
  ],
});
