import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const rush = "ven-156-166",
  clairvoyance = "ven-056-166",
  rune = "ogn-089-298";
export const deck = [
  "ogn-219-298",
  "ogn-044-298",
  "ogn-088-298",
  "ogn-058-298",
  "ogn-104-298",
  "ogn-146-298",
];
export function setup(card: string, cards = deck, flow = false) {
  const g = new RiftboundTestEngine(
    {
      p1: {
        hand: flow ? [] : [card],
        trash: flow ? [card] : [],
        deck: cards,
        board: Array.from({ length: 10 }, () => ({ cardId: rune })),
      },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
  const original = g.state.players.p1.deck;
  g.energy("p1", flow ? 2 : card === rush ? 1 : 7);
  if (flow) g.power("p1", rune);
  g.playerOne.play(g.id("p1", card, flow ? "trash" : "hand"));
  settle(g);
  return { g, original };
}
export function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 100 });
}
