import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/avarice-s-allies.generated.ts";

import { ourRelics } from "../../authoring/nexus.ts";
export const AvariceSAllies = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "+1/+1 for each friendly Relic.",
      statMod: {
        target: { type: "source" },
        attack: { type: "count", target: ourRelics },
        defense: { type: "count", target: ourRelics },
      },
    },
    {
      kind: "triggered",
      text: "On Defeat return target non-Unrivaled Relic from your Oblivion to your hand.",
      trigger: { event: "defeated" },
      effects: [
        {
          type: "returnToHand",
          target: {
            ...ourRelics,
            zones: ["oblivion"],
            chosen: true,
            excludeKeywords: ["unrivaled"],
          },
        },
      ],
    },
  ],
});
