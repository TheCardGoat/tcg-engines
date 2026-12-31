//
// Conquest, Suppressing the Enemy (ac-sotv-023) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/conquest-suppressing-the-enemy.generated.ts";

export const ConquestSuppressingTheEnemy = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "The next [Conquest] card you play this turn is reduced by Fire. If the defending playerWhite resource count is higher than yours, exhaust target resource they control.",
    },
  ],
});
