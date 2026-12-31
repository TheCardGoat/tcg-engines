//
// Khagan, Smoldering Striker (ac-ac4-042) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/khagan-smoldering-striker.generated.ts";

export const KhaganSmolderingStriker = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Counter - Play: You may play this card when an opponent plays a Clash card. If you play this card using this effect, send it to Oblivion at the end of turn.",
    },
    {
      kind: "unparsed",
      text: "If you played this card during an opponents' turn, this card gets +1/+0 until end of turn. Then choose target Clash card an opponent controls. Until end of turn, other Clash cards that opponent controls cannot attack until target Clash card attacks.",
    },
  ],
});
