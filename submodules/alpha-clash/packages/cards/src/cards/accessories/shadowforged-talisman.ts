import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/shadowforged-talisman.generated.ts";
export const ShadowforgedTalisman = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Clash cards you control get +1/+0 until end of turn.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "modifyStats",
          target: { type: "card", controller: "friendly", cardTypes: ["clash"], zones: ["clash"] },
          attack: 1,
          defense: 0,
          duration: "endOfTurn",
        },
      ],
    },
    { kind: "static", text: "Players can't play Clash Buffs.", preventClashBuffs: true },
  ],
});
