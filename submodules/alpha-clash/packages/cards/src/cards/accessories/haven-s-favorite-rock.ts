//
// Haven's Favorite Rock (ac-ac2-088) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/haven-s-favorite-rock.generated.ts";

export const HavenSFavoriteRock = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "During your resource step, if this card has five or more Collection Counters on it, you may put the top card of your deck into your Resource Zone. (This counts as your one resource per turn.)",
      phase: "resource",
      condition: {
        type: "counterCount",
        counter: "collection",
        comparison: { operator: "gte", value: 5 },
      },
      effects: [
        { type: "lookTopCard", controller: "friendly", binding: "rock-top" },
        {
          type: "tutor",
          controller: "friendly",
          target: { type: "bound", binding: "rock-top" },
          destination: "resource",
          countsAsResourceDeployment: true,
          amount: 1,
        },
      ],
    },
    {
      kind: "static",
      text: "You may look at the top card of your deck any time.",
      lookAtTopDeckCard: true,
    },
  ],
});
