import type { CanonicalCardDefinition } from "../definition.ts";
import type { Effect } from "@tcg/riftbound-types";

/** Scrutinizing Scope */
export const card: CanonicalCardDefinition = {
  id: "rad-064-167",
  printings: ["rad-064-167"],
  behavior: {
    effects: [],
    activated: [
      {
        cost: { energy: 1, power: 0, domains: [] },
        exhaust: true,
        targets: [{ kind: "player", relation: "enemy" }],
        effects: [
          {
            type: "choose",
            publicChoice: true,
            player: { target: 0 },
            options: (["unit", "gear", "spell", "rune", "battlefield", "legend"] as const).map(
              (kind) => ({
                label: kind,
                effects: [
                  { type: "inspectDeck", amount: 1, reveal: true, remainder: "scopeTop" },
                  { type: "remember", key: "scopeCard", from: { selected: "scopeTop" } },
                  {
                    type: "ifRemembered",
                    key: "scopeCard",
                    kind,
                    effects: [{ type: "recycleCards", to: { selected: "scopeTop" } }],
                    otherwise: [{ type: "drawCards", to: { selected: "scopeTop" } }],
                  },
                ] satisfies Effect[],
              }),
            ),
          },
        ],
      },
    ],
  },
};
