import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const consult = "rad-025-167",
  burst = "rad-028-167",
  life = "rad-029-167",
  unit = "ogn-219-298",
  rune = "ogn-042-298",
  gear = "ogn-090-298";
export function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [consult, burst, life],
        board: [
          { cardId: unit },
          { cardId: unit, ready: false },
          { cardId: gear },
          { cardId: rune },
        ],
        runeDeck: [rune, rune],
      },
      p2: { board: [{ cardId: unit }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}
export function settle(g: RiftboundTestEngine) {
  g.settle({ maxActions: 60 });
}
