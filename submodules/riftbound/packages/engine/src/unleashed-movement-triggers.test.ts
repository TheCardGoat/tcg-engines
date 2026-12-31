import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { Location, PlayerId, PlayerFixture } from "./index.ts";

const challenger = "unl-105-219",
  vex = "unl-055-219",
  cone = "unl-133-219",
  prison = "ogn-050-298",
  charm = "ogn-043-298",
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
function strength(game: RiftboundTestEngine, id: string) {
  return game.might(id);
}

function choose(game: RiftboundTestEngine, targets: string[][] = [], destinations?: Location[]) {
  game.playerOne.chooseTargets(targets, { payCost: true, destinations });
}
describe("Imposing Challenger", () => {
  it("moves a weaker enemy here to a different battlefield, retaining readiness", () => {
    const game = setup(
      { board: [{ cardId: challenger }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const source = game.id("p1", challenger, "board"),
      enemy = game.id("p2", unit, "board");
    move(game, source);
    const action = {
      type: "chooseTargets" as const,
      targets: [[enemy]],
      destinations: ["battlefield:1"] as Location[],
    };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(true);
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(enemy)).toMatchObject({
      location: "battlefield:1",
      ready: true,
      movesThisTurn: 1,
    });
  });
  it("rejects equal Might, friendly and remote units, base destinations and the original battlefield", () => {
    const game = setup(
      { board: [{ cardId: challenger }, { cardId: unit }] },
      {
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, buff: 1, location: "battlefield:0" },
          { cardId: unit },
        ],
      },
    );
    const [valid, equal, remote] = game.ids("p2", unit, "board");
    move(game, game.id("p1", challenger, "board"));
    for (const enemy of [equal, remote, game.id("p1", unit, "board")])
      game.playerOne.expectFailure({
        type: "chooseTargets",
        targets: [[enemy]],
        destinations: ["battlefield:1"],
        payCost: true,
      });
    for (const destination of ["p2:base", "battlefield:0"] as Location[])
      game.playerOne.expectFailure({
        type: "chooseTargets",
        targets: [[valid]],
        destinations: [destination],
        payCost: true,
      });
    choose(game, [[valid]], ["battlefield:1"]);
    game.settle({ triggerOrder: "listed" });
  });
  it.each(["source", "enemy"] as const)(
    "rechecks Might when a response changes the %s",
    (which) => {
      const response = which === "source" ? "sfd-066-221" : "ogn-058-298";
      const game = setup(
        { hand: which === "source" ? [response] : [], board: [{ cardId: challenger }] },
        {
          hand: which === "enemy" ? [response] : [],
          board: [{ cardId: unit, location: "battlefield:0" }],
        },
      );
      const source = game.id("p1", challenger, "board"),
        enemy = game.id("p2", unit, "board");
      move(game, source);
      choose(game, [[enemy]], ["battlefield:1"]);
      cast(
        game,
        response,
        [[which === "source" ? source : enemy]],
        which === "source" ? "p1" : "p2",
      );
      expect(game.card(enemy).location).toBe("battlefield:0");
      expect(strength(game, source)).toBeLessThan(strength(game, enemy));
    },
  );
  it.each([retreat, flash])("mistargets when the source responds with %s", (response) => {
    const game = setup(
      { hand: [response], board: [{ cardId: challenger }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const source = game.id("p1", challenger, "board"),
      enemy = game.id("p2", unit, "board");
    move(game, source);
    choose(game, [[enemy]], ["battlefield:1"]);
    cast(game, response, [[source]]);
    expect(game.card(enemy).location).toBe("battlefield:0");
  });
  it("can decline and has no trigger to finalize when no weaker enemy is here", () => {
    const game = setup(
      { board: [{ cardId: challenger }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    move(game, game.id("p1", challenger, "board"));
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p2", unit, "board")).location).toBe("battlefield:0");
    const strong = setup(
      { board: [{ cardId: challenger }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    move(strong, strong.id("p1", challenger, "board"));
    expect(strong.state.prompt).toBeUndefined();
    expect(strong.state.chain).toHaveLength(0);
  });
});

describe("Vex, Mocking", () => {
  it("moves to the battlefield where its controller stunned an enemy", () => {
    const game = setup(
      { hand: [prison], board: [{ cardId: vex }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const source = game.id("p1", vex, "board"),
      enemy = game.id("p2", unit, "board");
    cast(game, prison, [[enemy]]);
    choose(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(source)).toMatchObject({ location: "battlefield:0", ready: true });
    expect(game.card(enemy).stunned).toBe(true);
  });
  it("ignores friendly stuns, enemy base stuns, and an opponent stunning their own unit", () => {
    const game = setup(
      {
        hand: [prison, prison],
        board: [{ cardId: vex }, { cardId: unit, location: "battlefield:0" }],
      },
      { hand: [prison], board: [{ cardId: unit }, { cardId: unit, location: "battlefield:1" }] },
    );
    cast(game, prison, [[game.id("p1", unit, "board")]]);
    expect(game.state.prompt).toBeUndefined();
    const [base, field] = game.ids("p2", unit, "board");
    cast(game, prison, [[base]]);
    expect(game.state.prompt).toBeUndefined();
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    cast(game, prison, [[field]], "p2");
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(game.id("p1", vex, "board")).location).toBe("p1:base");
  });
  it("keeps the stun event's battlefield if the enemy subsequently moves to base", () => {
    const game = setup(
      { hand: [prison], board: [{ cardId: vex }] },
      { hand: [flash], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const enemy = game.id("p2", unit, "board");
    cast(game, prison, [[enemy]]);
    choose(game);
    cast(game, flash, [[enemy]], "p2");
    expect(game.card(enemy).location).toBe("p2:base");
    expect(game.card(game.id("p1", vex, "board")).location).toBe("battlefield:0");
  });
  it("does not move a Vex that leaves the board in response", () => {
    const game = setup(
      { hand: [prison, retreat], board: [{ cardId: vex }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const source = game.id("p1", vex, "board");
    cast(game, prison, [[game.id("p2", unit, "board")]]);
    choose(game);
    cast(game, retreat, [[source]]);
    expect(game.card(source).zone).toBe("hand");
  });
  it("can decline and does not trigger again for an already stunned enemy", () => {
    const game = setup(
      { hand: [prison, prison], board: [{ cardId: vex }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const enemy = game.id("p2", unit, "board");
    cast(game, prison, [[enemy]]);
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    cast(game, prison, [[enemy]]);
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(game.id("p1", vex, "board")).location).toBe("p1:base");
  });
});

describe("Blast Cone", () => {
  it("offers an enemy move on play, then a separate exhaustion cost to stun that unit", () => {
    const game = setup({ hand: [cone] }, { board: [{ cardId: unit }] });
    const enemy = game.id("p2", unit, "board");
    cast(game, cone, []);
    choose(game, [[enemy]], ["battlefield:0"]);
    game.settle({ triggerOrder: "listed" });
    const source = game.id("p1", cone, "board");
    expect(game.card(source).ready).toBe(true);
    expect(game.card(enemy).stunned).toBe(false);
    choose(game);
    expect(game.card(source).ready).toBe(false);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(enemy)).toMatchObject({ location: "battlefield:0", stunned: true });
  });
  it("allows the play move and the subsequent stun to be declined independently", () => {
    const game = setup({ hand: [cone] }, { board: [{ cardId: unit }] });
    cast(game, cone, []);
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p2", unit, "board")).location).toBe("p2:base");
    const moving = setup(
      { hand: [charm], board: [{ cardId: cone }] },
      { board: [{ cardId: unit }] },
    );
    const enemy = moving.id("p2", unit, "board");
    cast(moving, charm, [[enemy]], "p1", ["battlefield:0"]);
    moving.playerOne.chooseTargets([], { payCost: false });
    moving.settle({ triggerOrder: "listed" });
    expect(moving.card(enemy).stunned).toBe(false);
    expect(moving.card(moving.id("p1", cone, "board")).ready).toBe(true);
  });
  it("does not trigger when the opponent moves their own unit or when you move a friendly unit", () => {
    const game = setup(
      { board: [{ cardId: cone }, { cardId: unit }] },
      { board: [{ cardId: unit }] },
    );
    move(game, game.id("p1", unit, "board"));
    expect(game.state.prompt).toBeUndefined();
    game.pass();
    game.pass();
    game.settle({ triggerOrder: "listed" });
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.move([game.id("p2", unit, "board")], "battlefield:1");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
  });
  it("its paid stun triggers Vex at the moved enemy's battlefield", () => {
    const game = setup(
      { hand: [charm], board: [{ cardId: cone }, { cardId: vex }] },
      { board: [{ cardId: unit }] },
    );
    const enemy = game.id("p2", unit, "board"),
      source = game.id("p1", cone, "board");
    cast(game, charm, [[enemy]], "p1", ["battlefield:0"]);
    choose(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(enemy).stunned).toBe(true);
    expect(game.card(source).ready).toBe(false);
    choose(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", vex, "board")).location).toBe("battlefield:0");
  });
  it("does not stun a moved unit that leaves the board before resolution", () => {
    const game = setup(
      { hand: [charm], board: [{ cardId: cone }] },
      { hand: [retreat], board: [{ cardId: unit }] },
    );
    const enemy = game.id("p2", unit, "board");
    cast(game, charm, [[enemy]], "p1", ["battlefield:0"]);
    choose(game);
    cast(game, retreat, [[enemy]], "p2");
    expect(game.card(enemy).zone).toBe("hand");
    expect(game.card(enemy).stunned).toBe(false);
  });
  it("cannot pay exhaustion again for a second move in the turn", () => {
    const game = setup(
      { hand: [charm, charm], board: [{ cardId: cone }] },
      { board: [{ cardId: unit }, { cardId: unit }] },
    );
    const [first, second] = game.ids("p2", unit, "board");
    cast(game, charm, [[first]], "p1", ["battlefield:0"]);
    choose(game);
    game.settle({ triggerOrder: "listed" });
    // Close the non-combat showdown before playing the next normal spell.
    game.pass();
    game.pass();
    game.settle({ triggerOrder: "listed" });
    cast(game, charm, [[second]], "p1", ["battlefield:1"]);
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [], payCost: true });
    if (game.state.prompt) {
      game.playerOne.chooseTargets([], { payCost: false });
      game.settle({ triggerOrder: "listed" });
    }
    expect(game.card(second).stunned).toBe(false);
  });
});
