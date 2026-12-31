import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/herald-of-hope.generated.ts";
import { phantasm } from "../shared/keywords.ts";

export const heraldOfHope = definePitchFamily(fabPitchFamilies["herald-of-hope"], {
  keywords: [phantasm],
  abilities: () => ({
    soulAndHeal: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "hit",
          actor: { kind: "any" },
          observes: { kind: "source", selector: "attack" },
        },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "sequence",
          steps: [
            { type: "move-card", target: { selector: "self" }, to: { zone: "soul" } },
            { type: "gain-life", amount: 1, target: { selector: "controller" } },
          ],
        },
      },
    },
  }),
});
export const {
  red: heraldOfHopeRed,
  yellow: heraldOfHopeYellow,
  blue: heraldOfHopeBlue,
} = heraldOfHope.cards;
