import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/jian-of-the-east.generated.ts";
export const JianOfTheEast = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  attachRestriction: {
    text: "Only a Cao Ling Clash.",
    host: { type: "card", cardTypes: ["clash"], nameIncludes: "Cao Ling" },
  },
  abilities: [
    {
      kind: "static",
      text: "Attached Clash gets +2/+2 and a once-per-turn Counter - Attack: Ready and obstruct if able.",
      condition: { type: "selfAttached" },
      statMod: { target: { type: "self" }, attack: 2, defense: 2 },
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "activated",
          text: "Counter - Attack: Ready this card. It must obstruct this clash if able. Once per turn.",
          counter: "attack",
          oncePerTurn: true,
          effects: [
            { type: "ready", target: { type: "self" } },
            { type: "requireObstruction", target: { type: "self" } },
          ],
        },
      },
    },
    {
      kind: "triggered",
      text: "Enter: Target friendly Cao Ling Clash gets +1/+1 until end of turn.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "chooseTarget",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            zones: ["clash"],
            nameIncludes: "Cao Ling",
          },
          effects: [
            {
              type: "modifyStats",
              target: {
                type: "card",
                controller: "friendly",
                cardTypes: ["clash"],
                zones: ["clash"],
                nameIncludes: "Cao Ling",
                chosen: true,
              },
              attack: 1,
              defense: 1,
              duration: "endOfTurn",
            },
          ],
        },
      ],
    },
  ],
});
