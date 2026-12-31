import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
export const list = "unl-138-219",
  ivern = "unl-177-219",
  cat = "ogn-135-298",
  dog = "sfd-067-221",
  poro = "ogn-013-298",
  bird = "ogn-216-298",
  recall = "sfd-135-221",
  retreat = "ogn-104-298";
export const rune = "ogn-166-298";
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => Array.from({ length: 20 }, () => ({ cardId: rune }));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, hand: p1.hand ?? [list, ivern], board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
export function settle(game: RiftboundTestEngine, close = false) {
  for (let i = 0; i < 100; i++) {
    const s = game.state;
    if (s.prompt?.type === "orderTriggers")
      game.asPlayer(s.prompt.player).orderTriggers(s.prompt.ids);
    else if (s.prompt) return;
    else if (s.chain.length || (close && s.showdown)) game.pass();
    else return;
  }
  throw new Error("Unsettled chain");
}
export function play(game: RiftboundTestEngine, cardId: string, chosenTag: string) {
  const id = game.id("p1", cardId, "hand");
  game.energy("p1", cardId === ivern ? 6 : 1);
  game.playerOne.play(id, { chosenTag });
  settle(game);
  return id;
}
export function activate(game: RiftboundTestEngine, id: string, target: string) {
  game.playerOne.activate(id, 0, { targets: [[target]] });
  settle(game);
}
