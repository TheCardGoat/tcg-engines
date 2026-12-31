import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction } from "./index.ts";
import type { PlayerFixture, PlayerId, Location } from "./index.ts";
const audacious = "sfd-148-221",
  vanquisher = "sfd-020-221",
  enforcer = "sfd-123-221",
  legend = "sfd-185-221";
const unit = "ogn-219-298",
  small = "ogn-044-298",
  big = "ogn-088-298",
  gold = "sfd-t03";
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
    ["ogn-278-298", "ogn-278-298"],
  );
}

function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function cast(game: RiftboundTestEngine, id: string, targets: string[][], player: PlayerId = "p1") {
  if (game.state.priority !== player) game.pass();
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}
function start(
  game: RiftboundTestEngine,
  cards: string[],
  location: Location = "battlefield:0",
  player: PlayerId = "p1",
) {
  game.asPlayer(player).move(cards, location);
  game.settle({ triggerOrder: "listed" });
}
function fight(game: RiftboundTestEngine) {
  game.pass();
  game.pass();
  for (let i = 0; i < 2; i++) {
    const prompt = game.state.prompt;
    if (prompt?.type === "damage") game.asPlayer(prompt.player).assignDamage(prompt.targets);
  }
}
const results = (game: RiftboundTestEngine) =>
  game.state.events.filter((e) => e.type === "combatResult");
const tokens = (game: RiftboundTestEngine) =>
  Object.values(game.state.cards).filter((c) => c.cardId === gold && c.zone === "board");
