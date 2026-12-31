import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId, Location } from "../../../../engine/src/index.ts";
export const exemplar = "rad-155-167",
  standard = "rad-156-167",
  unit = "ogn-219-298",
  deploy = "rad-002-167",
  equipment = "rad-150-167",
  rune = "ogn-007-298";
export const runes = {
  fury: rune,
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
export const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
export function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}
export function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function fund(g: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const c = getGameplayCard(cardId).cost;
  g.energy(player, c.energy);
  if (c.power) g.power(player, c.domains.length ? runes[c.domains[0]] : rune, c.power);
}
export function play(
  g: RiftboundTestEngine,
  cardId: string,
  location: Location = "p1:base",
  player: PlayerId = "p1",
) {
  fund(g, cardId, player);
  const card = g.id(player, cardId, "hand");
  g.asPlayer(player).play(card, { location });
  settle(g);
  return card;
}
