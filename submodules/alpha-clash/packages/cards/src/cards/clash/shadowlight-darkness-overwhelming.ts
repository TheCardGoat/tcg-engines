//
// Shadowlight, Darkness Overwhelming (ac-ac4-018) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/shadowlight-darkness-overwhelming.generated.ts";

export const ShadowlightDarknessOverwhelming = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "static",
      text: "Each other Clash card's initial attack and defense becomes 2/2.",
      setInitialStats: {
        target: {
          type: "card",
          cardTypes: ["clash"],
          zones: ["clash"],
          controller: "any",
          excludeSelf: true,
        },
        attack: 2,
        defense: 2,
      },
    },
    {
      // Gap: Prevention layering for positive modifiers already present when
      // Enter resolves still needs an official interaction audit.
      kind: "triggered",
      text: "Trigger - Enter: Until end of turn, Clash cards your opponents control can't have their attack or defense power increased by card effects.",
      trigger: { event: "enterPlay" },
      effects: [
        { type: "preventClashStatIncreases", controller: "opponent", duration: "endOfTurn" },
      ],
    },
    {
      // Gap: Mirrored below-initial attack-only buff dependencies use the
      // interpreter's recursion guard; the official simultaneous result
      // has not been established for a cycle between both players' copies.
      kind: "static",
      text: "This card gets +1/+0 for each Clash card your opponents control with attack or defense power lower than their initial attack or defense power.",
      statMod: {
        target: { type: "self" },
        attack: {
          type: "count",
          target: { type: "card", controller: "opponent", cardTypes: ["clash"], zones: ["clash"] },
          belowInitialStats: true,
        },
      },
    },
  ],
});
