import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, keyword, projectGame, applyAction } from "./index.ts";
import type { PlayerFixture, PlayerId, Action } from "./index.ts";
const harpoon = "unl-014-219",
  conquest = "unl-015-219",
  disposal = "unl-103-219",
  stalker = "unl-123-219",
  boon = "unl-125-219",
  shadow = "unl-165-219",
  hound = "unl-167-219",
  sacrifice = "unl-173-219",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  sprite = "unl-t07",
  retreat = "ogn-104-298",
  discipline = "ogn-058-298",
  hourglass = "ogn-077-298",
  wall = "ogn-064-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, field = "ogn-278-298") {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [field, "ogn-297-298"],
  );
}

function start(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
}
function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  start(game, cardId, targets, player);
  game.settle({ triggerOrder: "listed" });
}
function one(game: RiftboundTestEngine) {
  game.pass();
  game.pass();
}
function end(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  game.settle({ triggerOrder: "listed" });
}
function choose(game: RiftboundTestEngine, targets: string[][] = [], payCost = true) {
  game.asPlayer(game.state.prompt!.player).chooseTargets(targets, { payCost });
  game.settle({ triggerOrder: "listed" });
}

function play(
  game: RiftboundTestEngine,
  cardId: string,
  options: Partial<Extract<Action, { type: "play" }>> = {},
) {
  const cost = getGameplayCard(cardId).cost;
  game.playerOne.energy(cost.energy);
  if (cost.power) game.playerOne.power(runes[cost.domains[0]], cost.power);
  game.act("p1", { type: "play", card: game.id("p1", cardId, "hand"), ...options });
  game.settle({ triggerOrder: "listed" });
}
function draws(game: RiftboundTestEngine) {
  return game.state.events.filter((e) => e.type === "draw" && e.player === "p1").length;
}
function discard(game: RiftboundTestEngine, id: string) {
  expect(game.state.prompt).toMatchObject({
    type: "cards",
    reason: "discard",
    player: "p1",
    min: 1,
    max: 1,
  });
  game.playerOne.chooseCards([id]);
  game.settle({ triggerOrder: "listed" });
}
describe("Evershade Stalker and Lunar Boon", () => {
  for (const cardId of [stalker, boon]) {
    it(`${cardId} draws even with no card left to discard`, () => {
      const game = setup({ hand: [cardId] });
      cast(game, cardId);
      expect(game.state.prompt).toBeUndefined();
      expect(draws(game)).toBe(cardId === stalker ? 1 : 2);
      expect(game.playerOne.state.discardedThisTurn ?? 0).toBe(0);
    });
    it(`${cardId} discards during resolution before drawing and preserves hand privacy`, () => {
      const game = setup({ hand: [cardId, hourglass, unit] });
      const discarded = game.id("p1", hourglass, "hand"),
        retained = game.id("p1", unit, "hand");
      cast(game, cardId);
      expect(draws(game)).toBe(0);
      const view = JSON.stringify(projectGame(game.state, "p2"));
      expect(view).not.toContain(hourglass);
      expect(view).not.toContain(JSON.stringify(discarded));
      game.playerOne.expectFailure({ type: "chooseCards", cards: [] });
      game.playerTwo.expectFailure({ type: "chooseCards", cards: [discarded] });
      discard(game, discarded);
      expect(game.card(discarded).zone).toBe("trash");
      expect(game.card(retained).zone).toBe("hand");
      expect(game.playerOne.state.discardedThisTurn).toBe(1);
      expect(draws(game)).toBe(cardId === stalker ? 1 : 2);
    });
  }
  it("a pending discard continues after JSON serialization", () => {
    const game = setup({ hand: [boon, unit] });
    cast(game, boon);
    const id = game.id("p1", unit, "hand");
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", {
      type: "chooseCards",
      cards: [id],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error);
    expect(result.state.players.p1.cardsDrawnThisTurn).toBe(2);
    expect(result.state.cards[id].zone).toBe("trash");
  });
  it("a countered Lunar Boon neither discards nor draws", () => {
    const game = setup({ hand: [boon, unit] }, { hand: [wall] });
    const spell = game.id("p1", boon, "hand"),
      kept = game.id("p1", unit, "hand");
    start(game, boon);
    cast(game, wall, [[spell]], "p2");
    expect(game.card(kept).zone).toBe("hand");
    expect(draws(game)).toBe(0);
  });
  it("a stolen Lunar Boon makes its new controller discard and draw", () => {
    const reversal = "ogn-080-298";
    const game = setup({ hand: [boon, unit] }, { hand: [reversal, hourglass] });
    const spell = game.id("p1", boon, "hand");
    start(game, boon);
    cast(game, reversal, [[spell]], "p2");
    if (game.state.prompt?.type === "spellChoices") {
      game.playerTwo.keepChoices();
      game.settle({ triggerOrder: "listed" });
    }
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "discard", player: "p2" });
    game.playerTwo.chooseCards([game.id("p2", hourglass, "hand")]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerTwo.state.cardsDrawnThisTurn).toBe(2);
    expect(draws(game)).toBe(0);
  });
});
describe("Starhound trash recovery", () => {
  for (const cardId of ["ogn-216-298", "ogn-135-298", "ogn-165-298", "ogn-013-298"])
    it(`recovers ${cardId} without drawing or playing it`, () => {
      const game = setup({ hand: [hound], trash: [cardId] });
      const target = game.id("p1", cardId, "trash");
      cast(game, hound);
      choose(game, [[target]]);
      expect(game.card(target).zone).toBe("hand");
      expect(draws(game)).toBe(0);
      expect(game.playerOne.state.played).toBe(1);
    });
  it("rejects other tribes, board units, and the opponent's trash", () => {
    const cat = "ogn-135-298";
    const game = setup(
      { hand: [hound], trash: [unit, cat], board: [{ cardId: cat }] },
      { trash: [cat] },
    );
    cast(game, hound);
    for (const target of [
      game.id("p1", unit, "trash"),
      game.id("p1", cat, "board"),
      game.id("p2", cat, "trash"),
    ])
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [[target]] });
    choose(game, [[game.id("p1", cat, "trash")]]);
  });
  it("finishes when there is no eligible card", () => {
    const game = setup({ hand: [hound], trash: [unit] });
    cast(game, hound);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });
});
describe("Disposal Order", () => {
  for (const amount of [0, 1, 3])
    it(`recycles ${amount} chosen opponent cards and attributes recycling to that opponent`, () => {
      const game = setup({ hand: [disposal] }, { trash: [unit, hourglass, boon] });
      const selected = game.playerTwo.state.trash.slice(0, amount);
      play(game, disposal, { modes: [0], targets: [selected] });
      for (const id of selected) expect(game.card(id).zone).toBe("deck");
      const events = game.state.events.filter(
        (e) => e.type === "recycled" && selected.includes(e.card ?? ""),
      );
      expect(events).toHaveLength(amount);
      for (const e of events) expect(e.player).toBe("p2");
      expect(draws(game)).toBe(0);
    });
  it("rejects four cards and your own trash, but offers the independent draw mode", () => {
    const game = setup({ hand: [disposal], trash: [unit] }, { trash: [unit, unit, unit, unit] });
    game.playerOne.energy(2);
    const spell = game.id("p1", disposal, "hand");
    for (const targets of [[game.id("p1", unit, "trash")], game.playerTwo.state.trash])
      game.playerOne.expectFailure({ type: "play", card: spell, modes: [0], targets: [targets] });
    game.playerOne.play(spell, { modes: [1] });
    game.settle({ triggerOrder: "listed" });
    expect(draws(game)).toBe(1);
  });
});
describe("Shadow's Call", () => {
  it("grants permanent Temporary, draws two, and kills the unit next own Beginning", () => {
    const game = setup({ hand: [shadow], board: [{ cardId: unit }] });
    const target = game.id("p1", unit, "board");
    cast(game, shadow, [[target]]);
    expect(keyword(game.state, game.card(target), "temporary")).toBe(1);
    expect(draws(game)).toBe(2);
    end(game);
    expect(game.card(target).zone).toBe("board");
    end(game);
    expect(game.card(target).zone).toBe("trash");
  });
  it("rejects an already Temporary unit or an enemy", () => {
    const game = setup(
      { hand: [shadow], board: [{ cardId: sprite }] },
      { board: [{ cardId: unit }] },
    );
    game.playerOne.energy(2);
    const spell = game.id("p1", shadow, "hand");
    for (const target of [game.id("p1", sprite, "board"), game.id("p2", unit, "board")])
      game.playerOne.expectFailure({ type: "play", card: spell, targets: [[target]] });
    expect(game.playerOne.hasSuggestedAction((a) => a.type === "play" && a.card === spell)).toBe(
      false,
    );
  });
  it("still draws when its unit returns to hand in response", () => {
    const game = setup({ hand: [shadow, retreat], board: [{ cardId: unit }] });
    const target = game.id("p1", unit, "board");
    start(game, shadow, [[target]]);
    cast(game, retreat, [[target]]);
    expect(game.card(target).zone).toBe("hand");
    expect(draws(game)).toBe(2);
    expect(keyword(game.state, game.card(target), "temporary")).toBe(0);
  });
});
describe("Sacrifice Mighty payment", () => {
  for (const buff of [0, 1])
    it(`requires five current Might before paying (buff ${buff})`, () => {
      const game = setup({
        hand: [sacrifice],
        board: [{ cardId: unit, buff }],
        runeDeck: [runes.order],
      });
      game.playerOne.energy(1);
      const victim = game.id("p1", unit, "board"),
        spell = game.id("p1", sacrifice, "hand");
      const action = { type: "play" as const, card: spell, costs: [[victim]] };
      const before = game.state;
      expect(game.attempt("p1", action).ok).toBe(!!buff);
      expect(game.playerOne.hasSuggestedAction((a) => a.type === "play" && a.card === spell)).toBe(
        !!buff,
      );
      expect(game.state).toEqual(before);
      if (!buff) return;
      game.act("p1", action);
      expect(game.card(victim).zone).toBe("trash");
      expect(draws(game)).toBe(0);
      game.settle({ triggerOrder: "listed" });
      expect(draws(game)).toBe(2);
      const channels = game.state.events.filter((e) => e.type === "channel");
      expect(channels).toHaveLength(1);
      expect(game.card(channels[0].card!).ready).toBe(false);
    });
  it("uses temporary Might rather than printed Might", () => {
    const game = setup({ hand: [sacrifice, discipline], board: [{ cardId: unit }] });
    const victim = game.id("p1", unit, "board");
    cast(game, discipline, [[victim]]);
    expect(game.might(victim)).toBe(6);
    play(game, sacrifice, { costs: [[victim]] });
    expect(game.card(victim).zone).toBe("trash");
    expect(draws(game)).toBe(3);
  });
  it("can kill a Mighty token but cannot use an enemy unit", () => {
    const game = setup(
      { hand: [sacrifice], board: [{ cardId: sprite, buff: 1 }, { cardId: "unl-077-219" }] },
      { board: [{ cardId: big }] },
    );
    game.playerOne.energy(1);
    const spell = game.id("p1", sacrifice, "hand"),
      token = game.id("p1", sprite, "board");
    game.playerOne.expectFailure({
      type: "play",
      card: spell,
      costs: [[game.id("p2", big, "board")]],
    });
    game.playerOne.play(spell, { costs: [[token]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(token).zone).toBe("removed");
    expect(draws(game)).toBe(2);
  });
  it("a replacement still satisfies the kill cost under Core 203.2", () => {
    const game = setup({ hand: [sacrifice], board: [{ cardId: big }, { cardId: hourglass }] });
    const victim = game.id("p1", big, "board"),
      replacement = game.id("p1", hourglass, "board");
    play(game, sacrifice, { costs: [[victim]] });
    expect(game.card(victim)).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
    expect(game.card(replacement).zone).toBe("trash");
    expect(draws(game)).toBe(2);
  });
  it("rejects a printed Mighty unit whose current Might has been reduced below five", () => {
    const game = setup({ hand: [sacrifice, "unl-066-219"], board: [{ cardId: big }] });
    const victim = game.id("p1", big, "board");
    cast(game, "unl-066-219", [[victim]]);
    game.playerOne.energy(1);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", sacrifice, "hand"),
      costs: [[victim]],
    });
  });
  it("does not refund the killed unit when countered", () => {
    const game = setup(
      { hand: [sacrifice], board: [{ cardId: big }], runeDeck: [runes.order] },
      { hand: [wall] },
    );
    game.playerOne.energy(1);
    const spell = game.id("p1", sacrifice, "hand"),
      victim = game.id("p1", big, "board");
    game.playerOne.play(spell, { costs: [[victim]] });
    cast(game, wall, [[spell]], "p2");
    expect(game.card(victim).zone).toBe("trash");
    expect(draws(game)).toBe(0);
    expect(game.playerOne.state.runeDeck).toHaveLength(1);
  });
});
describe("Conquest draws and Monster Harpoon", () => {
  for (const fields of [0, 1, 2])
    it(`Right of Conquest draws one plus ${fields} controlled battlefields`, () => {
      const game = setup({
        hand: [conquest],
        board: (["battlefield:0", "battlefield:1"] as const)
          .slice(0, fields)
          .map((location) => ({ cardId: unit, location })),
      });
      cast(game, conquest);
      expect(draws(game)).toBe(fields + 1);
    });
  for (const hidden of [false, true])
    it(`Harpoon deals ${hidden ? 4 : 2} based on a currently controlled face-down card`, () => {
      const game = setup(
        { hand: [harpoon, hourglass], board: [{ cardId: unit, location: "battlefield:0" }] },
        { board: [{ cardId: big, location: "battlefield:1" }] },
      );
      if (hidden) {
        game.playerOne.power(runes.calm, 1);
        game.playerOne.hide(game.id("p1", hourglass, "hand"), "battlefield:0");
      }
      const target = game.id("p2", big, "board");
      cast(game, harpoon, [[target]]);
      expect(game.card(target).damage).toBe(hidden ? 4 : 2);
    });
  it("does not count a battlefield controlled by the opponent for Right of Conquest", () => {
    const game = setup(
      { hand: [conquest] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    cast(game, conquest);
    expect(draws(game)).toBe(1);
  });
  it("cannot aim Monster Harpoon at a unit in base", () => {
    const game = setup({ hand: [harpoon], board: [{ cardId: unit }] });
    game.playerOne.energy(1);
    game.playerOne.power(runes.fury, 1);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", harpoon, "hand"),
      targets: [[game.id("p1", unit, "board")]],
    });
  });
  it("checks the hidden card on resolution after the last one is played", () => {
    const game = setup(
      { hand: [harpoon, hourglass], board: [{ cardId: unit, location: "battlefield:0" }] },
      { board: [{ cardId: big, location: "battlefield:1" }] },
    );
    game.playerOne.power(runes.calm, 1);
    game.playerOne.hide(game.id("p1", hourglass, "hand"), "battlefield:0");
    end(game);
    end(game);
    const target = game.id("p2", big, "board");
    start(game, harpoon, [[target]]);
    game.playerOne.play(game.id("p1", hourglass, "hidden"));
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).damage).toBe(2);
  });
});
