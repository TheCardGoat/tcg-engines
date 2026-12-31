import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
export const amp = "ven-018-166",
  blast = "ven-059-166",
  formula = "ven-062-166",
  poro = "ven-007-166",
  tome = "ven-054-166",
  brittle = "ven-003-166";
export const unit = "ogn-219-298",
  big = "ogn-088-298",
  fury = "ogn-007-298",
  mind = "ogn-089-298";
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [
          ...Array.from({ length: 12 }, () => ({ cardId: fury })),
          ...Array.from({ length: 4 }, () => ({ cardId: mind })),
          ...(p1.board ?? []),
        ],
      },
      p2,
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
