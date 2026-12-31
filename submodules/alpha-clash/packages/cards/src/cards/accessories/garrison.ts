//
// Garrison (ac-ac4-138) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/garrison.generated.ts";

export const Garrison = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "If the Portal is closed, Contenders can't attack or be engaged.",
      condition: { type: "portal", open: false },
      contenderLockout: { text: "If the Portal is closed, Contenders can't attack or be engaged." },
    },
  ],
});
