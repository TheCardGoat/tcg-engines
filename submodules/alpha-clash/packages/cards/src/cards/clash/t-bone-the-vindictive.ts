//
// T-Bone, the Vindictive (ac-ac1-076) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/t-bone-the-vindictive.generated.ts";

export const TBoneTheVindictive = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "Counter - Play: The next time a Clashground would enter play, you may send this card to Oblivion to return that Clashground to its owner's hand. It does not enter play.",
      activation: "hand",
      counter: "play",
      condition: {
        type: "answeredPlayCardType",
        cardType: "clashground",
      },
      effects: [
        {
          type: "optional",
          prompt:
            "Send T-Bone, the Vindictive to Oblivion to return that Clashground to its owner's hand?",
          effects: [
            {
              type: "negate",
              toZone: "hand",
            },
            {
              type: "sendToOblivion",
              target: {
                type: "self",
              },
            },
          ],
        },
      ],
    },
  ],
});
