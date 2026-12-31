import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const bomb = "token:bomb",
  demo = "rad-001-167",
  big = "ogn-088-298",
  rune = "ogn-214-298",
  salvage = "ogn-224-298";
export function setup(enemy = true) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [demo, salvage],
        board: [
          { cardId: bomb, location: "battlefield:0" },
          { cardId: bomb, location: "battlefield:0" },
          { cardId: bomb, location: "battlefield:1" },
          ...Array.from({ length: 8 }, () => ({ cardId: rune })),
        ],
      },
      p2: {
        board: [
          { cardId: bomb, location: "battlefield:0" },
          ...(enemy ? [{ cardId: big, location: "battlefield:0" as const }] : []),
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}
export function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 80 });
}
export function kill(g: RiftboundTestEngine) {
  g.energy("p1", 2);
  g.power("p1", rune);
  g.playerOne.play(g.id("p1", salvage, "hand"), { targets: [[g.ids("p1", bomb, "board")[0]]] });
  settle(g);
}
