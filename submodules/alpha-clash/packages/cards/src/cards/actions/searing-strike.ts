import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/searing-strike.generated.ts";

export const SearingStrike = defineCard(acPrintedCard, {
  deckRestrictions: [{ affiliations: ["harbinger"] }],
  effects: [
    {
      type: "modifyStats",
      target: { type: "card", hasAttachedWeapon: true, chosen: true },
      attack: 2,
      defense: 1,
      duration: "endOfNextClash",
    },
    {
      type: "grantAbility",
      target: { type: "card", hasAttachedWeapon: true, chosen: true },
      duration: "endOfNextClash",
      ability: {
        kind: "triggered",
        text: "Trigger - Challenge: The defending player discards a Clash card or reveals their hand.",
        trigger: { event: "dealtClashDamageToContender" },
        effects: [
          { type: "discard", controller: "opponent", amount: 1, cardTypes: ["clash"] },
          {
            type: "conditional",
            condition: { type: "discardedCountAtLeast", value: 1 },
            then: [],
            otherwise: [{ type: "revealHand", target: { type: "player", controller: "opponent" } }],
          },
        ],
      },
    },
  ],
});
