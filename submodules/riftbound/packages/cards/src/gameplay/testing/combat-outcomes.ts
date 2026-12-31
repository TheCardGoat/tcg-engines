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
export const trynd = "ogn-034-298",
  symbol = "ogn-227-298";
export function attack(game: RiftboundTestEngine, cards: string[]) {
  game.playerOne.move(cards, "battlefield:0");
  settle(game);
  game.pass();
  game.pass();
}
export function damage(game: RiftboundTestEngine) {
  for (let i = 0; i < 2; i++) {
    const prompt = game.state.prompt;
    if (prompt?.type === "damage") game.asPlayer(prompt.player).assignDamage(prompt.targets);
  }
}

export function tied(symbolOwner: PlayerId = "p1", extraSymbol = false, battlefield = fields[0]) {
  const game = new RiftboundTestEngine(
    {
      p1: {
        hand: ["ogn-050-298", "ogn-022-298"],
        board: [
          ...resources(),
          ...(symbolOwner === "p1"
            ? [{ cardId: symbol }, ...(extraSymbol ? [{ cardId: symbol }] : [])]
            : []),
          { cardId: "ogn-044-298", owner: "p2", buff: 1 },
          { cardId: "ogn-219-298", location: "battlefield:1", damage: 1 },
        ],
      },
      p2: {
        board: [
          ...(symbolOwner === "p2" ? [{ cardId: symbol }] : []),
          { cardId: "ogn-049-298", location: "battlefield:0" },
        ],
      },
    },
    [battlefield, fields[1]],
  );
  play(game, "ogn-050-298", [[game.id("p2", "ogn-049-298")]]);
  settle(game);
  return game;
}
