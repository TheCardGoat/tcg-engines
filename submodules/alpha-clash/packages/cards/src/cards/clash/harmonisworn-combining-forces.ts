import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/harmonisworn-combining-forces.generated.ts";
import { merge } from "../../authoring/synthoria.ts";
const friendly = {
  type: "card",
  zones: ["clash", "clashground", "accessory", "contender"],
  controller: "friendly",
  planets: ["Synthoria"],
} as const;
export const HarmoniswornCombiningForces = defineCard(acPrintedCard, {
  keywordValues: { merge: 3 },
  alternateCost: merge(3),
  counterTags: ["counter-play"],
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "enterPlay" },
      text: "Trigger - Enter: Prevent non-clash damage to your Synthoria cards this turn.",
      effects: [
        {
          type: "grantProtection",
          target: friendly,
          damageType: "non-clash",
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
