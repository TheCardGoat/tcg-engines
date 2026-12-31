import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/alpha-aster-master-artificer.generated.ts";

export const AlphaAsterMasterArtificer = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "If the Portal is open on entry, may draw.",
      trigger: { event: "enterPlay" },
      condition: { type: "portal", open: true },
      optional: true,
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "triggered",
      text: "May activate the Portal when you play a non-Trap Accessory.",
      trigger: { event: "cardPlayed", cardType: "accessory" },
      observer: { controller: "friendly", cardTypes: ["accessory"], excludeSubtypes: ["trap"] },
      optional: true,
      effects: [{ type: "activatePortal" }],
    },
  ],
});
