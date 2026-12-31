import type { AcAbility } from "@tcg/alpha-clash-types";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/clarity-harbinger-of-death.generated.ts";
const lossTrigger = (event: "defeated" | "sentToOblivion"): AcAbility => ({
  kind: "triggered",
  text: "Once during your turn, when another Clash is defeated or sent to Oblivion, you may heal two or Foretell one then draw.",
  trigger: { event },
  observer: { controller: "any", cardTypes: ["clash"], excludeSelf: true },
  condition: { type: "activeTurn", owner: "friendly" },
  oncePerTurn: true,
  oncePerTurnKey: "other-clash-lost",
  optional: true,
  effects: [
    {
      type: "chooseOne",
      options: [
        {
          label: "Gain two health",
          effects: [{ type: "gainHealth", controller: "friendly", amount: 2 }],
        },
        {
          label: "Foretell one, then draw",
          effects: [
            {
              type: "foretell",
              amount: 1,
              then: [{ type: "draw", controller: "friendly", amount: 1 }],
            },
          ],
        },
      ],
    },
  ],
});
export const ClarityHarbingerOfDeath = defineCard(acPrintedCard, {
  keywords: ["unrivaled"],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Each opponent sends a Clash they control to Oblivion.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "playerChoice",
          controller: "opponent",
          effects: [
            {
              type: "selectCards",
              min: 1,
              max: 1,
              moveRequirement: "sendOblivion",
              target: {
                type: "card",
                controller: "friendly",
                zones: ["clash"],
                cardTypes: ["clash"],
              },
              then: [
                {
                  type: "sendToOblivion",
                  target: {
                    type: "selected",
                    zones: ["clash"],
                  },
                },
              ],
            },
          ],
        },
      ],
    },
    {
      kind: "static",
      text: "While engaged, this cannot be sent to Oblivion by opponents' effects.",
      condition: { type: "selfReady", ready: false },
      moveGuard: { target: { type: "self" }, opponentsOnly: true, destinations: ["oblivion"] },
    },
    lossTrigger("defeated"),
    lossTrigger("sentToOblivion"),
  ],
});
