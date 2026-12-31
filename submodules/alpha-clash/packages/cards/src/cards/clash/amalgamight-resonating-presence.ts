import { SYNTHORIAN } from "../../authoring/tokens.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/amalgamight-resonating-presence.generated.ts";

export const AmalgamightResonatingPresence = defineCard(acPrintedCard, {
  keywords: ["bound", "resonance"],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: You may return a Synthoria Clash card with Graft attached to this.",
      trigger: { event: "enterPlay" },
      optional: true,
      effects: [
        {
          type: "tutor",
          target: {
            type: "card",
            zones: ["oblivion"],
            controller: "friendly",
            cardTypes: ["clash"],
            planets: ["Synthoria"],
            hasGraft: true,
            chosen: true,
          },
          controller: "friendly",
          destination: "clash",
          graftToSource: true,
        },
      ],
    },
    {
      kind: "static",
      text: "Your non-token Synthoria Clash cards create a Synthorian on Attach.",
      grantAbility: {
        target: {
          type: "card",
          zones: ["clash"],
          controller: "friendly",
          cardTypes: ["clash"],
          planets: ["Synthoria"],
          nonToken: true,
        },
        ability: {
          kind: "triggered",
          text: "Trigger - Attach: Create a Synthorian.",
          trigger: { event: "attached" },
          effects: [{ type: "createTokens", token: SYNTHORIAN, amount: 1 }],
        },
      },
    },
    {
      kind: "static",
      text: "Your Synthorian tokens get Interception.",
      grantKeyword: {
        target: {
          type: "card",
          zones: ["clash"],
          controller: "friendly",
          cardTypes: ["clash"],
          tokenOnly: true,
          exactNames: ["Synthorian"],
        },
        keyword: "interception",
      },
    },
  ],
});
