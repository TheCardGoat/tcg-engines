import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

export const sandspinner = "ven-001-166",
  mother = "ven-032-166",
  rune = "ogn-007-298";
export function setup(card: string, count: number) {
  return new RiftboundTestEngine(
    {
      p1: { board: [{ cardId: card }, ...Array.from({ length: count }, () => ({ cardId: rune }))] },
      p2: { board: Array.from({ length: 8 }, () => ({ cardId: rune })) },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
export function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 50 });
}
