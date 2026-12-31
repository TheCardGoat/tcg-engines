import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/thragor-closing-in.generated.ts";

export const ThragorClosingIn = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["sentinel"] }],
  keywords: ["close-combat"],
  replay: { text: "Play this card from your Oblivion." },
  playCondition: {
    text: "Only play this card from your Oblivion.",
    condition: { type: "selfInZone", zone: "oblivion" },
  },
  abilities: [
    {
      kind: "static",
      text: "This cannot attack Contenders.",
      attackRestriction: { target: { type: "self" }, onlyCardTypes: ["clash"] },
    },
    {
      kind: "triggered",
      text: "At the end of your turn, put this card into your Oblivion.",
      trigger: { event: "endOfTurn" },
      effects: [{ type: "sendToOblivion", target: { type: "self" } }],
    },
  ],
});
