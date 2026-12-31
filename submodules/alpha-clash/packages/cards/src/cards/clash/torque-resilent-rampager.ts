import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/torque-resilent-rampager.generated.ts";
export const TorqueResilentRampager = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Whenever non-clash damage is dealt to a friendly Clash, this gets +1/+0 until turn end.",
      trigger: { event: "dealtNonClashDamage" },
      observer: { controller: "friendly", cardTypes: ["clash"] },
      effects: [
        {
          type: "modifyStats",
          target: { type: "source" },
          attack: 1,
          defense: 0,
          duration: "endOfTurn",
        },
      ],
    },
    {
      kind: "triggered",
      text: "Whenever non-clash damage is dealt to your Contender, this gets +1/+0 until turn end.",
      trigger: { event: "contenderDamaged", combatKind: "non-clash" },
      observer: { controller: "friendly", cardTypes: ["contender"] },
      effects: [
        {
          type: "modifyStats",
          target: { type: "source" },
          attack: 1,
          defense: 0,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
