//
// Shadowblade, Cybernetic Assassin (ac-ac7-124) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/shadowblade-cybernetic-assassin.generated.ts";

export const ShadowbladeCyberneticAssassin = defineCard(acPrintedCard, {
  symbols: ["destroyer"],
  abilities: [
    {
      kind: "unparsed",
      text: "You may remove a Bounty Counter from a Clash card you don't control. If you do, you may deal X damage to target card where X is the specific resource cost of the card you removed a Bounty Counter from.\nAt the end of your turn, put a Bounty Counter on target Clash card you don't control.",
    },
  ],
});
