import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/spike-slasher.generated.ts";
import { stealth } from "../shared/keywords.ts";

export const spikeSlasher = definePitchFamily(fabPitchFamilies["spike-slasher"], {
  keywords: [stealth],
  abilities: () => ({
    discount: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "attack",
          actor: { kind: "any" },
          observes: { kind: "source", selector: "attack" },
        },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "modify-numeric",
          property: "cost",
          op: "subtract",
          amount: 1,
          duration: "this-chain-link",
          target: { selector: "this-attack" },
          appliesTo: {
            next: { typeBox: { types: ["Attack Reaction"] } },
            events: ["play"],
            count: { type: "all" },
          },
        },
      },
    },
  }),
});
export const { red: spikeSlasherRed } = spikeSlasher.cards;
