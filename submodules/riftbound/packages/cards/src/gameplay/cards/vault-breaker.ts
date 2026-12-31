import type { CanonicalCardDefinition } from "../definition.ts";

/** Vault Breaker */
export const card: CanonicalCardDefinition = {
  id: "unl-010-219",
  printings: ["unl-010-219"],
  behavior: {
    timing: "action",
    targets: [{ kind: "unit" }],
    effects: [
      { type: "keyword", keyword: "assault", amount: 2, to: { target: 0 } },
      { type: "keyword", keyword: "ganking", amount: 1, to: { target: 0 } },
    ],
  },
};
