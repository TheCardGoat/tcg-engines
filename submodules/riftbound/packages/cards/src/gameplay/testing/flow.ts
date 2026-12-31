import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
export const brittle = "ven-003-166",
  perfect = "ven-012-166",
  dredge = "ven-049-166",
  design = "ven-051-166",
  onslaught = "ven-081-166",
  unit = "ogn-088-298",
  gear = "unl-138-219",
  counter = "ogn-064-298",
  runes = testRunes;
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(10);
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
export function cast(
  game: RiftboundTestEngine,
  cardId: string,
  from: "hand" | "trash",
  targets: string[][] = [],
) {
  const def = getGameplayCard(cardId),
    cost = from === "trash" ? def.behavior!.flow![0] : def.cost;
  game.energy("p1", cost.energy);
  if (cost.power) game.power("p1", runes[cost.domains[0]], cost.power);
  const id = game.id("p1", cardId, from);
  game.playerOne.play(id, { targets });
  settle(game);
  return id;
}
