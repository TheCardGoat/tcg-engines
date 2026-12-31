import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/alpha-aster-supreme-overlord.generated.ts";

export const AlphaAsterSupremeOverlord = defineCard(acPrintedCard, {
  keywords: ["interception"],
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "obstructDeclared" },
      text: "Activate the Portal again when obstructing.",
      condition: {
        type: "allOf",
        conditions: [{ type: "isObstructor" }, { type: "portalActivatedThisTurn" }],
      },
      optional: true,
      effects: [{ type: "activatePortal" }],
    },
  ],
});
