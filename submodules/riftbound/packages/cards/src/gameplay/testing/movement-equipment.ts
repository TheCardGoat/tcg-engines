import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { Location } from "../../../../engine/src/index.ts";
export const ascendant = "sfd-050-221",
  pursuit = "sfd-184-221",
  blade = "sfd-095-221",
  unitId = "ogn-219-298";
export const fields = ["ogn-278-298", "ogn-280-298"];
export const runes = testRunes;
export const resources = () => runeBoard(8);
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function equip(game: RiftboundTestEngine, gear: string, unit: string) {
  game.power("p1", runes.body);
  game.playerOne.activate(gear, 0, { targets: [[unit]] });
  settle(game);
}
export function play(game: RiftboundTestEngine, id: string, targets: string[][]) {
  const cost = getGameplayCard(id).cost;
  game.energy("p1", cost.energy);
  if (cost.power) game.power("p1", runes[cost.domains[0]], cost.power);
  game.playerOne.play(game.id("p1", id, "hand"), { targets });
  settle(game);
}
export function choose(game: RiftboundTestEngine, option = 0) {
  expect(game.state.prompt?.type).toBe("choice");
  game.playerOne.chooseOption(option);
  settle(game);
}
export function swapFixture() {
  const game = new RiftboundTestEngine(
    {
      p1: {
        hand: ["ogn-104-298", "sfd-011-221"],
        board: [
          ...resources(),
          { cardId: ascendant, ready: false },
          { cardId: unitId, location: "battlefield:0" },
          { cardId: "ogn-044-298" },
          { cardId: blade },
          { cardId: blade },
        ],
      },
      p2: { board: [{ cardId: unitId }] },
    },
    fields,
  );
  const unit = game.id("p1", unitId),
    azir = game.id("p1", ascendant),
    [gear, otherGear] = game.ids("p1", blade);
  equip(game, gear, unit);
  return { game, unit, azir, gear, otherGear };
}
export function swap(game: RiftboundTestEngine, azir: string, unit: string, gear: string) {
  game.power("p1", runes.calm);
  game.playerOne.activate(azir, 0, { targets: [[unit], [gear]] });
}
export function pursuitFixture() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [pursuit, "ogn-104-298", unitId],
        board: [...resources(), { cardId: unitId }, { cardId: blade }, { cardId: "ogn-044-298" }],
      },
      p2: { board: [{ cardId: blade }, { cardId: unitId }] },
    },
    fields,
  );
}
export function pursue(
  game: RiftboundTestEngine,
  unit: string,
  gear?: string,
  destination: Location = "battlefield:0",
) {
  game.energy("p1", 2);
  game.power("p1", runes.fury);
  game.playerOne.play(game.id("p1", pursuit, "hand"), {
    targets: [[unit], gear ? [gear] : []],
    destinations: [destination],
  });
  settle(game);
}
export function conquer(game: RiftboundTestEngine) {
  expect(game.state.showdown?.combat).toBe(false);
  game.pass();
  game.pass();
  settle(game);
}
