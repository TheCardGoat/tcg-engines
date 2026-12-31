import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { Domain } from "@tcg/riftbound-types";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import type { PlayerId } from "../../../../engine/src/index.ts";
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
export function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runeIds[cost.domains[0]], cost.power);
}
export function play(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
}
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}

export function bullet(reaction?: string, bonus = false) {
  const game = new RiftboundTestEngine(
    {
      p1: {
        hand: ["ogn-268-298"],
        legend: "ogn-247-298",
        board: [
          ...resources(),
          { cardId: "ogn-040-298" },
          ...(bonus ? [{ cardId: "ogs-001-024" }] : []),
        ],
      },
      p2: {
        hand: reaction ? [reaction] : [],
        board: [
          ...resources(),
          { cardId: "ogn-088-298", location: "battlefield:0" },
          { cardId: "ogn-041-298", location: "battlefield:0" },
          { cardId: "ogn-049-298", location: "battlefield:1" },
        ],
      },
    },
    fields,
  );
  const targets = [game.id("p2", "ogn-088-298"), game.id("p2", "ogn-041-298")];
  play(game, "ogn-268-298", [["battlefield:0"]]);
  return { game, targets };
}
