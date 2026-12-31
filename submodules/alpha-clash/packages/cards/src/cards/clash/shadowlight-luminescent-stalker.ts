import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/shadowlight-luminescent-stalker.generated.ts";
export const ShadowlightLuminescentStalker = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "triggered",
      text: "Once per turn, when an opposing Clash is defeated during your Primary Phase, you may flip your Contender.",
      trigger: { event: "defeated" },
      observer: { controller: "opponent", cardTypes: ["clash"] },
      condition: {
        type: "allOf",
        conditions: [
          { type: "activeTurn", owner: "friendly" },
          { type: "activePhase", name: "primary" },
        ],
      },
      optional: true,
      oncePerTurn: true,
      effects: [{ type: "flipContender", controller: "friendly" }],
    },
    {
      kind: "static",
      text: "Opposing Clash cards get -2/-0.",
      statMod: {
        target: { type: "card", controller: "opponent", cardTypes: ["clash"], zones: ["clash"] },
        attack: -2,
      },
    },
  ],
});
