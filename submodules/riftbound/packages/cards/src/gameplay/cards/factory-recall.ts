import type { CanonicalCardDefinition } from "../definition.ts";

/** Factory Recall */
export const card: CanonicalCardDefinition = {
  id: "sfd-135-221",
  printings: ["sfd-135-221"],
  behavior: {
    timing: "action",
    targets: [{ kind: "gear" }],
    effects: [{ type: "return", to: { target: 0 } }],
  },
};
