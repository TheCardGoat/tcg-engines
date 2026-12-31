import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions, projectGame } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const help = "sfd-111-221",
  shift = "sfd-200-221",
  unit = "ogn-219-298",
  small = "ogn-044-298",
  big = "ogn-088-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 10 }, () => ({ cardId })));
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-280-298"],
  );
}

function start(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
}
function cast(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  start(game, id, targets, player);
  game.settle({ triggerOrder: "listed" });
}
function select(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  expect(game.state.prompt?.type).toBe("selectCards");
  game.asPlayer(player).chooseCards([id]);
  game.settle({ triggerOrder: "listed" });
}
function hide(game: RiftboundTestEngine) {
  const spell = game.id("p1", help);
  game.playerOne.power(runes.calm);
  game.playerOne.hide(spell, "battlefield:0");
  game.playerOne.endTurn();
  game.settle({ triggerOrder: "listed" });
  game.playerTwo.endTurn();
  game.settle({ triggerOrder: "listed" });
  return spell;
}
describe("Here to Help", () => {
  it("privately selects only a unit, discounts its Energy, and finalizes at a controlled battlefield", () => {
    const game = setup({
      hand: [help, unit, "sfd-095-221"],
      board: [{ cardId: small, location: "battlefield:0" }],
    });
    const chosen = game.id("p1", unit, "hand");
    cast(game, help);
    expect(game.state.prompt).toMatchObject({
      type: "selectCards",
      options: [chosen],
      min: 0,
      max: 1,
    });
    expect(projectGame(game.state, "p2").choiceCards).toBeUndefined();
    game.playerOne.expectFailure({ type: "chooseCards", cards: [game.id("p1", "sfd-095-221")] });
    select(game, chosen);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    // The spell resolved, but its instructed unit play has only been queued.
    expect(game.state.players.p1.finalized).toBe(1);
    expect(game.state.players.p1.played).toBe(1);
    expect(game.state.cards[chosen].zone).toBe("chain");
    expect(game.state.cards[game.id("p1", help)].zone).toBe("trash");
    for (const location of ["p1:base", "battlefield:1"] as const)
      game.playerOne.expectFailure({ type: "play", card: chosen, location });
    game.playerOne.energy(getGameplayCard(unit).cost.energy - 3);
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({ type: "play", card: chosen, location: "battlefield:0" }),
    );
    game.playerOne.play(chosen, { location: "battlefield:0" });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(chosen)).toMatchObject({
      zone: "board",
      ready: false,
      location: "battlefield:0",
    });
    expect(game.state.players.p1.finalized).toBe(2);
    expect(game.state.players.p1.played).toBe(2);
  });
  it("Here to Help queues Lecturing Yordle before its play can trigger the draw", () => {
    const yordle = "ogn-087-298";
    const game = setup({
      hand: [help, yordle],
      deck: [unit],
      board: [{ cardId: small, location: "battlefield:0" }],
    });
    const chosen = game.id("p1", yordle, "hand");
    const top = game.playerOne.state.deck[0];
    cast(game, help);
    select(game, chosen);
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p1" });
    expect(game.card(chosen).zone).toBe("chain");
    expect(game.playerOne.state).toMatchObject({ finalized: 1, played: 1 });
    expect(game.card(top).zone).toBe("deck");

    game.playerOne.play(chosen, { location: "battlefield:0" });
    expect(game.card(chosen).zone).toBe("board");
    expect(game.playerOne.state).toMatchObject({ finalized: 2, played: 2 });
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.chain[0].source.id).toBe(chosen);
    expect(game.card(top).zone).toBe("deck");
    game.resolveChain();
    expect(game.card(top).zone).toBe("hand");
  });
  it("keeps Power costs and Energy above the discount", () => {
    const game = setup({
      hand: [help, big],
      board: [{ cardId: small, location: "battlefield:0" }],
    });
    const chosen = game.id("p1", big, "hand");
    cast(game, help);
    select(game, chosen);
    const action = { type: "play" as const, card: chosen, location: "battlefield:0" as const },
      cost = getGameplayCard(big).cost;
    game.playerOne.expectFailure(action);
    game.playerOne.energy(cost.energy - 3);
    if (cost.power) {
      game.playerOne.expectFailure(action);
      game.playerOne.power(runes[cost.domains[0]], cost.power);
    }
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("allows declining and restores a selected card if there is no legal battlefield", () => {
    const game = setup({ hand: [help, help, unit] });
    cast(game, help);
    game.playerOne.chooseCards([]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.pendingPlays ?? []).toEqual([]);
    cast(game, help);
    const chosen = game.id("p1", unit, "hand");
    select(game, chosen);
    const actions = [...suggestedActions(game.state, "p1")];
    expect(actions).toContainEqual({ type: "cancelPlay" });
    expect(actions.some((action) => action.type === "play")).toBe(false);
    game.playerOne.cancelPlay();
    expect(game.card(chosen).zone).toBe("hand");
  });
  it("Warden's restriction blocks the required battlefield without allowing a base fallback", () => {
    const game = setup(
      { hand: [help, unit], board: [{ cardId: small, location: "battlefield:0" }] },
      { board: [{ cardId: "ogn-070-298", location: "battlefield:1" }] },
    );
    cast(game, help);
    const chosen = game.id("p1", unit, "hand");
    select(game, chosen);
    game.playerOne.energy(getGameplayCard(unit).cost.energy - 3);
    for (const location of ["p1:base", "battlefield:0"] as const)
      game.playerOne.expectFailure({ type: "play", card: chosen, location });
    game.playerOne.cancelPlay();
    expect(game.card(chosen).zone).toBe("hand");
  });
  it("Hidden requires the original battlefield when it also satisfies the controlled-field requirement", () => {
    const game = setup({
      hand: [help, unit],
      board: [
        { cardId: small, location: "battlefield:0" },
        { cardId: big, location: "battlefield:1" },
      ],
    });
    const spell = hide(game),
      chosen = game.id("p1", unit, "hand");
    game.playerOne.play(spell);
    game.settle({ triggerOrder: "listed" });
    select(game, chosen);
    game.playerOne.energy(getGameplayCard(unit).cost.energy - 3);
    game.playerOne.expectFailure({ type: "play", card: chosen, location: "battlefield:1" });
    game.playerOne.play(chosen, { location: "battlefield:0" });
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("allows either maximal compatible location requirement after a Hidden spell changes controller", () => {
    const game = setup(
      { hand: [help], board: [{ cardId: small, location: "battlefield:0" }] },
      { hand: [unit, "ogn-080-298"], board: [{ cardId: big, location: "battlefield:1" }] },
    );
    const spell = hide(game);
    game.playerOne.play(spell);
    cast(game, "ogn-080-298", [[spell]], "p2");
    if (game.state.prompt?.type === "spellChoices") {
      game.playerTwo.keepChoices();
      game.settle({ triggerOrder: "listed" });
    }
    const chosen = game.id("p2", unit, "hand");
    select(game, chosen, "p2");
    game.playerTwo.energy(getGameplayCard(unit).cost.energy - 3);
    for (const location of ["battlefield:0", "battlefield:1"] as const)
      expect(game.attempt("p2", { type: "play", card: chosen, location }).ok).toBe(true);
    game.playerTwo.expectFailure({ type: "play", card: chosen, location: "p2:base" });
    game.playerTwo.play(chosen, { location: "battlefield:1" });
  });
  it("can replay a JSON-saved pending choice with the same location restrictions", () => {
    const game = setup({
      hand: [help, unit],
      board: [{ cardId: small, location: "battlefield:0" }],
    });
    cast(game, help);
    const chosen = game.id("p1", unit, "hand");
    select(game, chosen);
    game.playerOne.energy(getGameplayCard(unit).cost.energy - 3);
    const action = { type: "play" as const, card: chosen, location: "battlefield:0" as const };
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    expect(result.ok).toBe(true);
    game.act("p1", action);
    if (result.ok)
      expect(JSON.parse(JSON.stringify(result.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
  });
});
describe("Arcane Shift", () => {
  function basic(extra: string[] = []) {
    return setup(
      {
        hand: [shift, ...extra],
        board: [{ cardId: unit, location: "battlefield:0", buff: 1, damage: 1 }],
      },
      { hand: ["ogn-104-298"], board: [{ cardId: big, location: "battlefield:1" }] },
    );
  }
  it("banishes and queues the friendly unit, deals damage, and banishes itself before the new unit finalizes", () => {
    const game = basic(),
      a = game.id("p1", unit),
      b = game.id("p2", big),
      spell = game.id("p1", shift),
      version = game.card(a).version;
    cast(game, shift, [[a], [b]]);
    expect(game.card(spell).zone).toBe("banished");
    expect(game.card(b).damage).toBe(3);
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p1" });
    expect(game.card(a)).toMatchObject({ zone: "chain", buff: 0, damage: 0 });
    expect(game.card(a).version).toBeGreaterThan(version);
    expect(game.state.battlefields[0].controller).toBe("p1");
    game.playerOne.play(a, { location: "battlefield:0" });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(a)).toMatchObject({
      zone: "board",
      ready: false,
      location: "battlefield:0",
    });
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("returns a stolen unit to its owner for the free play", () => {
    const game = setup(
      { hand: [shift], board: [{ cardId: unit, owner: "p2", location: "battlefield:0" }] },
      { board: [{ cardId: big, location: "battlefield:1" }] },
    );
    const a = game.id("p1", unit),
      b = game.id("p2", big);
    cast(game, shift, [[a], [b]]);
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p2" });
    game.playerOne.expectFailure({ type: "play", card: a });
    game.playerTwo.play(a);
    expect(game.card(a)).toMatchObject({
      controller: "p2",
      owner: "p2",
      location: "p2:base",
    });
  });
  it("still damages and banishes itself if its friendly target leaves in response", () => {
    const game = basic(["ogn-104-298"]),
      a = game.id("p1", unit),
      b = game.id("p2", big);
    start(game, shift, [[a], [b]]);
    cast(game, "ogn-104-298", [[a]]);
    expect(game.state.pendingPlays ?? []).toEqual([]);
    expect(game.card(b).damage).toBe(3);
    expect(game.card(game.id("p1", shift)).zone).toBe("banished");
  });
  it("still queues its friendly unit when the enemy target leaves in response", () => {
    const game = basic(),
      a = game.id("p1", unit),
      b = game.id("p2", big);
    start(game, shift, [[a], [b]]);
    cast(game, "ogn-104-298", [[b]], "p2");
    expect(game.card(b).zone).toBe("hand");
    expect(game.state.prompt?.type).toBe("finalizePlay");
    game.playerOne.play(a);
    expect(game.card(a).zone).toBe("board");
  });
  it("does not replay a banished token", () => {
    const game = setup(
      { hand: [shift], board: [{ cardId: "token:sand-soldier" }] },
      { board: [{ cardId: big, location: "battlefield:1" }] },
    );
    const a = game.id("p1", "token:sand-soldier"),
      b = game.id("p2", big);
    cast(game, shift, [[a], [b]]);
    expect(game.card(a).zone).toBe("removed");
    expect(game.state.pendingPlays ?? []).toEqual([]);
    expect(game.card(b).damage).toBe(3);
  });
  it("self-banish stops subsequent Repeat executions", () => {
    const game = setup(
      { hand: [shift], board: [{ cardId: unit }, { cardId: small }, { cardId: "sfd-078-221" }] },
      { board: [{ cardId: big, location: "battlefield:1" }] },
    );
    const a = game.id("p1", unit),
      c = game.id("p1", small),
      b = game.id("p2", big);
    game.playerOne.power(runes.mind);
    game.playerOne.activate(game.id("p1", "sfd-078-221"), 0);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.energy(6);
    game.playerOne.power(runes.mind, 2);
    game.playerOne.play(game.id("p1", shift), { repeat: [0], targets: [[a], [b], [c], [b]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.state.pendingPlays?.map((play) => play.card)).toEqual([a]);
    expect(game.card(c).zone).toBe("board");
    expect(game.card(b).damage).toBe(3);
    game.playerOne.play(a);
  });
});
