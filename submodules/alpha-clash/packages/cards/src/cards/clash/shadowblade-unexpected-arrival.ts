//
// Shadowblade, Unexpected Arrival (ac-sotv-032) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/shadowblade-unexpected-arrival.generated.ts";

export const ShadowbladeUnexpectedArrival = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "If your Contender is [Shadowblade], you may remove two Bounty Counters from target card. If you do, this card can't be obstructed until end of turn.",
    },
    {
      kind: "unparsed",
      text: "Engage target Clash card an opponent controls and put a Bounty Counter on it.",
    },
  ],
});
