import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/equipment/needlebane-steppers.generated.ts";
import { bladeBreak } from "../shared/keywords.ts";

export const needlebaneSteppers = defineCard(
  fabCardIdentitiesByCanonicalId["TmFzFPCnBznFNdpHqqfHK"],
  {
    keywords: [bladeBreak],
    abilities: {
      daggerDefense: {
        kind: "static",
        staticKind: "triggered",
        trigger: {
          kind: "event",
          event: {
            name: "defend",
            actor: { kind: "any" },
            observes: { kind: "source", selector: "defender" },
            defendedAttack: { typeBox: { subtypes: ["Dagger"] } },
          },
        },
        resolution: {
          kind: "effect",
          effect: {
            type: "modify-numeric",
            property: "defense",
            op: "add",
            amount: 1,
            duration: "this-chain-link",
            target: { selector: "self" },
          },
        },
      },
    },
  },
);
