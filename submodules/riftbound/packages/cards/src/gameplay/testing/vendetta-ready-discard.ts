import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const sky = "ven-060-166",
  cat = "ven-071-166",
  gear = "unl-138-219",
  unit = "ogn-219-298",
  wallop = "ogn-146-298",
  rune = "ogn-126-298";
export function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [gear, unit, wallop, wallop],
        board: [
          { cardId: sky },
          { cardId: cat, ready: false },
          { cardId: unit, location: "battlefield:1" },
          ...Array.from({ length: 8 }, () => ({ cardId: rune })),
        ],
      },
      p2: { board: [{ cardId: unit, location: "battlefield:0" }, { cardId: cat }] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
