import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";
import type { PlayerId } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/test-engine.ts";
const repulse = "unl-106-219",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  punch = "sfd-097-221",
  retreat = "ogn-104-298",
  flash = "ogs-011-024",
  alpha = "unl-192-219",
  portal = "sfd-078-221";
const runes = testRunes;
const resources = () => runeBoard(8);
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-280-298"],
  );
}

function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function start(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, id, player);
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

function attempt(game: RiftboundTestEngine, target: string, link: string, player: PlayerId = "p2") {
  fund(game, repulse, player);
  return game.attempt(player, {
    type: "play",
    card: game.id(player, repulse, "hand"),
    targets: [[target], [link]],
  });
}
function top(game: RiftboundTestEngine) {
  game.pass();
  game.pass();
}

describe("Repulse", () => {
  it("counters an enemy spell linked to its chosen friendly battlefield unit", () => {
    const game = setup(
      { hand: [punch] },
      { hand: [repulse], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const target = game.id("p2", unit, "board");
    start(game, punch, [[target]]);
    const link = game.state.chain[0].id;
    fund(game, repulse, "p2");
    const action = {
      type: "play" as const,
      card: game.id("p2", repulse, "hand"),
      targets: [[target], [link]],
    };
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p2", action).ok).toBe(true);
    expect([...suggestedActions(game.state, "p2")]).toContainEqual(expect.objectContaining(action));
    game.act("p2", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.might(target)).toBe(4);
    expect(game.playerOne.state.played).toBe(0);
    expect(game.card(game.id("p1", punch)).zone).toBe("trash");
  });
  it("rejects linking the counter to a different friendly unit", () => {
    const game = setup(
      { hand: [punch] },
      {
        hand: [repulse],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
    );
    const [chosen, other] = game.ids("p2", unit, "board");
    start(game, punch, [[chosen]]);
    const link = game.state.chain[0].id;
    expect(attempt(game, other, link).ok).toBe(false);
    expect(
      game.playerTwo.hasSuggestedAction(
        (a) =>
          a.type === "play" &&
          a.card === game.id("p2", repulse, "hand") &&
          a.targets?.[0]?.includes(other),
      ),
    ).toBe(false);
    game.playerTwo.play(game.id("p2", repulse, "hand"), { targets: [[chosen], [link]] });
    game.settle({ triggerOrder: "listed" });
  });
  it("rejects a chosen friendly unit in base", () => {
    const game = setup({ hand: [punch] }, { hand: [repulse], board: [{ cardId: unit }] });
    const target = game.id("p2", unit, "board");
    start(game, punch, [[target]]);
    expect(attempt(game, target, game.state.chain[0].id).ok).toBe(false);
  });
  it("rejects its controller's own spell", () => {
    const game = setup({
      hand: [punch, repulse],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    const target = game.id("p1", unit, "board");
    start(game, punch, [[target]]);
    expect(attempt(game, target, game.state.chain[0].id, "p1").ok).toBe(false);
  });
  it("rejects unchosen area effects", () => {
    const game = setup(
      { hand: ["sfd-147-221"] },
      { hand: [repulse], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    start(game, "sfd-147-221");
    expect(attempt(game, game.id("p2", unit, "board"), game.state.chain[0].id).ok).toBe(false);
  });
  it("counters an activated ability without undoing exhaustion", () => {
    const game = setup(
      { board: [{ cardId: "ogn-017-298" }] },
      { hand: [repulse], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const source = game.id("p1", "ogn-017-298", "board"),
      target = game.id("p2", unit, "board");
    game.playerOne.activate(source, 0, { targets: [[target]] });
    cast(game, repulse, [[target], [game.state.chain[0].id]], "p2");
    expect(game.card(source)).toMatchObject({ zone: "board", ready: false });
    expect(game.card(target).damage).toBe(0);
  });
  it("counters a triggered ability after its source leaves", () => {
    const game = setup(
      { hand: ["ogn-051-298", retreat] },
      { hand: [repulse], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    start(game, "ogn-051-298");
    const target = game.id("p2", unit, "board"),
      source = game.id("p1", "ogn-051-298", "board");
    game.playerOne.chooseTargets([[target]]);
    start(game, repulse, [[target], [game.state.chain[0].id]], "p2");
    cast(game, retreat, [[source]]);
    expect(game.card(source).zone).toBe("hand");
    expect(game.card(target).stunned).toBe(false);
  });
  it("still counts other chosen units moved to base, even though Alpha Strike mistargets them", () => {
    const game = setup(
      { hand: [alpha], board: [{ cardId: big }] },
      {
        hand: [repulse, flash],
        board: Array.from({ length: 3 }, () => ({
          cardId: unit,
          location: "battlefield:0" as const,
        })),
      },
    );
    const targets = game.ids("p2", unit, "board");
    start(game, alpha, [[game.id("p1", big, "board")], targets]);
    const link = game.state.chain[0].id;
    start(game, flash, [targets.slice(1)], "p2");
    top(game);
    expect(game.card(targets[1]).location).toBe("p2:base");
    expect(attempt(game, targets[0], link).ok).toBe(false);
  });
  it("can counter after the other chosen friendly units leave the board", () => {
    const game = setup(
      { hand: [alpha], board: [{ cardId: big }] },
      {
        hand: [repulse, retreat, retreat],
        board: Array.from({ length: 3 }, () => ({
          cardId: unit,
          location: "battlefield:0" as const,
        })),
      },
    );
    const targets = game.ids("p2", unit, "board");
    start(game, alpha, [[game.id("p1", big, "board")], targets]);
    const link = game.state.chain[0].id;
    for (const target of targets.slice(1)) {
      start(game, retreat, [[target]], "p2");
      top(game);
    }
    cast(game, repulse, [[targets[0]], [link]], "p2");
    expect(game.card(targets[0]).damage).toBe(0);
    expect(game.playerOne.state.played).toBe(0);
  });
  for (const response of [flash, retreat])
    it(`does not counter if ${response} invalidates its linked unit before resolution`, () => {
      const game = setup(
        { hand: [punch] },
        { hand: [repulse, response], board: [{ cardId: unit, location: "battlefield:0" }] },
      );
      const target = game.id("p2", unit, "board");
      start(game, punch, [[target]]);
      start(game, repulse, [[target], [game.state.chain[0].id]], "p2");
      cast(game, response, [[target]], "p2");
      expect(game.playerOne.state.played).toBe(1);
      if (response === flash) expect(game.might(target)).toBe(9);
      else expect(game.card(target).zone).toBe("hand");
    });
  it("counts repeated choices of the same unit as one distinct friendly unit", () => {
    const game = setup(
      { hand: [punch], board: [{ cardId: portal }] },
      { hand: [repulse], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    game.playerOne.power(runes.mind, 1);
    game.playerOne.activate(game.id("p1", portal, "board"), 0);
    game.settle({ triggerOrder: "listed" });
    fund(game, punch);
    fund(game, punch);
    const target = game.id("p2", unit, "board");
    game.playerOne.play(game.id("p1", punch, "hand"), {
      repeat: [0],
      targets: [[target], [target]],
    });
    cast(game, repulse, [[target], [game.state.chain[0].id]], "p2");
    expect(game.might(target)).toBe(4);
  });
  it("fails if the chosen enemy spell changes to the counter's controller", () => {
    const game = setup(
      { hand: [punch] },
      { hand: [repulse, "ogn-080-298"], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const target = game.id("p2", unit, "board");
    start(game, punch, [[target]]);
    const spell = game.id("p1", punch, "chain");
    start(game, repulse, [[target], [game.state.chain[0].id]], "p2");
    cast(game, "ogn-080-298", [[spell]], "p2");
    game.playerTwo.keepChoices();
    game.settle({ triggerOrder: "listed" });
    expect(game.might(target)).toBe(9);
  });
  it("remaps both linked unit references when repeated against separate enemy spells", () => {
    const game = setup(
      {
        hand: [repulse],
        board: [
          { cardId: big, location: "battlefield:0" },
          { cardId: big, location: "battlefield:0" },
          { cardId: portal },
          { cardId: "ogn-090-298" },
        ],
      },
      { hand: ["ogn-095-298", "ogn-095-298"], board: [{ cardId: big }] },
    );
    game.playerOne.power(runes.mind, 1);
    game.playerOne.activate(game.id("p1", portal, "board"), 0);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.activate(game.id("p1", "ogn-090-298", "board"), 0, {
      targets: [[game.id("p2", big, "board")]],
    });
    const units = game.ids("p1", big, "board");
    for (const target of units) start(game, "ogn-095-298", [[target]], "p2");
    const links = game.state.chain
      .filter((item) => item.controller === "p2")
      .map((item) => item.id);
    game.pass();
    fund(game, repulse);
    fund(game, repulse);
    game.playerOne.play(game.id("p1", repulse, "hand"), {
      repeat: [0],
      targets: [[units[0]], [links[0]], [units[1]], [links[1]]],
    });
    game.settle({ triggerOrder: "listed" });
    for (const target of units) expect(game.card(target).damage).toBe(0);
  });
});
