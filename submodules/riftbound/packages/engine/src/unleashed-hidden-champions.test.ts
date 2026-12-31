import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, keyword, suggestedActions } from "./index.ts";
import type { Location, PlayerId, PlayerFixture } from "./index.ts";

const evelynn = "unl-141-219",
  pyke = "unl-145-219",
  gold = "unl-t05",
  kill = "ogn-229-298",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  retreat = "ogn-104-298",
  flash = "ogs-011-024";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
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
  targets: string[][],
  player: PlayerId = "p1",
  destinations?: Location[],
) {
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets, destinations });
}
function cast(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][],
  player: PlayerId = "p1",
  destinations?: Location[],
) {
  start(game, id, targets, player, destinations);
  game.settle({ triggerOrder: "listed" });
}
function move(game: RiftboundTestEngine, id: string, destination: Location = "battlefield:0") {
  game.playerOne.move([id], destination);
  game.settle({ triggerOrder: "listed" });
}
function end(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  game.settle({ triggerOrder: "listed" });
}
function hide(game: RiftboundTestEngine, id: string) {
  const card = game.id("p1", id, "hand");
  game.playerOne.power(runes.body);
  game.playerOne.hide(card, "battlefield:0");
  return card;
}
function hiddenPlay(game: RiftboundTestEngine, id: string) {
  const card = hide(game, id);
  end(game);
  end(game);
  game.playerOne.play(card);
  game.settle({ triggerOrder: "listed" });
  return card;
}
function choose(game: RiftboundTestEngine, enemy: string) {
  game.playerOne.chooseTargets([[enemy]], { payCost: true });
}
function goldCount(game: RiftboundTestEngine, player: PlayerId = "p1") {
  return game.ids(player, gold, "board").length;
}

describe("Evelynn's own-turn Hidden play trigger", () => {
  it("pulls an enemy from another location despite Hidden's usual local target restriction", () => {
    const game = setup(
      { hand: [evelynn], board: [{ cardId: unit, location: "battlefield:0" }] },
      { board: [{ cardId: unit, location: "battlefield:1" }] },
    );
    const source = hiddenPlay(game, evelynn),
      enemy = game.id("p2", unit, "board");
    expect(keyword(game.state, game.card(source), "backline")).toBe(1);
    expect(game.card(source).location).toBe("battlefield:0");
    const action = { type: "chooseTargets" as const, targets: [[enemy]] };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(true);
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(enemy).location).toBe("battlefield:0");
  });
  it("does not trigger from hand on its controller's turn", () => {
    const game = setup({ hand: [evelynn] }, { board: [{ cardId: unit }] });
    cast(game, evelynn, []);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });
  it("does not trigger from Hidden on the opponent's turn", () => {
    const game = setup(
      { hand: [evelynn], board: [{ cardId: unit, location: "battlefield:0" }] },
      { hand: ["ogn-058-298"], board: [{ cardId: unit }] },
    );
    const card = hide(game, evelynn);
    end(game);
    start(game, "ogn-058-298", [[game.id("p2", unit, "board")]], "p2");
    game.pass();
    game.playerOne.play(card);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(card).zone).toBe("board");
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(game.id("p2", unit, "board")).location).toBe("p2:base");
  });
  it("can decline the move", () => {
    const game = setup(
      { hand: [evelynn], board: [{ cardId: unit, location: "battlefield:0" }] },
      { board: [{ cardId: unit }] },
    );
    hiddenPlay(game, evelynn);
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p2", unit, "board")).location).toBe("p2:base");
  });
  it.each([retreat, flash])("does not move its target if Evelynn responds with %s", (response) => {
    const game = setup(
      { hand: [evelynn, response], board: [{ cardId: unit, location: "battlefield:0" }] },
      { board: [{ cardId: unit, location: "battlefield:1" }] },
    );
    const source = hiddenPlay(game, evelynn),
      enemy = game.id("p2", unit, "board");
    choose(game, enemy);
    cast(game, response, [[source]]);
    expect(game.card(enemy).location).toBe("battlefield:1");
  });
  it("still moves the chosen enemy if it moves to a different location in response", () => {
    const game = setup(
      { hand: [evelynn], board: [{ cardId: unit, location: "battlefield:0" }] },
      { hand: [flash], board: [{ cardId: unit, location: "battlefield:1" }] },
    );
    hiddenPlay(game, evelynn);
    const enemy = game.id("p2", unit, "board");
    choose(game, enemy);
    cast(game, flash, [[enemy]], "p2");
    expect(game.card(enemy).location).toBe("battlefield:0");
  });
  it("does not move a chosen unit that leaves the board", () => {
    const game = setup(
      { hand: [evelynn], board: [{ cardId: unit, location: "battlefield:0" }] },
      { hand: [retreat], board: [{ cardId: unit }] },
    );
    hiddenPlay(game, evelynn);
    const enemy = game.id("p2", unit, "board");
    choose(game, enemy);
    cast(game, retreat, [[enemy]], "p2");
    expect(game.card(enemy).zone).toBe("hand");
  });
  it("rejects friendly units and enemies already at her battlefield", () => {
    const charm = "ogn-043-298";
    const game = setup(
      { hand: [evelynn, charm], board: [{ cardId: unit, location: "battlefield:0" }] },
      { board: [{ cardId: unit }, { cardId: unit }] },
    );
    const card = hide(game, evelynn);
    end(game);
    end(game);
    const [local, remote] = game.ids("p2", unit, "board");
    cast(game, charm, [[local]], "p1", ["battlefield:0"]);
    if (game.state.priority !== "p1") game.pass();
    game.playerOne.play(card);
    for (const target of [local, game.id("p1", unit, "board")])
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [[target]], payCost: true });
    choose(game, remote);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(remote).location).toBe("battlefield:0");
  });
});

