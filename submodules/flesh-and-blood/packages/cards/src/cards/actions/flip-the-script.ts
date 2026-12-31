import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/flip-the-script.generated.ts";
import { stealth } from "../shared/keywords.ts";

export const flipTheScript = definePitchFamily(fabPitchFamilies["flip-the-script"], {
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
          type: "modify-numeric",
          property: "power",
          op: "add",
          amount: 1,
          duration: "this-chain-link",
          target: { selector: "this-attack" },
        },
      },
    },
  }),
});
export const { blue: flipTheScriptBlue } = flipTheScript.cards;
