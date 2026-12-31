import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  activatedAbilities,
  victoryScore,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const baroness = "sfd-201-221",
  gold = "sfd-t03",
  unit = "ogn-219-298";
const runes = testRunes;
function setup(p1: PlayerFixture, p2: PlayerFixture = {}, fields = ["ogn-278-298", "ogn-297-298"]) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    fields,
  );
}

function play(
  game: RiftboundTestEngine,
  card: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  const cost = getGameplayCard(card).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, card, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}

function spend(game: RiftboundTestEngine, id = game.id("p1", gold), player: PlayerId = "p1") {
  game.asPlayer(player).activate(id, 0, { costs: [[id]] });
}
function turn(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  game.settle({ triggerOrder: "listed" });
}
function accept(game: RiftboundTestEngine, paid = true) {
  expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
  game.playerOne.chooseTargets([], { payCost: paid });
  game.settle({ triggerOrder: "listed" });
}
describe("Chem-Baroness", () => {
  for (const points of [0, 4, 5, 7])
    it(`Gold Adds ${points >= 5 ? 1 : 0} extra Energy at score ${points}`, () => {
      const game = setup({ legend: baroness, points, board: [{ cardId: gold }] });
      const id = game.id("p1", gold),
        chain = game.state.chain,
        priority = game.state.priority;
      spend(game, id);
      expect(game.playerOne.state.energy).toBe(points >= 5 ? 1 : 0);
      expect(game.playerOne.state.power.universal).toBe(1);
      expect(game.card(id).zone).toBe("removed");
      expect(game.state.chain).toEqual(chain);
      expect(game.state.priority).toBe(priority);
    });
  for (const points of [5, 6])
    it(`uses the modified Victory Score at score ${points}`, () => {
      const game = setup({ legend: baroness, points, board: [{ cardId: gold }] }, {}, [
        "ogn-276-298",
        "ogn-297-298",
      ]);
      expect(victoryScore(game.state)).toBe(9);
      spend(game);
      expect(game.playerOne.state.energy).toBe(points >= 6 ? 1 : 0);
    });
  it("does not grant a bonus without Chem-Baroness", () => {
    const game = setup({ points: 7, board: [{ cardId: gold }] });
    spend(game);
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.power.universal).toBe(1);
  });
  it("uses its controller's score, not the opponent's", () => {
    const game = setup({ legend: baroness, points: 4, board: [{ cardId: gold }] }, { points: 7 });
    spend(game);
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("does not improve an opponent's Gold", () => {
    const game = setup({ legend: baroness, points: 7 }, { points: 7, board: [{ cardId: gold }] });
    turn(game);
    spend(game, game.id("p2", gold), "p2");
    expect(game.playerTwo.state.energy).toBe(0);
    expect(game.playerTwo.state.power.universal).toBe(1);
  });
  it("improves controlled Gold even when the opponent owns it", () => {
    const game = setup({ legend: baroness, points: 5, board: [{ cardId: gold, owner: "p2" }] });
    const id = Object.values(game.state.cards).find((c) => c.cardId === gold)!.id;
    spend(game, id);
    expect(game.playerOne.state.energy).toBe(1);
    expect(game.playerOne.state.power.universal).toBe(1);
    expect(game.playerTwo.state.energy).toBe(0);
  });
  it("does not improve other cards that Add resources", () => {
    const gem = "ogn-098-298";
    const game = setup({ legend: baroness, points: 5, board: [{ cardId: gem }] });
    const id = game.id("p1", gem);
    game.playerOne.activate(id, 0);
    expect(game.playerOne.state.energy).toBe(1);
  });
  it("does not treat Heimerdinger borrowing Gold's ability as Gold", () => {
    const heimer = "ogn-111-298";
    const game = setup({
      legend: baroness,
      points: 5,
      board: [{ cardId: gold }, { cardId: heimer }],
    });
    const id = game.id("p1", heimer),
      native = getGameplayCard(gold).behavior!.activated![0];
    const ability = activatedAbilities(game.state, game.card(id)).find(
      (a) => JSON.stringify(a.ability) === JSON.stringify(native),
    )!;
    game.playerOne.activate(id, ability.id, { costs: [[id]] });
    expect(game.card(id).zone).toBe("trash");
    expect(game.card(game.id("p1", gold)).zone).toBe("board");
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.power.universal).toBe(1);
  });
  it("offers an exhausted Gold after a friendly hold and remains effective while exhausted", () => {
    const game = setup({
      legend: baroness,
      points: 4,
      board: [{ cardId: unit, location: "battlefield:0" }, { cardId: gold }],
    });
    const initial = game.id("p1", gold),
      legend = game.id("p1", baroness);
    turn(game);
    turn(game);
    expect(game.playerOne.state.points).toBe(5);
    expect(game.card(legend).ready).toBe(true);
    accept(game);
    expect(game.card(legend).ready).toBe(false);
    const created = game.ids("p1", gold, "board").find((id) => id !== initial)!;
    expect(game.card(created)).toMatchObject({
      zone: "board",
      ready: false,
      location: "p1:base",
    });
    spend(game, initial);
    expect(game.playerOne.state.energy).toBe(1);
    game.playerOne.expectFailure({
      type: "activate",
      card: created,
      ability: 0,
      costs: [[created]],
    });
  });
  it("can decline one hold and pay for another in the same scoring step", () => {
    const game = setup({
      legend: baroness,
      board: [
        { cardId: unit, location: "battlefield:0" },
        { cardId: unit, location: "battlefield:1" },
      ],
    });
    turn(game);
    turn(game);
    accept(game, false);
    accept(game);
    expect(game.ids("p1", gold, "board")).toHaveLength(1);
    expect(game.card(game.id("p1", baroness)).ready).toBe(false);
  });
  it("cannot exhaust twice when holding two battlefields", () => {
    const game = setup({
      legend: baroness,
      board: [
        { cardId: unit, location: "battlefield:0" },
        { cardId: unit, location: "battlefield:1" },
      ],
    });
    turn(game);
    turn(game);
    accept(game);
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [], payCost: true });
    accept(game, false);
    expect(game.ids("p1", gold, "board")).toHaveLength(1);
  });
  it("does not trigger on conquering or an enemy hold", () => {
    const game = setup(
      { legend: baroness, board: [{ cardId: unit }] },
      { board: [{ cardId: unit, location: "battlefield:1" }] },
    );
    game.playerOne.move([game.id("p1", unit)], "battlefield:0");
    game.pass();
    game.pass();
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.ids("p1", gold, "board")).toEqual([]);
    turn(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.ids("p1", gold, "board")).toEqual([]);
  });
  it("lets Industrialist replace the created Gold's exhausted entry", () => {
    const game = setup({
      legend: baroness,
      board: [{ cardId: "sfd-171-221" }, { cardId: unit, location: "battlefield:0" }],
    });
    turn(game);
    turn(game);
    accept(game);
    expect(game.card(game.id("p1", gold)).ready).toBe(true);
  });
  it("spends the extra Energy and universal Power on Mastermind's draw ability", () => {
    const mastermind = "sfd-088-221";
    const game = setup({
      legend: baroness,
      points: 5,
      board: [{ cardId: gold }, { cardId: mastermind, location: "battlefield:0" }],
    });
    spend(game);
    game.playerOne.activate(game.id("p1", mastermind), 0);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(1);
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.power.universal).toBe(0);
  });
  it("adds immediately during another spell's chain without changing its order", () => {
    const spell = "ogn-095-298";
    const game = setup({
      legend: baroness,
      points: 5,
      hand: [spell],
      board: [{ cardId: gold }, { cardId: unit }],
    });
    game.playerOne.energy(1);
    game.playerOne.play(game.id("p1", spell, "hand"), { targets: [[game.id("p1", unit)]] });
    const chain = game.state.chain;
    spend(game);
    expect(game.state.chain).toEqual(chain);
    expect(game.playerOne.state.energy).toBe(1);
    game.settle({ triggerOrder: "listed" });
  });
  it("uses bonus Energy during a nested payment and resumes the interrupted resolution", () => {
    const spell = "sfd-034-221",
      counter = "sfd-136-221";
    const game = setup(
      {
        legend: baroness,
        points: 5,
        hand: [spell],
        board: [{ cardId: gold }, { cardId: gold }, { cardId: unit }],
      },
      { hand: [counter] },
    );
    const cost = getGameplayCard(spell).cost;
    game.playerOne.energy(cost.energy);
    if (cost.power) game.playerOne.power(runes[cost.domains[0]], cost.power);
    const original = game.id("p1", spell, "hand");
    game.playerOne.play(original, { targets: [[game.id("p1", unit)]] });
    game.pass();
    play(game, counter, [[original]], "p2");
    expect(game.state.prompt?.type).toBe("effectPayment");
    const resolving = game.state.resolution!.item.id;
    for (const id of game.ids("p1", gold, "board")) {
      spend(game, id);
      expect(game.state.resolution!.item.id).toBe(resolving);
      expect(game.state.prompt?.type).toBe("effectPayment");
    }
    expect(game.playerOne.state.energy).toBe(2);
    expect(game.playerOne.state.power.universal).toBe(2);
    game.playerOne.payEffect(true);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.card(game.id("p1", unit)).modifiers).toContainEqual(
      expect.objectContaining({ amount: 2 }),
    );
  });
  it("supports JSON continuation and suggested Gold activations", () => {
    const game = setup({ legend: baroness, points: 5, board: [{ cardId: gold }] });
    const id = game.id("p1", gold);
    const action = { type: "activate" as const, card: id, ability: 0, costs: [[id]] };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action)).toEqual(
      applyAction(game.state, "p1", action),
    );
    game.act("p1", action);
    expect(game.playerOne.state.energy).toBe(1);
  });
});
