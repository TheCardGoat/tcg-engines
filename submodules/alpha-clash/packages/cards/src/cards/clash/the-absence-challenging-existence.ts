import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/the-absence-challenging-existence.generated.ts";

export const TheAbsenceChallengingExistence = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Challenge: Banish the top card of target player's Oblivion.",
      trigger: { event: "dealtClashDamageToContender" },
      effects: [
        {
          type: "banish",
          target: {
            type: "playerCards",
            player: { type: "player", controller: "any", chosen: true },
            selector: { type: "card", zones: ["oblivion"], topOfOblivion: true },
          },
        },
      ],
    },
    {
      kind: "triggered",
      text: "When you trigger a Void effect, this gets Breakthrough until end of turn.",
      trigger: { event: "voidTriggered" },
      effects: [
        {
          type: "gainKeyword",
          keyword: "breakthrough",
          duration: "endOfTurn",
          target: { type: "self" },
        },
      ],
    },
  ],
});
