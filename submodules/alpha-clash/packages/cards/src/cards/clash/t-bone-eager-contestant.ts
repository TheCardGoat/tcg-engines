//
// T-Bone, Eager Contestant (ac-ac2-087) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/t-bone-eager-contestant.generated.ts";

export const TBoneEagerContestant = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Ready this card, then it gets +0/+1 until the start of your next turn.",
      trigger: {
        event: "victory",
      },
      effects: [
        {
          type: "ready",
          target: {
            type: "self",
          },
        },
        {
          type: "modifyStats",
          target: {
            type: "self",
          },
          attack: 0,
          defense: 1,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
