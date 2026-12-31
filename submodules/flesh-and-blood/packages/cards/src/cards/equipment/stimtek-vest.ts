import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/equipment/stimtek-vest.generated.ts";
import { bladeBreak } from "../shared/keywords.ts";

export const stimtekVest = defineCard(fabCardIdentitiesByCanonicalId["rLTdrcJ9nMD7FzNBKDr8L"], {
  keywords: [bladeBreak],
  abilities: {
    bonus: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event-and-state",
        event: {
          name: "complete-contract",
          actor: { kind: "player", player: "ability-controller" },
          observes: { kind: "none" },
        },
        state: {
          type: "control-object",
          zones: ["hero"],
          filter: { typeBox: { types: ["Hero"] }, moniker: "Uzuri" },
        },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "optional",
          effect: { type: "destroy", target: { selector: "self" } },
          then: { type: "gain-resources", amount: 2 },
        },
      },
    },
  },
});
