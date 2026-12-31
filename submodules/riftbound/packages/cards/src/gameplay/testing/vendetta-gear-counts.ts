import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const guardian = "ven-064-166",
  specialist = "ven-076-166",
  gear = "unl-138-219",
  cutlass = "ven-073-166",
  rune = "ogn-126-298";
export function setup(count = 2) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [guardian],
        board: [
          { cardId: specialist },
          ...Array.from({ length: count }, () => ({ cardId: gear })),
          ...Array.from({ length: 12 }, () => ({ cardId: rune })),
        ],
      },
      p2: { board: [{ cardId: gear }, { cardId: "ogn-088-298", location: "battlefield:0" }] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
export function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 100 });
}
