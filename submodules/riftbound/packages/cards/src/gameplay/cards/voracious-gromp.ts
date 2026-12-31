import type { CanonicalCardDefinition } from "../definition.ts";
import { hunt } from "../unleashed-helpers.ts";

/** Voracious Gromp */
export const card: CanonicalCardDefinition = {
  id: "unl-100-219",
  printings: ["unl-100-219"],
  behavior: hunt(3),
};
