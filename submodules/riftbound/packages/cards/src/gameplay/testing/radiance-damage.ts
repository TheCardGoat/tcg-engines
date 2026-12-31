import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const tracker = "rad-003-167",
  scorched = "rad-006-167",
  sands = "rad-013-167";
export const unit = "ogn-088-298",
  gear = "ogn-090-298",
  rune = "ogn-007-298";
export function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [tracker, scorched, sands],
        board: [
          { cardId: unit },
          { cardId: gear },
          ...Array.from({ length: 10 }, () => ({ cardId: rune })),
        ],
      },
      p2: {
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:1" },
          { cardId: gear },
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}
export function settle(g: RiftboundTestEngine) {
  g.settle({ maxActions: 60 });
}
