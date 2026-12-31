import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/death-charging-through.generated.ts";

export const DeathChargingThrough = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Portal: [Death] cards get +1/+1 until end of turn.",
      trigger: { event: "portalActivated" },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["clash", "contender"],
            zones: ["clash", "contender"],
            characterName: "Death",
          },
          attack: 1,
          defense: 1,
          duration: "endOfTurn",
        },
      ],
    },
    {
      kind: "triggered",
      text: "Trigger - Challenge: You may activate the Portal.",
      trigger: { event: "dealtClashDamageToContender" },
      effects: [
        { type: "optional", prompt: "Activate the Portal?", effects: [{ type: "activatePortal" }] },
      ],
    },
  ],
});
