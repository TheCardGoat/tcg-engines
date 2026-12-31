import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/war-strife-bringer.generated.ts";
const readyTokens = {
  type: "card",
  controller: "friendly",
  cardTypes: ["clash"],
  zones: ["clash"],
  tokenOnly: true,
  status: "ready",
} as const;
export const WarStrifeBringer = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: You may activate the Portal. Then create two War Minion tokens.",
      trigger: { event: "enterPlay" },
      effects: [
        { type: "optional", prompt: "Activate the Portal?", effects: [{ type: "activatePortal" }] },
        {
          type: "createTokens",
          token: {
            name: "War Minion",
            cardType: "clash",
            attack: 1,
            defense: 1,
            colors: ["red"],
            affiliation: "harbinger",
          },
          amount: 2,
        },
      ],
    },
    {
      kind: "triggered",
      text: "Trigger - Attack: If the Portal is open, you may engage any number of Clash tokens you control. If you do, this gets Breakthrough and +1/+0 per token engaged this way until end of turn.",
      trigger: { event: "attackDeclared" },
      condition: { type: "portal", open: true },
      recheckConditionOnResolution: true,
      optional: true,
      effects: [
        {
          type: "selectCards",
          prompt: "Choose Clash tokens to engage",
          target: readyTokens,
          min: 0,
          max: { type: "count", target: readyTokens },
          then: [
            { type: "engage", target: { type: "selected", zones: ["clash"] } },
            {
              type: "modifyStats",
              target: { type: "source" },
              attack: { type: "count", target: { type: "selected" } },
              defense: 0,
              duration: "endOfTurn",
            },
            {
              type: "gainKeyword",
              target: { type: "source" },
              keyword: "breakthrough",
              duration: "endOfTurn",
            },
          ],
        },
      ],
    },
  ],
});
