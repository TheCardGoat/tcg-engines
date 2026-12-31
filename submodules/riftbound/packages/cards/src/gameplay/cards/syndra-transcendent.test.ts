import { describe, expect, it } from "vitest";
import {
  RiftboundTestEngine,
  applyAction,
  keyword,
  testRunes,
  runeBoard,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const syndra = "unl-146-219",
  unit = "ogn-219-298",
  discipline = "ogn-058-298",
  retreat = "ogn-104-298";
const runes = testRunes;
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "sfd-211-221"],
  );
}

function enter(game: RiftboundTestEngine, cardId = syndra) {
  game.playerOne.move(game.ids("p1", cardId, "board"), "battlefield:0");
  game.settle({ triggerOrder: "listed" });
}
function copies(game: RiftboundTestEngine, cardId = discipline, player: PlayerId = "p1") {
  return keyword(game.state, game.card(game.id(player, cardId, "hand")), "repeat");
}
function play(
  game: RiftboundTestEngine,
  repeat: number[] = [0],
  player: PlayerId = "p1",
  target = game.id(player, syndra, "board"),
) {
  game.asPlayer(player).energy(2 + 2 * repeat.length);
  if (repeat.length) game.asPlayer(player).power(runes.chaos, repeat.length);
  game.asPlayer(player).play(game.id(player, discipline, "hand"), {
    repeat,
    targets: Array.from({ length: repeat.length + 1 }, () => [target]),
  });
}
describe("Syndra, Transcendent", () => {
  it("grants optional Repeat during a noncombat showdown and pays Chaos Power", () => {
    const game = setup({ hand: [discipline], board: [{ cardId: syndra }] });
    enter(game);
    expect(copies(game)).toBe(1);
    play(game);
    expect(game.state.chain).toHaveLength(1);
    expect(game.playerOne.state.finalized).toBe(1);
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.power.chaos ?? 0).toBe(0);
    game.settle({ triggerOrder: "listed" });
    expect(game.might(game.id("p1", syndra, "board"))).toBe(10);
    expect(game.playerOne.state.hand).toHaveLength(2);
    expect(game.playerOne.state.played).toBe(1);
  });
  it("does not require using the granted Repeat", () => {
    const game = setup({ hand: [discipline], board: [{ cardId: syndra }] });
    enter(game);
    play(game, []);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(1);
    expect(game.might(game.id("p1", syndra, "board"))).toBe(8);
  });
  it("does not grant Repeat without a showdown", () => {
    const game = setup({ hand: [discipline], board: [{ cardId: syndra }] });
    expect(copies(game)).toBe(0);
    game.playerOne.energy(4);
    game.playerOne.power(runes.chaos);
    const target = game.id("p1", syndra, "board");
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", discipline, "hand"),
      repeat: [0],
      targets: [[target], [target]],
    });
  });
  it.each(["p1:base", "battlefield:1"] as const)(
    "does not grant from %s during another battlefield's showdown",
    (location) => {
      const game = setup({
        hand: [discipline],
        board: [{ cardId: syndra, location }, { cardId: unit }],
      });
      enter(game, unit);
      expect(copies(game)).toBe(0);
    },
  );
  it("grants the defending controller's spells Repeat during the opponent's turn", () => {
    const game = setup(
      { board: [{ cardId: unit }] },
      { hand: [discipline], board: [{ cardId: syndra, location: "battlefield:0" }] },
    );
    enter(game, unit);
    game.pass();
    expect(copies(game, discipline, "p2")).toBe(1);
    play(game, [0], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.playerTwo.state.hand).toHaveLength(2);
  });
  it("does not grant the opposing player's spells Repeat", () => {
    const game = setup(
      { hand: [discipline], board: [{ cardId: unit }] },
      { board: [{ cardId: syndra, location: "battlefield:0" }] },
    );
    enter(game, unit);
    expect(copies(game)).toBe(0);
  });
  it("uses control rather than ownership for a stolen Syndra", () => {
    const game = setup(
      { board: [{ cardId: unit }], hand: [discipline] },
      { hand: [discipline], board: [{ cardId: syndra, owner: "p1", location: "battlefield:0" }] },
    );
    enter(game, unit);
    expect(copies(game)).toBe(0);
    expect(copies(game, discipline, "p2")).toBe(1);
  });
  it("rejects wrong-domain Power and incomplete repeated targets atomically", () => {
    const game = setup({ hand: [discipline], board: [{ cardId: syndra }] });
    enter(game);
    game.playerOne.energy(4);
    game.playerOne.power(runes.mind);
    const target = game.id("p1", syndra, "board"),
      action = {
        type: "play" as const,
        card: game.id("p1", discipline, "hand"),
        repeat: [0],
        targets: [[target], [target]],
      };
    expect(game.attempt("p1", action)).toMatchObject({ ok: false, state: game.state });
    game.playerOne.power(runes.chaos);
    expect(game.attempt("p1", { ...action, targets: [[target]] })).toMatchObject({
      ok: false,
      state: game.state,
    });
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(2);
  });
  it("adds separate instances for multiple Syndras", () => {
    const game = setup({ hand: [discipline], board: [{ cardId: syndra }, { cardId: syndra }] });
    enter(game);
    expect(copies(game)).toBe(2);
    play(game, [0, 1]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(3);
    expect(game.might(game.id("p1", syndra, "board"))).toBe(12);
  });
  it("combines printed Repeat with Syndra's separately priced instance", () => {
    const frigid = "sfd-066-221",
      game = setup({ hand: [frigid], board: [{ cardId: syndra }, { cardId: unit }] });
    enter(game);
    expect(copies(game, frigid)).toBe(2);
    game.playerOne.energy(6);
    game.playerOne.power(runes.chaos);
    const target = game.id("p1", unit, "board");
    game.playerOne.play(game.id("p1", frigid, "hand"), {
      repeat: [0, 1],
      targets: [[target], [target], [target]],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.might(target)).toBe(0);
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("combines Portal's next-spell grant with the continuing Syndra grant", () => {
    const portal = "sfd-078-221",
      game = setup({
        hand: [discipline, discipline],
        board: [{ cardId: syndra }, { cardId: portal }],
      });
    game.playerOne.power(runes.mind);
    game.playerOne.activate(game.id("p1", portal, "board"), 0);
    game.settle({ triggerOrder: "listed" });
    enter(game);
    expect(copies(game)).toBe(2);
    game.playerOne.energy(6);
    game.playerOne.power(runes.chaos);
    const target = game.id("p1", syndra, "board");
    game.playerOne.play(game.id("p1", discipline, "hand"), {
      repeat: [0, 1],
      targets: [[target], [target], [target]],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.nextSpellRepeat).toBe(0);
    expect(copies(game)).toBe(1);
  });
  it("retains a finalized Repeat after Syndra leaves in response", () => {
    const game = setup({
      hand: [discipline, retreat],
      board: [{ cardId: syndra }, { cardId: unit }],
    });
    enter(game);
    const target = game.id("p1", unit, "board"),
      self = game.id("p1", syndra, "board");
    play(game, [0], "p1", target);
    game.playerOne.energy(1);
    game.playerOne.play(game.id("p1", retreat, "hand"), { targets: [[self]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(self).zone).toBe("hand");
    expect(game.might(target)).toBe(8);
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(2);
  });
  it("removes the grant when the showdown closes", () => {
    const game = setup({ hand: [discipline], board: [{ cardId: syndra }] });
    enter(game);
    expect(copies(game)).toBe(1);
    game.pass();
    game.pass();
    expect(game.state.showdown).toBeUndefined();
    expect(copies(game)).toBe(0);
  });
  it("supports copied Rules Text from Svellsongur as another instance", () => {
    const gear = "sfd-059-221",
      game = setup({ hand: [discipline], board: [{ cardId: syndra }, { cardId: gear }] });
    game.playerOne.energy(1);
    game.playerOne.power(runes.calm);
    game.playerOne.activate(game.id("p1", gear, "board"), 0, {
      targets: [[game.id("p1", syndra, "board")]],
    });
    game.settle({ triggerOrder: "listed" });
    enter(game);
    expect(copies(game)).toBe(2);
    play(game, [0, 1]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(3);
  });
  it("discounts the granted Repeat at a controlled Repeat-discount battlefield", () => {
    const game = setup({
      hand: [discipline],
      board: [{ cardId: syndra }, { cardId: unit, location: "battlefield:1" }],
    });
    enter(game);
    game.playerOne.energy(3);
    game.playerOne.power(runes.chaos);
    const target = game.id("p1", syndra, "board");
    game.playerOne.play(game.id("p1", discipline, "hand"), {
      repeat: [0],
      targets: [[target], [target]],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.hand).toHaveLength(2);
  });
  it("suggests and serializes the added Repeat choices", () => {
    const game = setup({ hand: [discipline], board: [{ cardId: syndra }] });
    enter(game);
    game.playerOne.energy(4);
    game.playerOne.power(runes.chaos);
    const action = game.playerOne.findSuggestedAction(
      (a) =>
        a.type === "play" && a.card === game.id("p1", discipline, "hand") && a.repeat?.includes(0),
    );
    expect(action).toBeDefined();
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action!).ok).toBe(true);
    game.act("p1", action!);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(2);
  });
});
