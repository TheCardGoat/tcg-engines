//
// Master Zephyrion, Adept Guardian (ac-ac6-078) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/master-zephyrion-adept-guardian.generated.ts";

export const MasterZephyrionAdeptGuardian = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "unparsed",
      text: "Exclusive",
    },
    {
      kind: "unparsed",
      text: "While this card is ready, it gets Safeguard.",
    },
    {
      kind: "unparsed",
      text: "While your resource count is at least two less than an opponent's, this card gets +3/+3 and \"",
    },
    {
      kind: "unparsed",
      text: "Target opponent can't play Clash Buffs until end of turn\".",
    },
  ],
});
