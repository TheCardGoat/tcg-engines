//
// Moxie's Light Power Armor (ac-ac1-017) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/moxie-s-light-power-armor.generated.ts";

export const MoxieSLightPowerArmor = defineCard(acPrintedCard, {
  attachRestriction: {
    text: "This card can only be attached to Alpha Hunter Clash cards.",
    host: { type: "card", cardTypes: ["clash"], affiliations: ["alpha-hunter"] },
  },
  abilities: [
    {
      kind: "static",
      text: "Attached Clash card gets +2/+2 and Flight.",
      statMod: { target: { type: "self" }, attack: 2, defense: 2 },
      grantKeyword: { target: { type: "self" }, keyword: "flight" },
    },
  ],
});
