import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const decree = "ven-131-166",
  legend = "ven-147-166",
  rune = "ogn-214-298",
  unit = "ogn-219-298",
  chaos = "ogs-018-024",
  gear = "ogn-181-298",
  chaosRune = "ogn-166-298";
export function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        legend,
        hand: [decree],
        board: [
          { cardId: unit },
          { cardId: chaos },
          { cardId: gear },
          ...Array.from({ length: 6 }, () => ({ cardId: rune })),
        ],
      },
      p2: { board: [{ cardId: unit }, { cardId: chaos }, { cardId: gear }, { cardId: chaosRune }] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
export function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function fund(g: RiftboundTestEngine) {
  g.energy("p1", 2);
  g.power("p1", rune);
}
