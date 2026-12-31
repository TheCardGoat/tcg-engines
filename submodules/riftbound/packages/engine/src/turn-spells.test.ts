import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, projectGame } from "./index.ts";
import type { PlayerId } from "./index.ts";
import type { PlayerFixture } from "./test-engine.ts";
const odds = "sfd-001-221",
  bush = "sfd-004-221",
  storm = "sfd-017-221",
  divide = "sfd-043-221",
  money = "sfd-162-221",
  rally = "sfd-166-221";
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
  Object.values(runes).flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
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
function nextTurn(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  game.settle({ triggerOrder: "listed" });
}
function combat(hand: string[]) {
  const game = setup(
    { hand, board: [{ cardId: big }] },
    {
      hand: ["ogn-104-298"],
      board: [
        { cardId: unit, location: "battlefield:0" },
        { cardId: small, location: "battlefield:0" },
      ],
    },
  );
  const attacker = game.id("p1", big);
  game.playerOne.move([attacker], "battlefield:0");
  game.settle({ triggerOrder: "listed" });
  return { game, attacker };
}
describe("Against the Odds and Sudden Storm", () => {
  it("counts only enemies at the target's current battlefield and freezes the granted amount", () => {
    const { game, attacker } = combat([odds]);
    cast(game, odds, [[attacker]]);
    expect(game.might(attacker)).toBe(12);
    cast(game, "ogn-104-298", [[game.id("p2", small)]], "p2");
    expect(game.might(attacker)).toBe(12);
  });
  it("recounts after a response removes an enemy", () => {
    const { game, attacker } = combat([odds]);
    start(game, odds, [[attacker]]);
    cast(game, "ogn-104-298", [[game.id("p2", small)]], "p2");
    expect(game.might(attacker)).toBe(10);
  });
  it("rejects a base unit and grants zero on an empty friendly battlefield", () => {
    const game = setup({
      hand: [odds],
      board: [{ cardId: big }, { cardId: unit, location: "battlefield:0" }],
    });
    game.playerOne.energy(2);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", odds),
      targets: [[game.id("p1", big)]],
    });
    cast(game, odds, [[game.id("p1", unit)]]);
    expect(game.might(game.id("p1", unit))).toBe(4);
  });
  it("deals four to an attacker but two to a defender", () => {
    const { game, attacker } = combat([storm, storm]);
    cast(game, storm, [[attacker]]);
    expect(game.card(attacker).damage).toBe(4);
    const defender = game.id("p2", unit);
    cast(game, storm, [[defender]]);
    expect(game.card(defender).damage).toBe(2);
  });
  it("deals two outside combat and ignores a target recalled in response", () => {
    const game = setup(
      { hand: [storm, storm] },
      { hand: ["ogn-104-298"], board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const target = game.id("p2", big);
    cast(game, storm, [[target]]);
    expect(game.card(target).damage).toBe(2);
    start(game, storm, [[target]]);
    cast(game, "ogn-104-298", [[target]], "p2");
    expect(game.card(target).zone).toBe("hand");
  });
});
describe("Emperor's Divide", () => {
  it("moves exhausted and ready units together while preserving readiness", () => {
    const game = setup({
      hand: [divide],
      board: [
        { cardId: big, location: "battlefield:0", ready: false },
        { cardId: unit, location: "battlefield:0" },
      ],
    });
    const a = game.id("p1", big),
      b = game.id("p1", unit);
    cast(game, divide, [[a, b]]);
    expect(game.card(a)).toMatchObject({ location: "p1:base", ready: false });
    expect(game.card(b)).toMatchObject({ location: "p1:base", ready: true });
  });
  it("allows zero targets but rejects targets at different battlefields", () => {
    const game = setup({
      hand: [divide],
      board: [
        { cardId: big, location: "battlefield:0" },
        { cardId: unit, location: "battlefield:1" },
      ],
    });
    game.playerOne.energy(2);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", divide),
      targets: [[game.id("p1", big), game.id("p1", unit)]],
    });
    cast(game, divide, [[]]);
    expect(game.card(game.id("p1", big)).location).toBe("battlefield:0");
  });
});
describe("Hidden and Repeat spell continuations", () => {
  it("restricts Hidden Emperor's Divide to the battlefield where it was hidden", () => {
    const game = setup({
      hand: [divide],
      board: [
        { cardId: big, location: "battlefield:0" },
        { cardId: unit, location: "battlefield:1" },
      ],
    });
    const spell = game.id("p1", divide),
      here = game.id("p1", big),
      elsewhere = game.id("p1", unit);
    game.playerOne.power(runes.calm);
    game.playerOne.hide(spell, "battlefield:0");
    nextTurn(game);
    nextTurn(game);
    game.playerOne.expectFailure({ type: "play", card: spell, targets: [[elsewhere]] });
    game.playerOne.play(spell, { targets: [[here]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(here).location).toBe("p1:base");
    expect(game.card(elsewhere).location).toBe("battlefield:1");
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("Hidden Bushwhack applies to later unit plays in base too", () => {
    const game = setup({ hand: [bush, unit], board: [{ cardId: big, location: "battlefield:0" }] });
    const spell = game.id("p1", bush);
    game.playerOne.power(runes.calm);
    game.playerOne.hide(spell, "battlefield:0");
    nextTurn(game);
    nextTurn(game);
    game.playerOne.play(spell);
    game.settle({ triggerOrder: "listed" });
    cast(game, unit);
    expect(game.card(game.id("p1", unit, "board"))).toMatchObject({
      location: "p1:base",
      ready: true,
    });
    expect(game.card(game.id("p1", gold))).toMatchObject({
      location: "p1:base",
      ready: false,
    });
  });
  it("Repeated Blood Money cannot reuse the first execution's controller snapshot", () => {
    const game = setup(
      { hand: [money], board: [{ cardId: "sfd-078-221" }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    game.playerOne.power(runes.mind);
    game.playerOne.activate(game.id("p1", "sfd-078-221"), 0);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.energy(4);
    const victim = game.id("p2", small);
    game.playerOne.play(game.id("p1", money), { repeat: [0], targets: [[victim], [victim]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.ids("p1", gold, "board")).toHaveLength(1);
  });
  it("Repeated Against the Odds uses each target's own battlefield", () => {
    const game = setup(
      {
        hand: [odds],
        board: [
          { cardId: "sfd-078-221" },
          { cardId: big },
          { cardId: unit, location: "battlefield:1" },
        ],
      },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    game.playerOne.power(runes.mind);
    game.playerOne.activate(game.id("p1", "sfd-078-221"), 0);
    game.settle({ triggerOrder: "listed" });
    const attacker = game.id("p1", big),
      other = game.id("p1", unit);
    game.playerOne.move([attacker], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    if (game.state.priority !== "p1") game.pass();
    game.playerOne.energy(4);
    game.playerOne.play(game.id("p1", odds), { repeat: [0], targets: [[attacker], [other]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.might(attacker)).toBe(10);
    expect(game.might(other)).toBe(4);
  });
});

describe("Blood Money", () => {
  for (const player of ["p1", "p2"] as const)
    it(`creates ${player === "p1" ? "two" : "one"} exhausted Gold for a ${player} victim`, () => {
      const game = setup(
        {
          hand: [money],
          board: player === "p1" ? [{ cardId: small, location: "battlefield:0" }] : [],
        },
        { board: player === "p2" ? [{ cardId: small, location: "battlefield:0" }] : [] },
      );
      const victim = game.id(player, small);
      cast(game, money, [[victim]]);
      expect(game.card(victim).zone).toBe("trash");
      const tokens = game.ids("p1", gold, "board");
      expect(tokens).toHaveLength(player === "p1" ? 2 : 1);
      expect(tokens.every((id) => !game.card(id).ready)).toBe(true);
    });
  it("still creates Gold when Hourglass replaces the kill", () => {
    const game = setup(
      { hand: [money] },
      { board: [{ cardId: small, location: "battlefield:0" }, { cardId: "ogn-077-298" }] },
    );
    const victim = game.id("p2", small);
    cast(game, money, [[victim]]);
    expect(game.card(victim).zone).toBe("board");
    expect(game.card(game.id("p2", "ogn-077-298")).zone).toBe("trash");
    expect(game.ids("p1", gold, "board")).toHaveLength(1);
  });
  it("creates no Gold if the target leaves before resolution", () => {
    const game = setup(
      { hand: [money] },
      { hand: ["ogn-104-298"], board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const victim = game.id("p2", small);
    start(game, money, [[victim]]);
    cast(game, "ogn-104-298", [[victim]], "p2");
    expect(game.ids("p1", gold, "board")).toHaveLength(0);
  });
  it("rechecks Might after a reaction increases it above two", () => {
    const game = setup(
      { hand: [money] },
      { hand: ["sfd-034-221"], board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const victim = game.id("p2", small);
    start(game, money, [[victim]]);
    cast(game, "sfd-034-221", [[victim]], "p2");
    expect(game.card(victim).zone).toBe("board");
    expect(game.ids("p1", gold, "board")).toHaveLength(0);
  });
});
describe("Bushwhack and Rally the Troops", () => {
  it("readies every subsequent friendly unit, leaves Gold exhausted, and expires", () => {
    const game = setup({ hand: [bush, unit, small] });
    cast(game, bush);
    expect(game.card(game.id("p1", gold)).ready).toBe(false);
    expect(projectGame(game.state).players.p1.enterReadyThisTurn).toBe(true);
    cast(game, unit);
    cast(game, small);
    expect(game.card(game.id("p1", unit, "board")).ready).toBe(true);
    expect(game.card(game.id("p1", small, "board")).ready).toBe(true);
    nextTurn(game);
    nextTurn(game);
    expect(game.playerOne.state.enterReadyThisTurn).toBe(false);
    cast(game, unit);
    expect(game.ids("p1", unit, "board").map((id) => game.card(id).ready)).toContain(false);
  });
  it("draws once and buffs new units through separate responseable triggers, never existing units or gear", () => {
    const game = setup({ hand: [rally, unit, small, "ogn-098-298"], board: [{ cardId: big }] });
    const initialHand = game.playerOne.state.hand.length;
    cast(game, rally);
    expect(game.playerOne.state.hand.length).toBe(initialHand);
    expect(game.card(game.id("p1", big)).buff).toBe(0);
    start(game, unit);
    const played = game.id("p1", unit, "board");
    expect(game.card(played).buff).toBe(0);
    expect(game.state.chain).toHaveLength(1);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(played).buff).toBe(1);
    cast(game, small);
    expect(game.card(game.id("p1", small, "board")).buff).toBe(1);
    cast(game, "ogn-098-298");
    expect(game.card(game.id("p1", "ogn-098-298", "board")).buff).toBe(0);
  });
  it("ignores an enemy Reaction unit while both turn effects are active", () => {
    const game = setup({ hand: [bush, rally, unit] }, { hand: ["ogn-241-298"] });
    cast(game, bush);
    cast(game, rally);
    start(game, unit);
    cast(game, "ogn-241-298", [], "p2");
    const enemy = game.id("p2", "ogn-241-298", "board");
    expect(game.card(enemy)).toMatchObject({ ready: false, buff: 0 });
    expect(game.card(game.id("p1", unit, "board"))).toMatchObject({ ready: true, buff: 1 });
    expect(game.state.delayedTriggers).toHaveLength(1);
  });
  it("does not buff an opponent's unit and stops observing at turn end", () => {
    const game = setup({ hand: [rally, unit] }, { hand: [small] });
    cast(game, rally);
    nextTurn(game);
    cast(game, small, [], "p2");
    expect(game.card(game.id("p2", small, "board")).buff).toBe(0);
    expect(game.state.delayedTriggers).toEqual([]);
    nextTurn(game);
    cast(game, unit);
    expect(game.card(game.id("p1", unit, "board")).buff).toBe(0);
  });
  it("buffs and readies played Sand Soldier tokens", () => {
    const game = setup({ hand: [bush, rally, "sfd-154-221"] });
    cast(game, bush);
    cast(game, rally);
    cast(game, "sfd-154-221");
    expect(game.state.prompt?.type).toBe("token");
    game.playerOne.chooseLocation("p1:base");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", "token:sand-soldier", "board"))).toMatchObject({
      ready: true,
      buff: 1,
    });
  });
  it("a departed unit is not buffed, and multiple observers do not stack ordinary buffs", () => {
    const game = setup({ hand: [rally, rally, unit, small, "ogn-104-298"] });
    cast(game, rally);
    cast(game, rally);
    start(game, unit);
    const departed = game.id("p1", unit, "board");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(departed).buff).toBe(1);
    start(game, small);
    const target = game.id("p1", small, "board");
    // Finalize simultaneous triggers without resolving either one.
    if (game.state.prompt?.type === "orderTriggers")
      game.playerOne.orderTriggers(game.state.prompt.ids);
    cast(game, "ogn-104-298", [[target]]);
    expect(game.card(target)).toMatchObject({ zone: "hand", buff: 0 });
  });
  it("serializes a pending Rally trigger without changing its continuation", () => {
    const game = setup({ hand: [rally, unit] });
    cast(game, rally);
    start(game, unit);
    const state = JSON.parse(JSON.stringify(game.state));
    let result = applyAction(state, state.priority, { type: "pass" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    result = applyAction(result.state, result.state.priority, { type: "pass" });
    expect(result.ok).toBe(true);
    game.settle({ triggerOrder: "listed" });
    if (result.ok)
      expect(JSON.parse(JSON.stringify(result.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
  });
});
