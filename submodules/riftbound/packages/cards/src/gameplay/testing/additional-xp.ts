import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
export const conscription = "unl-140-219",
  inspector = "unl-164-219",
  small = "ogn-044-298",
  big = "ogn-219-298",
  body = "ogn-126-298",
  chaos = "ogn-166-298",
  order = "ogn-214-298",
  fury = "ogn-007-298",
  mind = "ogn-089-298",
  discipline = "ogn-058-298",
  rush = "sfd-188-221",
  portal = "sfd-078-221",
  retreat = "ogn-104-298",
  nilah = "unl-115-219";
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const game = new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [
          ...Array.from({ length: 16 }, () => ({ cardId: body })),
          ...Array.from({ length: 4 }, () => ({ cardId: chaos })),
          ...Array.from({ length: 2 }, () => ({ cardId: order })),
          { cardId: fury },
          { cardId: mind },
          ...(p1.board ?? []),
        ],
      },
      p2,
    },
    ["ogn-278-298", "ogn-297-298"],
  );
  game.energy("p1", 16);
  game.power("p1", chaos, 4);
  game.power("p1", order, 2);
  game.power("p1", fury);
  game.power("p1", mind);
  return game;
}
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function play(
  game: RiftboundTestEngine,
  cardId: string,
  payAdditional = false,
  targets?: string[][],
) {
  game.playerOne.play(game.id("p1", cardId, "hand"), { payAdditional, targets });
  settle(game);
}
