import { expect } from "vitest";

import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
export const legend = "rad-143-167",
  realm = "rad-144-167",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  gear = "rad-123-167",
  small = "rad-131-167",
  order = "ogn-214-298";
export const runes = [
  order,
  "ogn-007-298",
  "ogn-042-298",
  "ogn-089-298",
  "ogn-126-298",
  "ogn-166-298",
];
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [
          ...runes.flatMap((cardId) => Array.from({ length: 10 }, () => ({ cardId }))),
          ...(p1.board ?? []),
        ],
      },
      p2,
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}
export function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function add(g: RiftboundTestEngine, payment: string, printing = legend) {
  const action = {
    type: "activate" as const,
    card: g.id("p1", printing, "legend"),
    ability: 0,
    costs: [[payment]],
  };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
}
export const remaining = (g: RiftboundTestEngine) =>
  g.state.players.p1.permanentPlayPower?.universal ?? 0;
