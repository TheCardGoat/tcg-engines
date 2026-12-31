import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
export const daisy = "unl-196-219",
  curtain = "unl-182-219",
  unit = "ogn-088-298",
  bird = "ogn-216-298",
  cat = "ogn-135-298",
  dog = "sfd-067-221",
  poro = "ogn-013-298",
  retreat = "ogn-104-298";
export const runes = { calm: "ogn-042-298", order: "ogn-214-298", mind: "ogn-089-298" };
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 14 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function castDaisy(game: RiftboundTestEngine, energy: number) {
  game.energy("p1", energy);
  game.power("p1", runes.calm, 2);
  const id = game.id("p1", daisy, "hand");
  game.playerOne.play(id);
  settle(game);
  return id;
}
