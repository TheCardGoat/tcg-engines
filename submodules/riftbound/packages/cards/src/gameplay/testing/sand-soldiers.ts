import { expect } from "vitest";
import type { Domain } from "@tcg/riftbound-types";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import type { Location, PlayerId } from "../../../../engine/src/index.ts";
export const guards = "sfd-154-221",
  arise = "sfd-198-221",
  soldier = "token:sand-soldier";
export const fields = ["ogn-278-298", "ogn-280-298"];
export const runeIds: Record<Domain, string> = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
export const resources = () =>
  [
    "ogn-007-298",
    "ogn-042-298",
    "ogn-089-298",
    "ogn-126-298",
    "ogn-166-298",
    "ogn-214-298",
  ].flatMap((cardId) => Array.from({ length: 10 }, () => ({ cardId })));
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  const cost = getGameplayCard(cardId).cost;
  if (game.state.chain.length && game.state.priority !== player) game.pass();
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runeIds[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
  settle(game);
}
export function place(game: RiftboundTestEngine, location: Location = "p1:base") {
  expect(game.state.prompt?.type).toBe("token");
  game.playerOne.chooseLocation(location);
  settle(game);
}
export function basic(cardId = guards, equipment = 0) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [cardId, "ogn-104-298", "sfd-022-221"],
        board: [
          ...resources(),
          ...Array.from({ length: equipment }, () => ({ cardId: "sfd-095-221" })),
          { cardId: soldier, ready: false },
          { cardId: "ogn-219-298", location: "battlefield:0" },
        ],
      },
      p2: { hand: ["ogn-058-298", "ogn-064-298"], board: resources() },
    },
    fields,
  );
}
export function created(game: RiftboundTestEngine) {
  return game.state.events
    .filter((e) => e.type === "played" && e.card && game.state.cards[e.card].cardId === soldier)
    .map((e) => e.card!);
}
