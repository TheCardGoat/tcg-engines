import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, keyword, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const surfer = "ven-004-166",
  tank = "ogn-054-298",
  small = "ogn-044-298",
  guard = "ogn-219-298",
  retreat = "ogn-104-298",
  stun = "ogn-050-298",
  block = "ogn-057-298",
  caitlyn = "ogn-068-298",
  mirror = "unl-200-219";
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
    Object.values(runes).flatMap((cardId) => Array.from({ length: 6 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [{ cardId: surfer }])] },
      p2: {
        ...p2,
        board: [
          ...resources(),
          ...(p2.board ?? [
            { cardId: small, location: "battlefield:0" },
            { cardId: tank, location: "battlefield:0" },
          ]),
        ],
      },
    },
    ["ogn-297-298", "ogn-297-298"],
  );
}
function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.act(player, { type: "play", card: game.id(player, cardId, "hand"), targets });
  game.resolveChain();
}
function attack(game: RiftboundTestEngine, cards = [game.id("p1", surfer, "board")]) {
  game.act("p1", { type: "move", cards, destination: "battlefield:0" });
}
function assignment(game: RiftboundTestEngine) {
  game.pass();
  game.pass();
  expect(game.state.prompt).toMatchObject({ type: "damage", player: "p1" });
}
function targets(game: RiftboundTestEngine) {
  return [game.id("p2", small, "board"), game.id("p2", tank, "board")];
}
// Core 766–767 and Dune Surfer's official text. Tank remains present; only
// this controller's combat assignment at the source's current location ignores it.
describe("Dune Surfer ignores Tank only during its controller's local assignment", () => {
  it("assigns lethal to an ordinary defender before Tank without removing the keyword", () => {
    const game = setup(),
      [other, first] = targets(game),
      source = game.id("p1", surfer, "board");
    attack(game);
    assignment(game);
    expect(keyword(game.state, game.state.cards[first], "tank")).toBe(1);
    game.act("p1", { type: "assignDamage", order: [other, first] });
    expect(game.state.showdown?.assignments.p1).toEqual({ [other]: 2, [first]: 1 });
    game.act("p2", { type: "assignDamage", order: [source] });
    expect(game.state.cards[other].zone).toBe("trash");
    expect(game.state.cards[first]).toMatchObject({ zone: "board", damage: 0 });
    expect(keyword(game.state, game.state.cards[first], "tank")).toBe(1);
  });
  it.each(["p1:base", "battlefield:1"] as const)(
    "does not ignore Tank with Dune Surfer at %s",
    (location) => {
      const game = setup({ board: [{ cardId: surfer, location }, { cardId: guard }] });
      attack(game, [game.id("p1", guard, "board")]);
      assignment(game);
      const before = game.state;
      expect(game.attempt("p1", { type: "assignDamage", order: targets(game) }).ok).toBe(false);
      expect(game.state).toEqual(before);
      game.act("p1", { type: "assignDamage", order: targets(game).reverse() });
    },
  );
  it("does not let an opposing Dune Surfer waive your Tank-first requirement", () => {
    const game = setup(
      { board: [{ cardId: guard }] },
      {
        board: [
          { cardId: surfer, location: "battlefield:0" },
          { cardId: tank, location: "battlefield:0" },
        ],
      },
    );
    attack(game, [game.id("p1", guard, "board")]);
    assignment(game);
    const source = game.id("p2", surfer, "board"),
      first = game.id("p2", tank, "board");
    expect(game.attempt("p1", { type: "assignDamage", order: [source, first] }).ok).toBe(false);
    game.act("p1", { type: "assignDamage", order: [first, source] });
  });
  it("works for the defender even when Dune Surfer has been assigned lethal simultaneously", () => {
    const game = setup(
      { board: [{ cardId: tank }, { cardId: guard }] },
      {
        board: [
          { cardId: surfer, location: "battlefield:0" },
          { cardId: guard, location: "battlefield:0" },
        ],
      },
    );
    const first = game.id("p1", tank, "board"),
      other = game.id("p1", guard, "board"),
      source = game.id("p2", surfer, "board"),
      defender = game.id("p2", guard, "board");
    attack(game, [first, other]);
    assignment(game);
    game.act("p1", { type: "assignDamage", order: [source, defender] });
    expect(game.state.showdown?.assignments.p1?.[source]).toBe(3);
    expect(game.state.cards[source].zone).toBe("board");
    game.act("p2", { type: "assignDamage", order: [other, first] });
    expect(game.state.cards[other].zone).toBe("trash");
    expect(game.state.cards[first].zone).toBe("trash");
  });
  it("stunning Dune Surfer removes its damage contribution but leaves the ignore ability active", () => {
    const game = setup({ hand: [stun], board: [{ cardId: surfer }, { cardId: guard }] }),
      source = game.id("p1", surfer, "board");
    cast(game, stun, [[source]]);
    attack(game, [source, game.id("p1", guard, "board")]);
    assignment(game);
    expect(game.state.prompt).toMatchObject({ amount: 4 });
    const [other, first] = targets(game);
    game.act("p1", { type: "assignDamage", order: [other, first] });
    expect(game.state.showdown?.assignments.p1).toEqual({ [other]: 2, [first]: 2 });
  });
  it("returning Dune Surfer before assignment restores Tank's requirement", () => {
    const game = setup({ hand: [retreat], board: [{ cardId: surfer }, { cardId: guard }] }),
      source = game.id("p1", surfer, "board");
    attack(game, [source, game.id("p1", guard, "board")]);
    cast(game, retreat, [[source]]);
    assignment(game);
    expect(game.state.cards[source].zone).toBe("hand");
    expect(game.attempt("p1", { type: "assignDamage", order: targets(game) }).ok).toBe(false);
    game.act("p1", { type: "assignDamage", order: targets(game).reverse() });
  });
  it("ignores granted Tank as well as printed Tank", () => {
    const game = setup(
        { hand: [block] },
        {
          board: [
            { cardId: guard, location: "battlefield:0" },
            { cardId: small, location: "battlefield:0" },
          ],
        },
      ),
      first = game.id("p2", guard, "board"),
      other = game.id("p2", small, "board");
    cast(game, block, [[first]]);
    expect(keyword(game.state, game.state.cards[first], "tank")).toBe(1);
    attack(game);
    assignment(game);
    game.act("p1", { type: "assignDamage", order: [other, first] });
    expect(game.state.showdown?.assignments.p1).toEqual({ [other]: 2, [first]: 1 });
    expect(keyword(game.state, game.state.cards[first], "tank")).toBe(1);
  });
  it.each([false, true])(
    "keeps Backline active even if that unit also has Tank=%s",
    (grantTank) => {
      const game = setup(
          { hand: grantTank ? [block] : [] },
          {
            board: [
              { cardId: caitlyn, location: "battlefield:0" },
              { cardId: small, location: "battlefield:0" },
            ],
          },
        ),
        last = game.id("p2", caitlyn, "board"),
        other = game.id("p2", small, "board");
      if (grantTank) cast(game, block, [[last]]);
      attack(game);
      assignment(game);
      expect(game.attempt("p1", { type: "assignDamage", order: [last, other] }).ok).toBe(false);
      game.act("p1", { type: "assignDamage", order: [other, last] });
      expect(game.state.showdown?.assignments.p1).toEqual({ [other]: 2, [last]: 1 });
      expect(keyword(game.state, game.state.cards[last], "backline")).toBe(1);
    },
  );
  it("a Reflection copying Dune Surfer carries the local ignore ability", () => {
    const game = setup({ hand: [mirror], board: [{ cardId: surfer }] });
    cast(game, mirror, [[game.id("p1", surfer, "board")]]);
    const copy = Object.values(game.state.cards).find(
      (c) => c.zone === "board" && c.cardId === "unl-t06",
    )!;
    attack(game, [copy.id]);
    assignment(game);
    game.act("p1", { type: "assignDamage", order: targets(game) });
    const [other, first] = targets(game);
    expect(game.state.showdown?.assignments.p1).toEqual({ [other]: 2, [first]: 1 });
  });
  it("suggests the newly legal order and resumes the assignment after JSON serialization", () => {
    const game = setup();
    attack(game);
    assignment(game);
    const action = { type: "assignDamage" as const, order: targets(game) };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(action);
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(result.ok).toBe(true);
    if (result.ok)
      expect(JSON.parse(JSON.stringify(result.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
  });
});