describe("Combat result timing and Glorious Executioner", () => {
  it.each(["p1", "p2"] as const)(
    "triggers once for winning player %s, not once per surviving unit",
    (winner) => {
      const game = setup(
        {
          legend,
          board: winner === "p1" ? [{ cardId: big }, { cardId: unit }] : [{ cardId: small }],
        },
        {
          legend,
          board:
            winner === "p1"
              ? [{ cardId: small, location: "battlefield:0" }]
              : [
                  { cardId: big, location: "battlefield:0" },
                  { cardId: unit, location: "battlefield:0" },
                ],
        },
      );
      const attackers = Object.values(game.state.cards)
        .filter(
          (c) =>
            c.controller === "p1" &&
            c.zone === "board" &&
            getGameplayCard(c.cardId).kind === "unit",
        )
        .map((c) => c.id);
      start(game, attackers);
      fight(game);
      expect(results(game)).toEqual([
        expect.objectContaining({ player: winner, location: "battlefield:0" }),
      ]);
      expect(game.asPlayer(winner).state.hand).toHaveLength(0);
      expect(game.state.chain).toHaveLength(1);
      game.settle({ triggerOrder: "listed" });
      expect(game.asPlayer(winner).state.hand).toHaveLength(1);
      expect(game.asPlayer(winner === "p1" ? "p2" : "p1").state.hand).toHaveLength(0);
    },
  );
  it("does not award a combat win for an uncontested conquest", () => {
    const game = setup({ legend, board: [{ cardId: big }] });
    start(game, [game.id("p1", big)]);
    fight(game);
    game.settle({ triggerOrder: "listed" });
    expect(results(game)).toEqual([]);
    expect(game.playerOne.state.hand).toHaveLength(0);
    expect(game.playerOne.state.points).toBe(1);
  });
  it("does not award a win when both sides die", () => {
    const game = setup(
      { legend, board: [{ cardId: unit }] },
      { legend, board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    start(game, [game.id("p1", unit)]);
    fight(game);
    game.settle({ triggerOrder: "listed" });
    expect(results(game)).toEqual([expect.objectContaining({ player: undefined })]);
    expect(game.playerOne.state.hand).toEqual([]);
    expect(game.playerTwo.state.hand).toEqual([]);
  });
  it("does not turn a tie into a defender win after surviving attackers are recalled", () => {
    const game = setup(
      { legend, hand: ["ogn-050-298", "ogn-050-298"], board: [{ cardId: unit }] },
      { legend, board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const attacker = game.id("p1", unit);
    start(game, [attacker]);
    cast(game, "ogn-050-298", [[attacker]]);
    cast(game, "ogn-050-298", [[game.id("p2", unit)]]);
    fight(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(attacker).location).toBe("p1:base");
    expect(results(game)[0]?.player).toBeUndefined();
    expect(game.playerTwo.state.hand).toEqual([]);
  });
  it("wins when the enemy leaves during the combat showdown before damage", () => {
    const game = setup(
      { legend, board: [{ cardId: unit }] },
      { hand: ["ogn-104-298"], board: [{ cardId: small, location: "battlefield:0" }] },
    );
    start(game, [game.id("p1", unit)]);
    cast(game, "ogn-104-298", [[game.id("p2", small)]], "p2");
    fight(game);
    game.settle({ triggerOrder: "listed" });
    expect(results(game)[0]?.player).toBe("p1");
    expect(game.playerOne.state.hand).toHaveLength(1);
    expect(game.state.events.filter((e) => e.type === "combatDamage")).toEqual([]);
  });
  it("waits for death triggers before emitting the result, then resolves win triggers before conquest", () => {
    const game = setup(
      { legend, board: [{ cardId: big }] },
      { board: [{ cardId: "ogn-096-298", location: "battlefield:0" }] },
    );
    start(game, [game.id("p1", big)]);
    fight(game);
    expect(results(game)).toEqual([]);
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.battlefields[0].controller).toBe("p2");
    game.pass();
    game.pass();
    expect(game.playerTwo.state.hand).toHaveLength(1);
    expect(results(game)[0]?.player).toBe("p1");
    expect(game.state.battlefields[0].controller).toBe("p2");
    expect(game.playerOne.state.points).toBe(0);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(1);
    expect(game.state.battlefields[0].controller).toBe("p1");
  });
  it("rechecks survivors after reactions to death triggers instead of awarding a premature win", () => {
    const game = setup(
      { legend, hand: ["ogn-104-298"], board: [{ cardId: big }] },
      { board: [{ cardId: "ogn-096-298", location: "battlefield:0" }] },
    );
    const survivor = game.id("p1", big);
    start(game, [survivor]);
    fight(game);
    expect(results(game)).toEqual([]);
    cast(game, "ogn-104-298", [[survivor]]);
    expect(results(game)[0]?.player).toBeUndefined();
    expect(game.playerOne.state.hand).toEqual([survivor]);
    expect(game.playerOne.state.points).toBe(0);
    expect(game.state.battlefields[0].controller).toBeUndefined();
  });
  it("stages another combat when a Hidden unit joins during death-trigger responses", () => {
    const sentry = "ogn-096-298",
      cub = "ogn-135-298";
    const game = setup(
      { hand: [cub], board: [{ cardId: sentry, location: "battlefield:0" }] },
      { legend, board: [{ cardId: big }] },
    );
    const hidden = game.id("p1", cub, "hand");
    game.playerOne.power(runes.body);
    game.playerOne.hide(hidden, "battlefield:0");
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    start(game, [game.id("p2", big)], "battlefield:0", "p2");
    fight(game);
    expect(results(game)).toEqual([]);
    expect(game.state.priority).toBe("p1");
    game.playerOne.play(hidden);
    game.settle({ triggerOrder: "listed" });
    expect(results(game)).toHaveLength(1);
    expect(results(game)[0]?.player).toBeUndefined();
    expect(game.state.showdown).toMatchObject({
      combat: true,
      location: "battlefield:0",
      assignments: {},
    });
    expect(game.state.battlefields[0].controller).toBe("p1");
    const before = game.playerTwo.state.hand.length;
    fight(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.showdown).toBeUndefined();
    expect(results(game)[1]?.player).toBe("p2");
    expect(game.playerTwo.state.hand).toHaveLength(before + 1);
  });
  it("preserves a determined win but restages combat if a Hidden unit joins in response to its win trigger", () => {
    const cub = "ogn-135-298";
    const game = setup(
      { hand: [cub], board: [{ cardId: small, location: "battlefield:0" }] },
      { legend, board: [{ cardId: big }] },
    );
    const hidden = game.id("p1", cub, "hand");
    game.playerOne.power(runes.body);
    game.playerOne.hide(hidden, "battlefield:0");
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    const before = game.playerTwo.state.hand.length;
    start(game, [game.id("p2", big)], "battlefield:0", "p2");
    fight(game);
    expect(results(game)[0]?.player).toBe("p2");
    game.pass();
    game.playerOne.play(hidden);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerTwo.state.hand).toHaveLength(before + 1);
    expect(game.state.showdown?.combat).toBe(true);
    expect(game.state.battlefields[0].controller).toBe("p1");
    fight(game);
    game.settle({ triggerOrder: "listed" });
    expect(results(game)).toHaveLength(2);
    expect(game.playerTwo.state.hand).toHaveLength(before + 2);
    expect(game.state.battlefields[0].controller).toBe("p2");
  });
  it("supports exact JSON continuation between damage and combat result", () => {
    const game = setup(
      { legend, board: [{ cardId: big }] },
      { board: [{ cardId: "ogn-096-298", location: "battlefield:0" }] },
    );
    start(game, [game.id("p1", big)]);
    fight(game);
    game.pass();
    const action = { type: "pass" as const },
      player = game.state.priority;
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), player, action);
    game.act(player, action);
    expect(result.ok).toBe(true);
    if (result.ok)
      expect(JSON.parse(JSON.stringify(result.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
  });
});
describe("Draven, Audacious", () => {
  it("awards its point before conquest so conquering from six points substitutes a draw", () => {
    const game = setup(
      { points: 6, board: [{ cardId: audacious }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    start(game, [game.id("p1", audacious)]);
    fight(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.points).toBe(7);
    expect(game.playerOne.state.hand).toHaveLength(1);
    expect(game.state.winner).toBeUndefined();
  });
  it("does not trigger for a Draven elsewhere when allies win", () => {
    const game = setup(
      { board: [{ cardId: audacious }, { cardId: big }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    start(game, [game.id("p1", big)]);
    fight(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.points).toBe(1);
  });
  it("scores for the opponent when killed in combat even if allies survive to win", () => {
    const game = setup(
      { board: [{ cardId: audacious }, { cardId: big }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const draven = game.id("p1", audacious),
      ally = game.id("p1", big);
    start(game, [draven, ally]);
    game.pass();
    game.pass();
    game.playerOne.assignDamage([game.id("p2", big)]);
    game.playerTwo.assignDamage([draven, ally]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(draven).zone).toBe("trash");
    expect(game.playerTwo.state.points).toBe(1);
    expect(game.playerOne.state.points).toBe(1);
  });
  it("also pays the opponent when a spell kills Draven during combat", () => {
    const game = setup(
      { board: [{ cardId: audacious }] },
      { hand: ["sfd-164-221"], board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const draven = game.id("p1", audacious);
    start(game, [draven]);
    game.pass();
    game.playerTwo.power(runes.fury); // Deflect is in addition to the spell's printed cost.
    cast(game, "sfd-164-221", [[draven]], "p2");
    expect(game.card(draven).zone).toBe("trash");
    expect(game.playerTwo.state.points).toBe(1);
    fight(game);
    game.settle({ triggerOrder: "listed" });
    expect(results(game)[0]?.player).toBe("p2");
  });
  it("does not pay the opponent for death outside combat", () => {
    const game = setup({ hand: ["ogn-229-298"], board: [{ cardId: audacious }] });
    cast(game, "ogn-229-298", [[game.id("p1", audacious)]]);
    expect(game.card(game.id("p1", audacious)).zone).toBe("trash");
    expect(game.playerTwo.state.points).toBe(0);
  });
  it("can score again on the opponent's turn", () => {
    const game = setup(
      { board: [{ cardId: audacious }] },
      { board: [{ cardId: small, location: "battlefield:0" }, { cardId: small }] },
    );
    start(game, [game.id("p1", audacious)]);
    fight(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.points).toBe(2);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    start(game, [game.id("p2", small, "board")], "battlefield:0", "p2");
    fight(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.points).toBe(3);
    expect(results(game)).toHaveLength(2);
  });
  it("only scores for the first combat it wins in the turn", () => {
    const game = setup(
      { hand: ["ogn-173-298"], board: [{ cardId: audacious }] },
      {
        board: [
          { cardId: small, location: "battlefield:0" },
          { cardId: small, location: "battlefield:1" },
        ],
      },
    );
    const draven = game.id("p1", audacious);
    start(game, [draven]);
    fight(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.points).toBe(2);
    fund(game, "ogn-173-298");
    game.playerOne.play(game.id("p1", "ogn-173-298", "hand"), {
      targets: [[draven]],
      destinations: ["p1:base"],
    });
    game.settle({ triggerOrder: "listed" });
    start(game, [draven], "battlefield:1");
    fight(game);
    game.settle({ triggerOrder: "listed" });
    expect(results(game)).toHaveLength(2);
    expect(game.playerOne.state.points).toBe(3);
  });
});
describe("Draven, Vanquisher", () => {
  it.each(["p1", "p2"] as const)(
    "can pay Fury on attack or defense (%s) and makes exhausted Gold on a win",
    (player) => {
      const game = setup(
        { board: [{ cardId: player === "p1" ? vanquisher : small }] },
        { board: [{ cardId: player === "p2" ? vanquisher : small, location: "battlefield:0" }] },
      );
      const draven = game.id(player, vanquisher);
      start(game, [game.id("p1", player === "p1" ? vanquisher : small)]);
      const before = game.might(draven);
      game.power(player, runes.fury);
      game.act(player, { type: "chooseTargets", targets: [], payCost: true });
      expect(game.state.players[player].power.fury).toBe(0);
      expect(game.might(draven)).toBe(before);
      game.settle({ triggerOrder: "listed" });
      expect(game.might(draven)).toBe(before + 2);
      fight(game);
      game.settle({ triggerOrder: "listed" });
      expect(tokens(game)).toEqual([
        expect.objectContaining({ controller: player, ready: false, location: `${player}:base` }),
      ]);
      game.act("p1", { type: "endTurn" });
      expect(game.might(draven)).toBe(before);
    },
  );
  it("may decline the paid bonus and still receives Gold for winning", () => {
    const game = setup(
      { board: [{ cardId: vanquisher }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    start(game, [game.id("p1", vanquisher)]);
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    fight(game);
    game.settle({ triggerOrder: "listed" });
    expect(tokens(game)).toHaveLength(1);
  });
  it("rejects wrong-domain payment atomically and saves a paid trigger before resolution", () => {
    const game = setup(
      { board: [{ cardId: vanquisher }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const id = game.id("p1", vanquisher, "board");
    start(game, [id]);
    game.power("p1", runes.calm);
    const before = game.state;
    expect(game.attempt("p1", { type: "chooseTargets", targets: [], payCost: true }).ok).toBe(
      false,
    );
    expect(game.state).toEqual(before);
    game.power("p1", runes.fury);
    game.act("p1", { type: "chooseTargets", targets: [], payCost: true });
    expect(game.state.players.p1.power).toMatchObject({ calm: 1, fury: 0 });
    expect(game.might(id)).toBe(4);
    game.pass();
    const saved = JSON.parse(JSON.stringify(game.state));
    const replayed = applyAction(saved, saved.priority, { type: "pass" });
    expect(replayed.ok).toBe(true);
    game.pass();
    if (replayed.ok)
      expect(JSON.parse(JSON.stringify(replayed.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
    expect(game.might(id)).toBe(6);
    expect(game.state.players.p1.power).toMatchObject({ calm: 1, fury: 0 });
  });
  it("does not refund Fury or grant Might when Draven leaves after paying", () => {
    const retreat = "ogn-104-298";
    const game = setup(
      { hand: [retreat], board: [{ cardId: vanquisher }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const id = game.id("p1", vanquisher, "board");
    start(game, [id]);
    game.power("p1", runes.fury);
    game.act("p1", { type: "chooseTargets", targets: [], payCost: true });
    cast(game, retreat, [[id]]);
    expect(game.state.cards[id].zone).toBe("hand");
    expect(game.state.cards[id].modifiers).toEqual([]);
    expect(game.state.players.p1.power.fury).toBe(0);
    expect(tokens(game)).toEqual([]);
  });
});
describe("Corrupt Enforcer", () => {
  it("discards on entering a battlefield and draws only after winning combat", () => {
    const game = setup(
      { hand: [unit], board: [{ cardId: enforcer }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const discarded = game.id("p1", unit, "hand");
    start(game, [game.id("p1", enforcer)]);
    game.playerOne.chooseCards([discarded]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(discarded).zone).toBe("trash");
    fight(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(1);
  });
});
