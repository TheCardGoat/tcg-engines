import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

export const poro = "ven-007-166",
  fiend = "ven-014-166",
  ascetic = "ven-030-166",
  paws = "ven-043-166";
export const fury = "ogn-007-298",
  unit = "ogn-219-298",
  retreat = "ogn-104-298";
export function setup(card: string, hand: string[] = []) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand,
        board: [{ cardId: card }, ...Array.from({ length: 10 }, () => ({ cardId: fury }))],
      },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
export function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function activate(g: RiftboundTestEngine, card: string, energy: number) {
  if (energy) g.energy("p1", energy);
  g.playerOne.activate(g.id("p1", card, "board"), 0);
  settle(g);
}
