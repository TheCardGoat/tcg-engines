import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const smoke = "unl-083-219",
  crescent = "unl-072-219",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  sprite = "unl-t07",
  retreat = "ogn-104-298",
  flash = "ogs-011-024",
  portal = "sfd-078-221";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 16 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function start(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  fund(game, cardId, player);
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
function end(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  game.settle({ triggerOrder: "listed" });
}
function repeat(game: RiftboundTestEngine) {
  game.playerOne.power(runes.mind, 1);
  game.playerOne.activate(game.id("p1", portal, "board"), 0);
  game.settle({ triggerOrder: "listed" });
}

describe("Smoke and Mirrors", () => {
  for (const temporaryFirst of [false, true])
    it(`swaps both units if the ${temporaryFirst ? "first" : "second"} has Temporary, then draws`, () => {
      const game = setup({
        hand: [smoke],
        board: [
          { cardId: sprite, location: "battlefield:0", ready: false },
          { cardId: unit, ready: false },
        ],
      });
      const token = game.id("p1", sprite, "board"),
        ordinary = game.id("p1", unit, "board");
      const targets = temporaryFirst ? [[token], [ordinary]] : [[ordinary], [token]];
      cast(game, smoke, targets);
      expect(game.card(token)).toMatchObject({ location: "p1:base", ready: false });
      expect(game.card(ordinary)).toMatchObject({ location: "battlefield:0", ready: false });
      expect(game.playerOne.state.cardsDrawnThisTurn).toBe(1);
      expect(game.state.events.filter((e) => e.type === "moved")).toHaveLength(2);
    });
  it("requires two distinct friendly units at different locations, but Temporary is not a targeting restriction", () => {
    const game = setup(
      {
        hand: [smoke],
        board: [{ cardId: unit }, { cardId: unit }, { cardId: big, location: "battlefield:0" }],
      },
      { board: [{ cardId: unit, location: "battlefield:1" }] },
    );
    const [first, same] = game.ids("p1", unit, "board"),
      elsewhere = game.id("p1", big, "board");
    fund(game, smoke);
    const card = game.id("p1", smoke, "hand");
    for (const second of [first, same, game.id("p2", unit, "board")])
      game.playerOne.expectFailure({ type: "play", card, targets: [[first], [second]] });
    const action = { type: "play" as const, card, targets: [[first], [elsewhere]] };
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(true);
    let suggested = false;
    for (const candidate of suggestedActions(game.state, "p1")) {
      if (
        candidate.type === "play" &&
        candidate.card === card &&
        JSON.stringify(candidate.targets) === JSON.stringify(action.targets)
      ) {
        suggested = true;
        break;
      }
    }
    expect(suggested).toBe(true);
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(first).location).toBe("p1:base");
    expect(game.card(elsewhere).location).toBe("battlefield:0");
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(1);
  });
  for (const targetToReturn of [0, 1])
    it(`still draws when target ${targetToReturn + 1} returns to hand`, () => {
      const game = setup({
        hand: [smoke, retreat],
        board: [{ cardId: "unl-081-219", location: "battlefield:0" }, { cardId: unit }],
      });
      const first = game.id("p1", "unl-081-219", "board"),
        second = game.id("p1", unit, "board");
      start(game, smoke, [[first], [second]]);
      cast(game, retreat, [[[first, second][targetToReturn]]]);
      expect(game.state.events.filter((e) => e.type === "moved")).toHaveLength(0);
      expect(game.playerOne.state.cardsDrawnThisTurn).toBe(1);
    });
  it("does not swap after both targets converge at base", () => {
    const game = setup({
      hand: [smoke, flash],
      board: [{ cardId: sprite, location: "battlefield:0" }, { cardId: unit }],
    });
    const first = game.id("p1", sprite, "board"),
      second = game.id("p1", unit, "board");
    start(game, smoke, [[first], [second]]);
    cast(game, flash, [[first]]);
    expect(game.card(first).location).toBe("p1:base");
    expect(game.card(second).location).toBe("p1:base");
    expect(game.state.events.filter((e) => e.type === "moved")).toHaveLength(1);
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(1);
  });
  it("negates one prohibited move without negating the other or the draw", () => {
    const game = setup({
      hand: [smoke],
      board: [{ cardId: "unl-111-219", location: "battlefield:0" }, { cardId: sprite }],
    });
    const sentry = game.id("p1", "unl-111-219", "board"),
      token = game.id("p1", sprite, "board");
    cast(game, smoke, [[sentry], [token]]);
    expect(game.card(sentry).location).toBe("battlefield:0");
    expect(game.card(token).location).toBe("battlefield:0");
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(1);
  });
  it("from Hidden restricts only the first target to the hidden battlefield", () => {
    const game = setup(
      {
        hand: [smoke],
        board: [
          { cardId: "unl-081-219", location: "battlefield:0" },
          { cardId: unit },
          { cardId: big, location: "battlefield:1" },
        ],
      },
      { hand: ["ogn-058-298"], board: [{ cardId: unit }] },
    );
    game.playerOne.power(runes.body, 1);
    const card = game.id("p1", smoke, "hand");
    game.playerOne.hide(card, "battlefield:0");
    end(game);
    start(game, "ogn-058-298", [[game.id("p2", unit, "board")]], "p2");
    game.pass();
    const local = game.id("p1", "unl-081-219", "board"),
      base = game.id("p1", unit, "board"),
      remote = game.id("p1", big, "board");
    game.playerOne.expectFailure({ type: "play", card, targets: [[remote], [base]] });
    game.playerOne.play(card, { targets: [[local], [base]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(local).location).toBe("p1:base");
    expect(game.card(base).location).toBe("battlefield:0");
  });
  it("Repeat remaps its linked targets and conditional movement separately", () => {
    const game = setup({
      hand: [smoke],
      board: [{ cardId: sprite, location: "battlefield:0" }, { cardId: unit }, { cardId: portal }],
    });
    const first = game.id("p1", sprite, "board"),
      second = game.id("p1", unit, "board");
    repeat(game);
    game.playerOne.energy(4);
    game.playerOne.play(game.id("p1", smoke, "hand"), {
      repeat: [0],
      targets: [[first], [second], [first], [second]],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(first).location).toBe("battlefield:0");
    expect(game.card(second).location).toBe("p1:base");
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(2);
  });
});

describe("Crescent Strike", () => {
  it("deals four to its chosen enemy and one to every other enemy at that battlefield", () => {
    const game = setup(
      { hand: [crescent], board: [{ cardId: unit, location: "battlefield:1" }] },
      {
        board: [
          { cardId: big, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit },
        ],
      },
    );
    const primary = game.id("p2", big, "board"),
      [other, base] = game.ids("p2", unit, "board");
    cast(game, crescent, [["battlefield:0"], [primary]]);
    expect(game.card(primary).damage).toBe(4);
    const hits = game.state.events.filter((event) => event.type === "damage");
    expect(hits).toHaveLength(2);
    expect(hits[0]!.damageBatch).toBeGreaterThan(0);
    expect(hits[1]!.damageBatch).toBe(hits[0]!.damageBatch);
    expect(game.card(other).damage).toBe(1);
    expect(game.card(base).damage).toBe(0);
    expect(game.card(game.id("p1", unit, "board")).damage).toBe(0);
  });
  it("rejects a primary target at a different battlefield, in base, or friendly", () => {
    const game = setup(
      { hand: [crescent], board: [{ cardId: unit, location: "battlefield:0" }] },
      { board: [{ cardId: unit, location: "battlefield:1" }, { cardId: unit }] },
    );
    fund(game, crescent);
    for (const target of [...game.ids("p2", unit, "board"), game.id("p1", unit, "board")])
      game.playerOne.expectFailure({
        type: "play",
        card: game.id("p1", crescent, "hand"),
        targets: [["battlefield:0"], [target]],
      });
  });
  for (const response of [retreat, flash])
    it(`still hits other enemies if ${response} removes the primary target`, () => {
      const game = setup(
        { hand: [crescent] },
        {
          hand: [response],
          board: [
            { cardId: big, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:0" },
          ],
        },
      );
      const primary = game.id("p2", big, "board"),
        other = game.id("p2", unit, "board");
      start(game, crescent, [["battlefield:0"], [primary]]);
      cast(game, response, [[primary]], "p2");
      expect(game.card(primary).damage).toBe(0);
      expect(game.card(other).damage).toBe(1);
    });
  it("charges Deflect only for the chosen unit and can damage untargetable bystanders", () => {
    const game = setup(
      { hand: [crescent] },
      {
        board: [
          { cardId: "unl-030-219", location: "battlefield:0" },
          { cardId: "unl-t02", location: "battlefield:0" },
          { cardId: "sfd-105-221", location: "battlefield:0" },
        ],
      },
    );
    const primary = game.id("p2", "unl-030-219", "board");
    fund(game, crescent);
    const action = {
      type: "play" as const,
      card: game.id("p1", crescent, "hand"),
      targets: [["battlefield:0"], [primary]],
    };
    game.playerOne.expectFailure(action);
    game.playerOne.power(runes.body, 1);
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p2", "unl-t02")).zone).toBe("removed");
    expect(game.card(game.id("p2", "sfd-105-221", "board")).damage).toBe(1);
  });
  it("Repeat remaps the battlefield binding and the excluded primary target", () => {
    const game = setup(
      { hand: [crescent], board: [{ cardId: portal }] },
      {
        board: [
          { cardId: big, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
          { cardId: big, location: "battlefield:1" },
          { cardId: unit, location: "battlefield:1" },
        ],
      },
    );
    const [first, second] = game.ids("p2", big, "board"),
      others = game.ids("p2", unit, "board");
    repeat(game);
    fund(game, crescent);
    fund(game, crescent);
    const action = {
      type: "play" as const,
      card: game.id("p1", crescent, "hand"),
      repeat: [0],
      targets: [["battlefield:0"], [first], ["battlefield:1"], [second]],
    };
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(true);
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    for (const target of [first, second]) expect(game.card(target).damage).toBe(4);
    for (const target of others) expect(game.card(target).damage).toBe(1);
  });
});
