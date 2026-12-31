import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
export const song = "rad-151-167",
  encore = "rad-152-167",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  recruit = "ven-t04";
export const runes = {
  order: "ogn-214-298",
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
};
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [
          ...Object.values(runes).flatMap((cardId) =>
            Array.from({ length: 10 }, () => ({ cardId })),
          ),
          ...(p1.board ?? []),
        ],
      },
      p2,
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}
export function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function id(g: RiftboundTestEngine, printing = song) {
  const source = g.id("p1", printing, "legend");
  return `${source}:${g.state.cards[source].version}:playDiscount:native`;
}
export function discountAction(g: RiftboundTestEngine, paid: string[], printing = song) {
  const key = id(g, printing);
  return {
    type: "play" as const,
    card: g.id("p1", encore, "hand"),
    modes: [0, 2],
    targets: [[g.id("p2", big, "board")], []],
    playDiscounts: [key],
    playDiscountPayments: { [key]: paid },
  };
}
export function fund(g: RiftboundTestEngine, cardId: string) {
  const c = getGameplayCard(cardId).cost;
  g.energy("p1", c.energy);
  if (c.power) g.power("p1", runes[c.domains[0]], c.power);
}
