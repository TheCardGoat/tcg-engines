import type { CanonicalCardDefinition } from "../definition.ts";
import { xp, hunt } from "../unleashed-helpers.ts";

/** Herald of Spring */
export const card: CanonicalCardDefinition = {
  id: "unl-034-219",
  printings: ["unl-034-219"],
  behavior: { ...hunt(), triggers: [{ event: "play", effects: [xp(2)] }] },
};
