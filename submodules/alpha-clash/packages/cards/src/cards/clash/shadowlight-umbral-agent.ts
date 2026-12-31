import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/shadowlight-umbral-agent.generated.ts";
export const ShadowlightUmbralAgent = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "During your Primary Phase, pay B to return this card from Clash to hand.",
      phase: "primary",
      condition: {
        type: "allOf",
        conditions: [
          { type: "portal", open: false },
          { type: "selfInZone", zone: "clash" },
        ],
      },
      cost: { kind: "resources", cost: { total: 1, pips: { black: 1 } } },
      effects: [{ type: "returnToHand", target: { type: "source" } }],
    },
    {
      kind: "static",
      text: "If Portal is open, this card cannot return from Clash to hand.",
      condition: {
        type: "allOf",
        conditions: [
          { type: "portal", open: true },
          { type: "selfInZone", zone: "clash" },
        ],
      },
      moveGuard: { target: { type: "source" }, destinations: ["hand"] },
    },
  ],
});
