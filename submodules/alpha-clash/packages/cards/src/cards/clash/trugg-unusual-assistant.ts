//
// Trugg, Unusual Assistant (ac-ac3-016) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/trugg-unusual-assistant.generated.ts";

export const TruggUnusualAssistant = defineCard(acPrintedCard, {
  abilities: [
    // "You may discard this card from your hand" is the activation cost; the
    // card moves to Oblivion before the buff resolves.
    {
      kind: "activated",
      text: "Once per turn, during your Primary Phase, you may discard this card from your hand. If you do, target [Discarded symbol] Clash card gets +1/+1 until end of turn.",
      cost: { kind: "discardSelf" },
      oncePerTurn: true,
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["clash"],
            affiliations: ["discarded"],
            chosen: true,
          },
          attack: 1,
          defense: 1,
          duration: "endOfTurn",
        },
      ],
    },
    {
      kind: "triggered",
      text: "At the start of your turn, if this card is in your Oblivion, you may banish it. If you do, activate the Portal.",
      trigger: { event: "startOfTurn" },
      condition: { type: "selfInZone", zone: "oblivion" },
      optional: true,
      effects: [{ type: "banish", target: { type: "source" } }, { type: "activatePortal" }],
    },
  ],
});
