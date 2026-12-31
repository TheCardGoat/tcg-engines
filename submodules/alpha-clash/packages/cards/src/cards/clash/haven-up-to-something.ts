//
// Haven, Up to Something (ac-sotv-029) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/haven-up-to-something.generated.ts";

export const HavenUpToSomething = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Put target non-Unrivaled Relic card that costs two or less from your Oblivion into your Accessory Zone. If you do, add a Collection Counter to up to one Relic you control.",
    },
  ],
});
