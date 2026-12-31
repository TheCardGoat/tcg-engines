import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/amalgamight-swarming.generated.ts";
import { merge } from "../../authoring/synthoria.ts";
const friendly = {
  type: "card",
  zones: ["clash", "clashground", "accessory", "contender"],
  controller: "friendly",
  planets: ["Synthoria"],
} as const;
const distinct = { type: "count", target: friendly, distinctNames: true } as const;
export const AmalgamightSwarming = defineCard(acPrintedCard, {
  keywordValues: { merge: 3 },
  alternateCost: merge(3),
  counterTags: ["counter-play"],
  abilities: [
    {
      kind: "static",
      text: "Attack and defense count your uniquely named Synthoria cards.",
      setInitialStats: { target: { type: "source" }, attack: distinct, defense: distinct },
    },
    {
      kind: "triggered",
      trigger: { event: "enterPlay" },
      text: "Trigger - Enter: Add this card's defense to your Clash cards until end of turn.",
      effects: [
        {
          type: "modifyStats",
          target: { type: "card", zones: ["clash"], controller: "friendly", cardTypes: ["clash"] },
          defense: { type: "sumProperty", target: { type: "source" }, property: "defense" },
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
