import { RiftboundTestEngine, might, keyword } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";

export const recital = "unl-207-219",
  altar = "unl-208-219",
  waste = "unl-210-219",
  fortress = "unl-212-219",
  unit = "ogn-219-298",
  sprite = "unl-t07",
  big = "ogn-088-298",
  recruit = "ogn-271-298",
  retreat = "ogn-104-298",
  discipline = "ogn-058-298",
  flash = "ogs-011-024",
  sentry = "unl-111-219";
export function setup(field: string, p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => Array.from({ length: 12 }, () => ({ cardId: "ogn-126-298" }));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [field, "ogn-297-298"],
  );
}
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function end(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  settle(game);
}
export function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  game.energy(player, cardId === retreat ? 1 : 2);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
  settle(game);
}
export function strength(game: RiftboundTestEngine, id: string) {
  return might(game.state, game.state.cards[id]);
}
export function shield(game: RiftboundTestEngine, id: string) {
  return keyword(game.state, game.state.cards[id], "shield");
}
export function choose(game: RiftboundTestEngine, targets: string[][] = [], payCost = true) {
  game.asPlayer(game.state.prompt!.player).chooseTargets(targets, { payCost });
  settle(game);
}
