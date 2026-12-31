import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, spell } from "../behaviors-helpers.ts";

/** Whirlwind */
export const card: CanonicalCardDefinition = {
  id: "ogn-187-298",
  printings: ["ogn-187-298"],
  behavior: spell([
    {
      type: "selectCards",
      key: "returned",
      player: "opponent",
      from: { board: unit },
      min: 0,
      max: 1,
    },
    { type: "return", to: { selected: "returned" } },
    { type: "selectCards", key: "returned", from: { board: unit }, min: 0, max: 1 },
    { type: "return", to: { selected: "returned" } },
  ]),
};
