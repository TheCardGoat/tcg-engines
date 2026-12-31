import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const shadows = "ven-103-166",
  wind = "ven-106-166",
  unit = "ogn-219-298",
  small = "ven-102-166",
  gear = "ogn-090-298",
  rune = "ogn-166-298",
  stupefy = "ogn-095-298";
export function settle(g: RiftboundTestEngine) {
  g.settle({ maxActions: 60 });
}
export function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [shadows, wind, stupefy],
        trash: [unit, small, gear],
        board: [{ cardId: small }, ...Array.from({ length: 6 }, () => ({ cardId: rune }))],
      },
      p2: {
        trash: [unit, small],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: small, location: "battlefield:1" },
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}
export function fund(g: RiftboundTestEngine) {
  g.energy("p1", 3);
  g.power("p1", rune);
}
