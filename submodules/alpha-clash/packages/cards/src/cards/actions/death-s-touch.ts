import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/death-s-touch.generated.ts";
const victim = {
  type: "declared",
  index: 0,
  selector: { type: "card", cardTypes: ["clash"], zones: ["clash"], costAtMost: 2 },
} as const;
const contender = {
  type: "declared",
  index: 1,
  selector: { type: "contender", controller: "any" },
} as const;
export const DeathSTouch = defineCard(acPrintedCard, {
  effects: [
    { type: "takeControl", target: victim, duration: "endOfTurn" },
    {
      type: "conditional",
      condition: { type: "playedFrom", zone: "oblivion" },
      then: [
        {
          type: "conditional",
          condition: { type: "targetIsLegal", target: contender },
          then: [
            { type: "loseHealth", controller: "any", target: contender, amount: 1 },
            { type: "gainHealth", controller: "friendly", amount: 1 },
          ],
        },
      ],
    },
  ],
});
