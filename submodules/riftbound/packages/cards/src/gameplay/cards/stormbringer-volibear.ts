import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, battlefield, target, spell, damage } from "../behaviors-helpers.ts";

/** Stormbringer, Volibear */
export const card: CanonicalCardDefinition = {
  id: "ogn-250-298",
  printings: ["ogn-250-298"],
  behavior: spell(
    [
      { type: "damage", amount: { might: target }, to: { atBattlefield: 1, relation: "enemy" } },
      { type: "moveToBattlefield", to: target, battlefieldTarget: 1 },
    ],
    [{ ...friendly, base: true }, { kind: "battlefield" }],
  ),
};
