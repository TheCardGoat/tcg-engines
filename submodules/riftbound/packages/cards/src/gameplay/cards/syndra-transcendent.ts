import type { CanonicalCardDefinition } from "../definition.ts";

/** Syndra, Transcendent */
export const card: CanonicalCardDefinition = {
  id: "unl-146-219",
  printings: ["unl-146-219"],
  behavior: {
    effects: [],
    grantSpellRepeat: {
      condition: "sourceInShowdown",
      repeat: { cost: { energy: 2, power: 1, domains: ["chaos"] } },
    },
  },
};
