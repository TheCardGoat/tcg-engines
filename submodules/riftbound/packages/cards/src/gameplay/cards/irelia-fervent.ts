import type { CanonicalCardDefinition } from "../definition.ts";

/** Irelia, Fervent */
export const card: CanonicalCardDefinition = {
  id: "sfd-057-221",
  printings: ["sfd-057-221", "sfd-057a-221", "sfd-225-221", "sfd-225-star-221", "ven-174-166"],
  behavior: {
    effects: [],
    keywords: { deflect: 1 },
    triggers: (["target", "ready"] as const).map((event) => ({
      event,
      byController: true,
      effects: [{ type: "modify", amount: 1, to: "self" }],
    })),
  },
};