describe("Pyke's once-per-turn enemy-death trigger", () => {
  it("keeps its used allowance when control changes in the same turn", () => {
    const possession = "ogn-203-298";
    const game = setup(
      { hand: [kill, kill, possession], board: [{ cardId: unit }] },
      { board: [{ cardId: pyke, location: "battlefield:0" }, { cardId: unit }] },
    );
    const source = game.id("p2", pyke, "board");
    cast(game, kill, [[game.id("p1", unit, "board")]]);
    expect(goldCount(game, "p2")).toBe(1);
    cast(game, possession, [[source]]);
    move(game, source);
    game.pass();
    game.pass();
    game.settle({ triggerOrder: "listed" });
    cast(game, kill, [[game.id("p2", unit, "board")]]);
    expect(game.card(source).controller).toBe("p1");
    expect(goldCount(game, "p1")).toBe(0);
    expect(goldCount(game, "p2")).toBe(1);
  });
  it("plays exhausted Gold in base for an enemy death anywhere, once per turn", () => {
    const game = setup(
      { hand: [kill, kill], board: [{ cardId: pyke, location: "battlefield:0" }] },
      { board: [{ cardId: unit }, { cardId: unit, location: "battlefield:1" }] },
    );
    for (const enemy of game.ids("p2", unit, "board")) cast(game, kill, [[enemy]]);
    expect(goldCount(game)).toBe(1);
    expect(game.card(game.id("p1", gold, "board"))).toMatchObject({
      ready: false,
      location: "p1:base",
    });
  });
  it("does not trigger from base or for a friendly unit's death", () => {
    const base = setup({ hand: [kill], board: [{ cardId: pyke }] }, { board: [{ cardId: unit }] });
    cast(base, kill, [[base.id("p2", unit, "board")]]);
    expect(goldCount(base)).toBe(0);
    const friendly = setup({
      hand: [kill],
      board: [{ cardId: pyke, location: "battlefield:0" }, { cardId: unit }],
    });
    cast(friendly, kill, [[friendly.id("p1", unit, "board")]]);
    expect(goldCount(friendly)).toBe(0);
  });
  it("handles simultaneous enemy deaths only once per Pyke", () => {
    const pulse = "ogn-133-298",
      recruit = "ogn-271-298";
    const game = setup(
      {
        hand: [pulse],
        board: [
          { cardId: pyke, location: "battlefield:0" },
          { cardId: pyke, location: "battlefield:0" },
        ],
      },
      {
        board: [
          { cardId: recruit, location: "battlefield:1" },
          { cardId: recruit, location: "battlefield:1" },
        ],
      },
    );
    cast(game, pulse, []);
    expect(game.ids("p2", recruit, "board")).toHaveLength(0);
    expect(goldCount(game)).toBe(2);
  });
  it("does not observe enemy deaths when Pyke dies in the same batch", () => {
    const ruin = "unl-180-219";
    const game = setup(
      { hand: [ruin], board: [{ cardId: pyke, location: "battlefield:0" }] },
      { board: [{ cardId: unit }] },
    );
    cast(game, ruin, []);
    expect(game.card(game.id("p1", pyke)).zone).toBe("trash");
    expect(goldCount(game)).toBe(0);
  });
  it.each([retreat, flash])(
    "still creates Gold if Pyke responds to its trigger with %s",
    (response) => {
      const game = setup(
        { hand: [kill, response], board: [{ cardId: pyke, location: "battlefield:0" }] },
        { board: [{ cardId: unit }] },
      );
      const source = game.id("p1", pyke, "board");
      start(game, kill, [[game.id("p2", unit, "board")]]);
      game.pass();
      game.pass();
      expect(game.state.chain).toHaveLength(1);
      cast(game, response, [[source]]);
      expect(goldCount(game)).toBe(1);
    },
  );
  it("resets on the opponent's turn and is independent of who kills the enemy", () => {
    const game = setup(
      { hand: [kill], board: [{ cardId: pyke, location: "battlefield:0" }] },
      { hand: [kill], board: [{ cardId: unit }, { cardId: unit }] },
    );
    const [first, second] = game.ids("p2", unit, "board");
    cast(game, kill, [[first]]);
    expect(goldCount(game)).toBe(1);
    end(game);
    cast(game, kill, [[second]], "p2");
    expect(goldCount(game)).toBe(2);
  });
  it("does not use its allowance for a death while at base", () => {
    const game = setup(
      { hand: [kill, kill], board: [{ cardId: pyke }] },
      { board: [{ cardId: unit }, { cardId: unit }] },
    );
    const [first, second] = game.ids("p2", unit, "board");
    cast(game, kill, [[first]]);
    move(game, game.id("p1", pyke, "board"));
    game.pass();
    game.pass();
    game.settle({ triggerOrder: "listed" });
    cast(game, kill, [[second]]);
    expect(goldCount(game)).toBe(1);
  });
  it("can be hidden and played to a battlefield before an enemy dies", () => {
    const game = setup(
      { hand: [pyke, kill], board: [{ cardId: unit, location: "battlefield:0" }] },
      { board: [{ cardId: unit }] },
    );
    const source = hiddenPlay(game, pyke);
    expect(keyword(game.state, game.card(source), "backline")).toBe(1);
    cast(game, kill, [[game.id("p2", unit, "board")]]);
    expect(goldCount(game)).toBe(1);
  });
});
