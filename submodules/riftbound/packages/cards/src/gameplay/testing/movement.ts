import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import type { PlayerId } from "../../../../engine/src/index.ts";
import type { Domain } from "@tcg/riftbound-types";
export const fields = ["ogn-280-298", "ogn-294-298"];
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
export function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runeIds[cost.domains[0]], cost.power);
}
