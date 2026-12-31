import { ourRelics } from "../../authoring/nexus.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/syndicate-attendant.generated.ts";

const names = { type: "count", distinctNames: true, target: ourRelics } as const;
export const SyndicateAttendant = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Gain +1/+1 for each differently named Relic you control.",
      statMod: { target: { type: "self" }, attack: names, defense: names },
    },
    {
      kind: "triggered",
      trigger: { event: "victory" },
      text: "Victory: Put a Relic costing two or less into play from hand or Oblivion.",
      effects: [
        {
          type: "selectCards",
          target: { ...ourRelics, zones: ["hand", "oblivion"], costAtMost: 2 },
          min: 1,
          max: 1,
          moveRequirement: "accessory",
          then: [
            {
              type: "tutor",
              target: { type: "selected", zones: ["hand", "oblivion"] },
              destination: "accessoryZone",
              controller: "friendly",
            },
          ],
        },
      ],
    },
  ],
});
