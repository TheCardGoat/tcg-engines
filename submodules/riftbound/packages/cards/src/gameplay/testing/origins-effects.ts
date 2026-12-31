import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import type { Domain } from "@tcg/riftbound-types";
export const fields = ["ogn-280-298", "ogn-297-298"];
export const runeIds: Record<Domain, string> = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
export const resources = () =>
  Object.values(runeIds).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
export function fund(game: RiftboundTestEngine, cardId: string) {
  const cost = getGameplayCard(cardId).cost;
  game.energy("p1", cost.energy);
  if (cost.power) game.power("p1", runeIds[cost.domains[0]], cost.power);
}
export function play(game: RiftboundTestEngine, cardId: string, targets: string[][] = []) {
  fund(game, cardId);
  const id = game.id("p1", cardId, "hand");
  game.playerOne.play(id, { targets });
  return id;
}
