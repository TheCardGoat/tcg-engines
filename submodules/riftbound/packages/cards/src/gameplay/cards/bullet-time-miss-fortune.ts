import type { CanonicalCardDefinition } from "../definition.ts";
import { battlefield, spell, damage } from "../behaviors-helpers.ts";

/** Bullet Time, Miss Fortune */
export const card: CanonicalCardDefinition = {
  id: "ogn-268-298",
  printings: ["ogn-268-298"],
  behavior: spell(
    [
      { type: "payPower", key: "bulletTime" },
      {
        type: "damage",
        amount: { paid: "bulletTime" },
        to: { atBattlefield: 0, relation: "enemy" },
      },
    ],
    [{ kind: "battlefield" }],
    "action",
  ),
};
