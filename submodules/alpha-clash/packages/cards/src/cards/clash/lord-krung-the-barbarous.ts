//
// Lord Krung, the Barbarous (ac-cd1-011) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/lord-krung-the-barbarous.generated.ts";

export const LordKrungTheBarbarous = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Ambush, Unrivaled",
    },
    {
      kind: "unparsed",
      text: "Counter - Play / Attack: You may pay BBB. If you do, put this card into play from your Accessory Zone.",
    },
    {
      kind: "unparsed",
      text: "Send target engaged Clash card to Oblivion. If the Clash card had an initial resource cost of four or more, you may put a [Discarded Symbol] Clash card with an initial resource cost of two or less from your Oblivion into play.\nClash cards you control with Ambush may be activated from the Accessory Zone as though the Portal were open.\nIf this card is sent to Oblivion from the Accessory Zone, shuffle this card back into your deck instead. Then target player discards one card.",
    },
  ],
});
