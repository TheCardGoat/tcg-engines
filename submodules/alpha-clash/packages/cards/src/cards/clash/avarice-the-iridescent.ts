import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/avarice-the-iridescent.generated.ts";

import { enemyAccessories, ourAccessories, outnumbered } from "../../authoring/nexus.ts";
export const AvariceTheIridescent = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "triggered",
      text: "If outnumbered on Accessories, control target opposing Accessory until Avarice leaves play.",
      trigger: { event: "enterPlay" },
      condition: outnumbered,
      effects: [
        {
          type: "takeControl",
          target: { ...enemyAccessories, chosen: true },
          duration: "untilSourceLeaves",
        },
      ],
    },
    {
      kind: "activated",
      phase: "primary",
      text: "Pay GG and send an Accessory to give target Clash +2/+0 and Breakthrough this turn.",
      cost: { kind: "resources", cost: { total: 2, pips: { green: 2 } } },
      sendCost: { amount: 1, target: ourAccessories },
      effects: [
        {
          type: "modifyStats",
          target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
          attack: 2,
          duration: "endOfTurn",
        },
        {
          type: "gainKeyword",
          target: {
            type: "declared",
            index: 0,
            selector: { type: "card", zones: ["clash"], cardTypes: ["clash"] },
          },
          keyword: "breakthrough",
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
