import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/continued-coercion.generated.ts";
import { stealth, goAgain } from "../shared/keywords.ts";

export const continuedCoercion = definePitchFamily(fabPitchFamilies["continued-coercion"], {
  keywords: [stealth],
  abilities: () => ({
    leavesLink: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "move-zone",
          actor: { kind: "any" },
          observes: { kind: "source", selector: "moved-object" },
          from: ["combat-chain"],
        },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "grant-property",
          property: { kind: "keyword", keyword: goAgain },
          duration: "this-chain-link",
          target: { selector: "this-attack" },
        },
      },
    },
  }),
});
export const { yellow: continuedCoercionYellow } = continuedCoercion.cards;
