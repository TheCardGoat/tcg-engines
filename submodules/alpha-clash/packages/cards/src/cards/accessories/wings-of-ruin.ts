import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/wings-of-ruin.generated.ts";

export const WingsOfRuin = defineCard(acPrintedCard, {
  deckRestrictions: [{ affiliations: ["harbinger"] }],
  abilities: [
    {
      kind: "static",
      text: "The holder has one more attack and Siege 1.",
      condition: { type: "selfAttached" },
      statMod: { target: { type: "self" }, attack: 1 },
      grantKeyword: { target: { type: "self" }, keyword: "siege", value: 1 },
    },
    {
      kind: "static",
      text: "The holder gains Flight on Portal activation.",
      condition: { type: "selfAttached" },
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          text: "Gain Flight for this turn.",
          trigger: { event: "portalActivated" },
          effects: [
            {
              type: "gainKeyword",
              target: { type: "self" },
              keyword: "flight",
              duration: "endOfTurn",
            },
          ],
        },
      },
    },
  ],
});
