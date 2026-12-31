import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/instants/revere-the-copper-idol.generated.ts";
import { legendary } from "../shared/keywords.ts";

export const revereTheCopperIdol = definePitchFamily(fabPitchFamilies["revere-the-copper-idol"], {
  keywords: [legendary],
  abilities: () => ({
    returnToDeck: {
      kind: "static",
      staticKind: "triggered",
      functionalZones: ["banished"],
      trigger: {
        kind: "event-and-state",
        event: {
          name: "banish",
          actor: { kind: "any" },
          observes: { kind: "source", selector: "moved-object" },
        },
        state: {
          type: "binding-matches",
          binding: "boostBanished",
          filter: { hasStatus: "from-boosting" },
        },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "sequence",
          steps: [
            {
              type: "move-card",
              target: { selector: "self" },
              to: { zone: "deck", position: "bottom" },
            },
            { type: "shuffle", player: "controller", zone: "deck" },
          ],
        },
      },
    },
    recycle: {
      kind: "resolution",
      effect: {
        type: "sequence",
        steps: [
          {
            type: "move-card",
            target: {
              selector: "object",
              declared: "at-resolution",
              player: "controller",
              zones: ["banished"],
              count: { type: "up-to", amount: 3 },
              filter: {
                typeBox: { types: ["Action"], supertypes: ["Mechanologist"] },
                differentNames: true,
              },
            },
            to: { zone: "deck", position: "bottom" },
          },
          { type: "shuffle", player: "controller", zone: "deck" },
        ],
      },
    },
  }),
});
export const { blue: revereTheCopperIdolBlue } = revereTheCopperIdol.cards;
