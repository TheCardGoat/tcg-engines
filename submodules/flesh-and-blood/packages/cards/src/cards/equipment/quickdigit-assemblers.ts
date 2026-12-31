import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/equipment/quickdigit-assemblers.generated.ts";
import { bladeBreak } from "../shared/keywords.ts";

export const quickdigitAssemblers = defineCard(
  fabCardIdentitiesByCanonicalId["gmBHHCGFhQcCcpJnFHGnW"],
  {
    keywords: [bladeBreak],
    abilities: {
      assemble: {
        kind: "static",
        staticKind: "triggered",
        trigger: {
          kind: "event",
          event: {
            name: "defend",
            actor: { kind: "any" },
            observes: { kind: "source", selector: "defender" },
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
                zones: ["hand"],
                count: 1,
                filter: { typeBox: { subtypes: ["Item"] }, cost: { op: "eq", value: 0 } },
              },
              to: { zone: "permanent" },
            },
            then: {
              type: "modify-numeric",
              property: "defense",
              amount: 1,
              op: "add",
              duration: "this-chain-link",
              target: { selector: "self" },
            },
          },
        },
      },
    },
  },
);
