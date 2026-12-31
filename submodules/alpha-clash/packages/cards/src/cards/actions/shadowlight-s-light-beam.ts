import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/shadowlight-s-light-beam.generated.ts";

export const ShadowlightSLightBeam = defineCard(acPrintedCard, {
  effects: [
    { type: "preventClashDamage" },
    { type: "gainHealth", controller: "friendly", amount: 2 },
  ],
});
