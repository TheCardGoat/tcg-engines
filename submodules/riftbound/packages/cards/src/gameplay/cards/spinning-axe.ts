import type { CanonicalCardDefinition } from "../definition.ts";
import { equipment } from "../spiritforged-helpers.ts";

/** Spinning Axe */
export const card: CanonicalCardDefinition = {
  id: "sfd-186-221",
  printings: ["sfd-186-221"],
  behavior: { ...equipment(undefined, true), keywords: { quickDraw: 1, temporary: 1 } },
};
