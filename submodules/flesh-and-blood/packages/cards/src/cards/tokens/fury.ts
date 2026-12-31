import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/tokens/fury.generated.ts";

export const fury = defineCard(fabCardIdentitiesByCanonicalId["KCrCQbzhcpBPkMrpkGgNh"], {
  abilities: {
    atStart: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "start-phase",
          actor: { kind: "player", player: "ability-controller" },
          observes: { kind: "none" },
        },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "sequence",
          steps: [
            { type: "destroy", target: { selector: "self" } },
            {
              type: "set-status",
              status: "beaten-chest",
              target: {
                selector: "object",
                declared: "at-resolution",
                player: "controller",
                zones: ["hero"],
                count: 1,
              },
            },
          ],
        },
      },
    },
  },
});
