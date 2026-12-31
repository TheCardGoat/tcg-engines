import type { CanonicalCardDefinition } from "../definition.ts";
import { trigger } from "../behaviors-helpers.ts";

/** Brynhir Thundersong */
export const card: CanonicalCardDefinition = {
  id: "ogn-026-298",
  printings: ["ogn-026-298"],
  behavior: trigger("play", [{ type: "forbidPlay", player: "opponent" }]),
};
