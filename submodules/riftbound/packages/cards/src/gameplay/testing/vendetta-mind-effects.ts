import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const drake = "ven-048-166",
  mesmerize = "ven-052-166",
  gate = "ven-150-166",
  unit = "ogn-219-298",
  gear = "unl-138-219",
  rune = "ogn-089-298";
export function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [drake, mesmerize, gate],
        deck: [unit, unit],
        board: [
          { cardId: unit, ready: false },
          { cardId: gear, ready: false },
          ...Array.from({ length: 6 }, () => ({ cardId: rune })),
        ],
      },
      p2: {
        board: [
          { cardId: unit, ready: false },
          { cardId: gear, ready: false },
          { cardId: rune, ready: false },
        ],
      },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
export function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function fund(g: RiftboundTestEngine, energy: number) {
  g.energy("p1", energy);
  g.power("p1", rune);
}
