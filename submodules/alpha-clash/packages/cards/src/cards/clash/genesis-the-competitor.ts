//
// Genesis, the Competitor (ac-sotv-028) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/genesis-the-competitor.generated.ts";

export const GenesisTheCompetitor = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "This cannot attack Contenders.",
      attackRestriction: { target: { type: "self" }, onlyCardTypes: ["clash"] },
    },
    {
      kind: "triggered",
      text: "If played from resources, gain Close Combat and Trigger - Defeat until end of turn.",
      trigger: { event: "enterPlay" },
      condition: { type: "playedFrom", zone: "resource" },
      effects: [
        {
          type: "gainKeyword",
          target: { type: "source" },
          keyword: "close-combat",
          duration: "endOfTurn",
        },
        {
          type: "grantAbility",
          target: { type: "source" },
          duration: "endOfTurn",
          ability: {
            kind: "triggered",
            text: "Return this to your Resource Zone engaged.",
            trigger: { event: "defeated" },
            effects: [{ type: "putIntoOwnerResource", target: { type: "source" }, engaged: true }],
          },
        },
      ],
    },
  ],
});
