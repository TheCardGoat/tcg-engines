import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  keyword,
  testRunes,
  runeBoard,
} from "../../../../engine/src/index.ts";
import type { DeckList, PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
export const cape = "sfd-190-221",
  crown = "sfd-191-221",
  requiem = "sfd-192-221",
  unit = "ogn-219-298",
  mech = "ogn-088-298";
export const runes = testRunes;
export function setup(
  p1: PlayerFixture = {},
  p2: PlayerFixture = {},
  fields = ["ogn-278-298", "ogn-295-298"],
) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    fields,
  );
}
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
  settle(game);
}
export function equip(
  game: RiftboundTestEngine,
  gear: string,
  target: string,
  player: PlayerId = "p1",
) {
  game.power(player, runes.fury);
  game.asPlayer(player).activate(gear, 0, { targets: [[target]] });
  settle(game);
}
export function detach(game: RiftboundTestEngine, gear: string, target: string) {
  cast(game, "sfd-011-221", [[target], [gear]]);
  expect(game.state.prompt?.type).toBe("choice");
  game.playerOne.chooseOption(1);
  settle(game);
}
export function count(game: RiftboundTestEngine, id: string) {
  return keyword(game.state, game.state.cards[id], "ganking");
}
export function deck(): DeckList {
  const fillers = [
    "044",
    "049",
    "051",
    "052",
    "054",
    "055",
    "056",
    "059",
    "061",
    "065",
    "066",
    "067",
  ];
  return {
    legend: "sfd-189-221",
    champion: "sfd-058-221",
    main: [...fillers.flatMap((n) => Array<string>(3).fill(`ogn-${n}-298`)), cape, crown, requiem],
    runes: [...Array<string>(6).fill(runes.calm), ...Array<string>(6).fill(runes.mind)],
    battlefields: ["ogn-278-298", "ogn-280-298", "ogn-297-298"],
  };
}
