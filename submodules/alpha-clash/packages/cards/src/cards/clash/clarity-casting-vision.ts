import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/clarity-casting-vision.generated.ts";

export const ClarityCastingVision = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    { kind: "static", text: "Opponents reveal their top card.", revealOpposingDeckTop: true },
    {
      kind: "triggered",
      text: "On attack, reveal your top card and prevent obstruction if its type matches the defender's.",
      trigger: { event: "attackDeclared" },
      effects: [
        {
          type: "revealTop",
          count: 1,
          controller: "friendly",
          remainder: "topOfDeck",
          bind: "own",
        },
        { type: "lookTopCard", controller: "opponent", binding: "theirs" },
        {
          type: "conditional",
          condition: { type: "sharesBoundType", left: "own", right: "theirs" },
          then: [{ type: "prohibitObstruction" }],
        },
      ],
    },
  ],
});
