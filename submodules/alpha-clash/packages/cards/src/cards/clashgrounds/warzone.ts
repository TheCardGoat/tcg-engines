//
// Warzone (ac-ac2-101) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/warzone.generated.ts";

export const Warzone = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "Counter - Play: You may only activate this effect when an opponent plays a Clashground. Send that Clashground to Oblivion. It does not enter play. Then send this Clashground to Oblivion.",
      counter: "play",
      condition: {
        type: "answeredPlayCardType",
        cardType: "clashground",
        opponentOnly: true,
      },
      effects: [
        { type: "sendIncomingInsteadOfEntering" },
        {
          type: "sendToOblivion",
          target: { type: "self" },
        },
      ],
    },
    {
      kind: "triggered",
      text: "At the end of each player's turn, that player may ready up to one (Harbinger symbol) Clash card they control.",
      trigger: {
        event: "endOfTurn",
        eachPlayer: true,
      },
      effects: [
        {
          type: "playerChoice",
          controller: "active",
          effects: [
            {
              type: "selectCards",
              prompt: "You may ready up to one Harbinger Clash card",
              target: {
                type: "card",
                controller: "friendly",
                cardTypes: ["clash"],
                affiliations: ["harbinger"],
                zones: ["clash"],
                status: "engaged",
              },
              min: 0,
              max: 1,
              then: [{ type: "ready", target: { type: "selected", zones: ["clash"] } }],
            },
          ],
        },
      ],
    },
    {
      kind: "static",
      text: "(Harbinger symbol) Clash cards get +1/+0.",
      statMod: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
          affiliations: ["harbinger"],
        },
        attack: 1,
      },
    },
  ],
});
