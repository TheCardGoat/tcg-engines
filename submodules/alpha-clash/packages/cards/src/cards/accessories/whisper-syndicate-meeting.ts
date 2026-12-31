//
// Whisper Syndicate Meeting (ac-ac6-029) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/whisper-syndicate-meeting.generated.ts";

export const WhisperSyndicateMeeting = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "Banish this card. If you do, draw two cards.",
      counter: "play",
      cost: {
        kind: "engage",
        target: {
          type: "self",
        },
      },
      effects: [
        {
          type: "banish",
          target: {
            type: "self",
          },
        },
        {
          type: "draw",
          controller: "friendly",
          amount: 2,
        },
      ],
    },
  ],
});
