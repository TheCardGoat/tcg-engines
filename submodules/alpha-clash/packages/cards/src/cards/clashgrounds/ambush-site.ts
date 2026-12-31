import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/ambush-site.generated.ts";

// Comprehensive Rulebook v8.0, Appendix B: the bonus is a granted Attach trigger.
export const AmbushSite = defineCard(acPrintedCard, {
  deckRestrictions: [{ affiliations: ["alpha-hunter"] }],
  abilities: [
    {
      kind: "static",
      text: 'Alpha Hunter cards you control get, "Trigger - Attach: This card gets +1/+1 until the end of the next clash."',
      grantAbility: {
        target: { type: "card", controller: "friendly", affiliations: ["alpha-hunter"] },
        ability: {
          kind: "triggered",
          text: "Trigger - Attach: This card gets +1/+1 until the end of the next clash.",
          trigger: { event: "attached" },
          oncePerTurn: true,
          effects: [
            {
              type: "modifyStats",
              target: { type: "self" },
              attack: 1,
              defense: 1,
              duration: "endOfNextClash",
            },
          ],
        },
      },
    },
    {
      kind: "triggered",
      text: "Trigger - Enter: If an opponent's Clashground left play this turn, you may attach a Weapon with a cost of two or less to target card without paying its attach cost.",
      trigger: { event: "enterPlay" },
      condition: { type: "clashgroundLeftPlayThisTurn", controller: "opponent" },
      recheckConditionOnResolution: true,
      effects: [
        {
          type: "optionalAttach",
          weapon: {
            type: "card",
            controller: "friendly",
            zones: ["accessory", "clash"],
            cardTypes: ["accessory"],
            subtypes: ["weapon", "contender-weapon"],
            costAtMost: 2,
          },
          host: { type: "contenderOrClash", controller: "any", chosen: true },
        },
      ],
    },
  ],
});
