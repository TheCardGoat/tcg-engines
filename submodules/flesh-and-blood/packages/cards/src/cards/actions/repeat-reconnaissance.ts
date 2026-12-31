import { attackActionFilter } from "@tcg/flesh-and-blood-types";
import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/repeat-reconnaissance.generated.ts";
import { stealth } from "../shared/keywords.ts";

export const repeatReconnaissance = definePitchFamily(fabPitchFamilies["repeat-reconnaissance"], {
  keywords: [stealth],
  abilities: () => ({
    recover: {
      kind: "static",
      limit: { count: 1, per: "chain-link" },
      staticKind: "triggered",
      trigger: {
        kind: "event-and-state",
        event: {
          name: "defend",
          actor: { kind: "any" },
          observes: { kind: "source", selector: "defended-attack" },
        },
        state: {
          type: "and",
          conditions: [
            {
              type: "control-object",
              zones: ["hero"],
              filter: { typeBox: { types: ["Hero"] }, moniker: "Uzuri" },
            },
            {
              type: "compare-amount",
              amount: { type: "count", what: "cards-defending" },
              comparison: { op: "gte", value: 2 },
            },
          ],
        },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "optional",
          effect: {
            type: "move-card",
            target: {
              selector: "object",
              declared: "at-resolution",
              player: "controller",
              zones: ["graveyard"],
              count: 1,
              filter: attackActionFilter({ cost: { op: "eq", value: 2 } }),
            },
            to: { zone: "deck", position: "bottom" },
          },
        },
      },
    },
  }),
});
export const {
  red: repeatReconnaissanceRed,
  yellow: repeatReconnaissanceYellow,
  blue: repeatReconnaissanceBlue,
} = repeatReconnaissance.cards;
