//
// Sinister San Francisco (ac-ks-ac1-098) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/sinister-san-francisco.generated.ts";

export const SinisterSanFrancisco = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Whenever an (Alpha symbol) Clash card you control is dealt non-clash damage, it gets +2/+2 until end of turn.",
      trigger: {
        event: "dealtNonClashDamage",
      },
      observer: {
        controller: "friendly",
        affiliations: ["alpha"],
      },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "eventCard",
            zones: ["clash"],
          },
          attack: 2,
          defense: 2,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
