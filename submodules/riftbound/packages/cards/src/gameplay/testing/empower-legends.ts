import { expect } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
export const soul = "ven-151-166",
  matriarch = "ven-153-166",
  formula = "ven-062-166",
  gear = "unl-138-219",
  unit = "ogn-219-298",
  rune = "ogn-042-298";
export function setup(legend: string, p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        legend,
        ...p1,
        board: [
          ...Array.from({ length: 6 }, () => ({ cardId: rune })),
          { cardId: formula },
          ...(p1.board ?? []),
        ],
      },
      p2: { legend, ...p2 },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
export function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function empowerGear(g: RiftboundTestEngine, target: string) {
  g.playerOne.activate(g.id("p1", formula, "board"), 0, { targets: [[target]] });
  settle(g);
}
export function use(g: RiftboundTestEngine, legend: string, target: string) {
  const id = g.id("p1", legend, "legend");
  const action = {
    type: "activate" as const,
    card: id,
    ability: 0,
    costs: [[id]],
    targets: [[target]],
  };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  expect(g.state.cards[id]).toMatchObject({ empowered: false, ready: false });
  settle(g);
}
