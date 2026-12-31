import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  effectiveMight,
  suggestedActions,
  projectGame,
} from "./index.ts";
import type { PlayerId, PlayerFixture } from "./index.ts";
const swap = "sfd-145-221",
  protect = "sfd-194-221",
  hit = "ogn-005-298",
  flurry = "ogn-133-298",
  spirit = "ogn-145-298";
const big = "ogn-088-298",
  small = "ogn-044-298",
  unit = "ogn-219-298",
  blade = "sfd-095-221";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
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
function choose(game: RiftboundTestEngine, index = 0) {
  const prompt = game.state.prompt;
  if (prompt?.type !== "damageReplacement") throw new Error("Expected damage replacement");
  game.asPlayer(prompt.player).chooseDamageReplacement(prompt.options[index].id);
  game.settle({ triggerOrder: "listed" });
}
function closeCombat(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed" });
  game.pass();
  game.pass();
  expect(game.state.prompt?.type).toBe("damage");
}
describe("Counter Strike", () => {
  it("draws one and prevents only the first damage event, including its bonus", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [protect, hit, hit],
          board: [...resources(), { cardId: big, location: "battlefield:0" }],
        },
      },
      ["ogn-296-298", "ogn-280-298"],
    );
    const target = game.id("p1", big),
      deck = game.playerOne.state.deck.length;
    cast(game, protect, [[target]]);
    expect(game.playerOne.state.deck).toHaveLength(deck - 1);
    cast(game, hit, [[target]]);
    expect(game.card(target).damage).toBe(0);
    expect(game.card(target).nextDamagePreventions).toEqual([]);
    expect(
      game.state.events.some(
        (e) => e.type === "damagePrevented" && e.card === target && e.amount === 4,
      ),
    ).toBe(true);
    cast(game, hit, [[target]]);
    expect(game.card(target).damage).toBe(4);
  });
  it("does not prevent a later instruction in the same spell", () => {
    const game = setup({
      hand: [protect, "ogn-029-298"],
      board: [{ cardId: big, location: "battlefield:0" }],
    });
    const target = game.id("p1", big);
    cast(game, protect, [[target]]);
    cast(game, "ogn-029-298", [[target], [target]]);
    expect(game.card(target).damage).toBe(3);
  });
  it("lets the affected unit's controller choose between two shields and preserves the other", () => {
    const game = setup(
      { hand: [protect, protect, hit, hit, hit] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const target = game.id("p2", big);
    cast(game, protect, [[target]]);
    cast(game, protect, [[target]]);
    cast(game, hit, [[target]]);
    const prompt = game.state.prompt;
    expect(prompt?.type).toBe("damageReplacement");
    if (prompt?.type !== "damageReplacement") return;
    expect(prompt.player).toBe("p2");
    expect(prompt.options).toHaveLength(2);
    const action = { type: "chooseDamageReplacement" as const, replacement: prompt.options[1].id };
    game.playerOne.expectFailure(action);
    game.playerTwo.expectFailure({ ...action, replacement: "unknown" });
    expect(suggestedActions(game.state, "p2")).toContainEqual(action);
    const saved = JSON.parse(JSON.stringify(game.state));
    const result = applyAction(saved, "p2", action);
    expect(result.ok).toBe(true);
    game.act("p2", action);
    game.settle({ triggerOrder: "listed" });
    if (result.ok)
      expect(JSON.parse(JSON.stringify(result.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
    expect(game.card(target).nextDamagePreventions?.map((p) => p.id)).toEqual([
      prompt.options[0].id,
    ]);
    expect(
      projectGame(game.state, "p1").cards.find((c) => c.id === target)?.nextDamagePreventions,
    ).toHaveLength(1);
    cast(game, hit, [[target]]);
    expect(game.card(target).damage).toBe(0);
    cast(game, hit, [[target]]);
    expect(game.card(target).damage).toBe(3);
  });
  it.each(["effectDamage", "nextDamage"] as const)(
    "orders %s first when Unyielding Spirit also applies",
    (kind) => {
      const game = setup({
        hand: [protect, spirit, hit],
        board: [{ cardId: big, location: "battlefield:0" }],
      });
      const target = game.id("p1", big);
      cast(game, protect, [[target]]);
      cast(game, spirit);
      cast(game, hit, [[target]]);
      const prompt = game.state.prompt;
      if (prompt?.type !== "damageReplacement") throw new Error("Expected competing replacements");
      choose(
        game,
        prompt.options.findIndex((option) => option.kind === kind),
      );
      expect(game.card(target).damage).toBe(0);
      expect(game.card(target).nextDamagePreventions).toHaveLength(kind === "nextDamage" ? 0 : 1);
    },
  );
  it("does not fire a damage trigger when the entire event is prevented", () => {
    const game = setup({
      hand: ["ogn-254-298", protect, flurry],
      board: [{ cardId: big, location: "battlefield:0" }],
    });
    const target = game.id("p1", big);
    cast(game, "ogn-254-298", [[target]]);
    cast(game, protect, [[target]]);
    cast(game, flurry);
    expect(game.card(target)).toMatchObject({ zone: "board", damage: 0 });
    expect(game.state.delayedTriggers).toHaveLength(1);
  });
  it("still draws if the chosen unit leaves in response", () => {
    const game = setup({ hand: [protect, "ogn-104-298"], board: [{ cardId: unit }] });
    const target = game.id("p1", unit),
      deck = game.playerOne.state.deck.length;
    start(game, protect, [[target]]);
    cast(game, "ogn-104-298", [[target]]);
    expect(game.card(target)).toMatchObject({ zone: "hand", nextDamagePreventions: [] });
    expect(game.playerOne.state.deck).toHaveLength(deck - 1);
  });
  it("expires at turn end and clears when the unit leaves and is replayed", () => {
    const game = setup({ hand: [protect, protect, "ogn-104-298"], board: [{ cardId: unit }] });
    const target = game.id("p1", unit);
    cast(game, protect, [[target]]);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).nextDamagePreventions).toEqual([]);
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    cast(game, protect, [[target]]);
    cast(game, "ogn-104-298", [[target]]);
    cast(game, unit);
    expect(game.card(target).nextDamagePreventions).toEqual([]);
  });
  it("prevents unit-dealt fight damage and does not prevent the other side of the fight", () => {
    const game = setup(
      { hand: [protect, "ogn-128-298"], board: [{ cardId: small }] },
      { board: [{ cardId: big }] },
    );
    const a = game.id("p1", small),
      b = game.id("p2", big);
    cast(game, protect, [[a]]);
    cast(game, "ogn-128-298", [[a], [b]]);
    expect(game.card(a)).toMatchObject({ zone: "board", damage: 0 });
    expect(game.card(b).damage).toBe(2);
  });
  it("does not consume protection when a zero-Might unit deals no fight damage", () => {
    const game = setup(
      { hand: ["sfd-196-221", protect, "ogn-128-298"], board: [{ cardId: "ogn-096-298" }] },
      { board: [{ cardId: big }] },
    );
    const a = game.id("p1", "ogn-096-298"),
      b = game.id("p2", big);
    cast(game, "sfd-196-221", [[b], [a]]);
    cast(game, protect, [[b]]);
    cast(game, "ogn-128-298", [[a], [b]]);
    expect(game.card(a).zone).toBe("trash");
    expect(game.card(b).damage).toBe(0);
    expect(game.card(b).nextDamagePreventions).toHaveLength(1);
  });
  it("keeps protection after the unit moves to base", () => {
    const game = setup({
      hand: [protect, "ogs-011-024", "ogn-029-298"],
      board: [{ cardId: big, location: "battlefield:0" }],
    });
    const target = game.id("p1", big);
    cast(game, protect, [[target]]);
    cast(game, "ogs-011-024", [[target]]);
    expect(game.card(target).location).toBe("p1:base");
    cast(game, "ogn-029-298", [[target], [target]]);
    expect(game.card(target).damage).toBe(3);
  });
  it("Repeat protects separate targets and draws for each execution", () => {
    const game = setup({
      hand: [protect, flurry],
      board: [
        { cardId: big, location: "battlefield:0" },
        { cardId: unit, location: "battlefield:0" },
        { cardId: "sfd-078-221" },
      ],
    });
    const a = game.id("p1", big),
      b = game.id("p1", unit),
      deck = game.playerOne.state.deck.length;
    game.playerOne.power(runes.mind);
    game.playerOne.activate(game.id("p1", "sfd-078-221"), 0);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.energy(4);
    game.playerOne.power(runes.calm, 2);
    game.playerOne.play(game.id("p1", protect), { repeat: [0], targets: [[a], [b]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toHaveLength(deck - 2);
    cast(game, flurry);
    expect(game.card(a).damage).toBe(0);
    expect(game.card(b).damage).toBe(0);
  });
  it("requires assignment to a protected Tank and prevents damage from overflowing to other defenders", () => {
    const game = setup(
      { hand: [protect], board: [{ cardId: big }] },
      {
        board: [
          { cardId: "ogn-054-298", location: "battlefield:0" },
          { cardId: small, location: "battlefield:0" },
        ],
      },
    );
    const attacker = game.id("p1", big),
      tank = game.id("p2", "ogn-054-298"),
      other = game.id("p2", small);
    cast(game, protect, [[tank]]);
    game.playerOne.move([attacker], "battlefield:0");
    closeCombat(game);
    game.playerOne.expectFailure({ type: "assignDamage", order: [other] });
    game.playerOne.expectFailure({ type: "assignDamage", order: [other, tank] });
    game.playerOne.assignDamage([tank, other]);
    expect(game.state.showdown?.assignments.p1).toEqual({ [tank]: 0, [other]: 0 });
    expect(game.card(tank).nextDamagePreventions).toEqual([]);
    game.playerTwo.assignDamage([attacker]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(tank).zone).toBe("board");
    expect(game.card(other).zone).toBe("board");
  });
  it("can suspend combat assignment to choose one of two shields and resume without double consumption", () => {
    const game = setup(
      { hand: [protect, protect], board: [{ cardId: big }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const a = game.id("p1", big),
      b = game.id("p2", small);
    cast(game, protect, [[b]]);
    cast(game, protect, [[b]]);
    game.playerOne.move([a], "battlefield:0");
    closeCombat(game);
    game.playerOne.assignDamage([b]);
    expect(game.state.prompt?.type).toBe("damageReplacement");
    choose(game);
    expect(game.state.prompt).toMatchObject({ type: "damage", player: "p2" });
    expect(game.card(b).nextDamagePreventions).toHaveLength(1);
    game.playerTwo.assignDamage([a]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(b).zone).toBe("board");
    expect(game.card(b).nextDamagePreventions).toHaveLength(1);
  });
});
describe("Switcheroo", () => {
  function basic(hand = [swap]) {
    return setup({
      hand,
      board: [
        { cardId: small, location: "battlefield:0" },
        { cardId: big, location: "battlefield:0" },
      ],
    });
  }
  it("swaps current Might with fixed modifiers and expires at end of turn", () => {
    const game = basic([swap, "sfd-034-221"]),
      a = game.id("p1", small),
      b = game.id("p1", big);
    cast(game, swap, [[a], [b]]);
    expect(game.might(a)).toBe(8);
    expect(game.might(b)).toBe(2);
    cast(game, "sfd-034-221", [[a]]);
    expect(game.might(a)).toBe(10);
    expect(game.might(b)).toBe(2);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.might(a)).toBe(2);
    expect(game.might(b)).toBe(8);
  });
  it("takes both values after a Might-changing reaction resolves", () => {
    const game = basic([swap, "sfd-034-221"]),
      a = game.id("p1", small),
      b = game.id("p1", big);
    start(game, swap, [[a], [b]]);
    cast(game, "sfd-034-221", [[b]]);
    expect(game.might(a)).toBe(10);
    expect(game.might(b)).toBe(2);
  });
  it("rejects a repeated unit, a base unit, or units at different battlefields", () => {
    const game = setup({
      hand: [swap],
      board: [
        { cardId: small, location: "battlefield:0" },
        { cardId: big, location: "battlefield:1" },
        { cardId: unit },
      ],
    });
    fund(game, swap);
    const a = game.id("p1", small);
    for (const b of [a, game.id("p1", big), game.id("p1", unit)])
      game.playerOne.expectFailure({
        type: "play",
        card: game.id("p1", swap),
        targets: [[a], [b]],
      });
  });
  it("does not apply either half if one unit is returned in response", () => {
    const game = basic([swap, "ogn-104-298"]),
      a = game.id("p1", small),
      b = game.id("p1", big);
    start(game, swap, [[a], [b]]);
    cast(game, "ogn-104-298", [[a]]);
    expect(game.card(a).zone).toBe("hand");
    expect(game.might(b)).toBe(8);
  });
  it("uses signed effective Might for its arithmetic", () => {
    const game = setup({
      hand: [swap, "sfd-196-221"],
      board: [
        { cardId: "ogn-096-298", location: "battlefield:0" },
        { cardId: big, location: "battlefield:0" },
      ],
    });
    const a = game.id("p1", "ogn-096-298"),
      b = game.id("p1", big);
    cast(game, "sfd-196-221", [[b], [a]]);
    expect(effectiveMight(game.state, game.card(a))).toBe(-1);
    cast(game, swap, [[a], [b]]);
    expect(effectiveMight(game.state, game.card(a))).toBe(10);
    expect(effectiveMight(game.state, game.card(b))).toBe(-1);
  });
  it("can make existing damage lethal without dealing new damage", () => {
    const game = setup({
      hand: [swap],
      board: [
        { cardId: small, location: "battlefield:0" },
        { cardId: big, location: "battlefield:0", damage: 3 },
      ],
    });
    const a = game.id("p1", small),
      b = game.id("p1", big);
    cast(game, swap, [[a], [b]]);
    expect(game.card(b).zone).toBe("trash");
    expect(game.might(a)).toBe(8);
    expect(game.state.events.some((e) => e.type === "damage")).toBe(false);
  });
  it("includes attached Equipment in the snapshot, then tracks later detachment normally", () => {
    const game = setup({
      hand: [swap, "sfd-011-221"],
      board: [
        { cardId: small, location: "battlefield:0" },
        { cardId: big, location: "battlefield:0" },
        { cardId: blade },
      ],
    });
    const a = game.id("p1", small),
      b = game.id("p1", big),
      gear = game.id("p1", blade);
    game.playerOne.energy(1);
    game.playerOne.power(runes.body);
    game.playerOne.activate(gear, 0, { targets: [[a]] });
    game.settle({ triggerOrder: "listed" });
    cast(game, swap, [[a], [b]]);
    expect(game.might(a)).toBe(8);
    expect(game.might(b)).toBe(4);
    cast(game, "sfd-011-221", [[a], [gear]]);
    expect(game.state.prompt?.type).toBe("choice");
    game.playerOne.chooseOption(1);
    game.settle({ triggerOrder: "listed" });
    expect(game.might(a)).toBe(6);
    expect(game.might(b)).toBe(4);
  });
  it("Hidden restricts both chosen units to the hiding battlefield", () => {
    const game = setup({
      hand: [swap],
      board: [
        { cardId: small, location: "battlefield:0" },
        { cardId: big, location: "battlefield:0" },
        { cardId: unit, location: "battlefield:1" },
      ],
    });
    const spell = game.id("p1", swap),
      a = game.id("p1", small),
      b = game.id("p1", big);
    game.playerOne.power(runes.calm);
    game.playerOne.hide(spell, "battlefield:0");
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerOne.expectFailure({
      type: "play",
      card: spell,
      targets: [[a], [game.id("p1", unit)]],
    });
    game.playerOne.play(spell, { targets: [[a], [b]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.might(a)).toBe(8);
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("Repeat swaps two independent pairs", () => {
    const game = setup({
      hand: [swap],
      board: [
        { cardId: small, location: "battlefield:0" },
        { cardId: big, location: "battlefield:0" },
        { cardId: small, location: "battlefield:1" },
        { cardId: unit, location: "battlefield:1" },
        { cardId: "sfd-078-221" },
      ],
    });
    const [a, c] = game.ids("p1", small),
      b = game.id("p1", big),
      d = game.id("p1", unit);
    game.playerOne.power(runes.mind);
    game.playerOne.activate(game.id("p1", "sfd-078-221"), 0);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.energy(4);
    game.playerOne.power(runes.chaos, 4);
    game.playerOne.play(game.id("p1", swap), { repeat: [0], targets: [[a], [b], [c], [d]] });
    game.settle({ triggerOrder: "listed" });
    expect([a, b, c, d].map((id) => game.might(id))).toEqual([8, 2, 4, 2]);
  });

  it("swaps opposing combatants including Shield, without freezing the later Shield loss", () => {
    const game = setup(
      { hand: [swap], board: [{ cardId: big }] },
      { board: [{ cardId: "ogn-054-298", location: "battlefield:0" }] },
    );
    const a = game.id("p1", big),
      b = game.id("p2", "ogn-054-298");
    game.playerOne.move([a], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    const before = game.might(b);
    cast(game, swap, [[a], [b]]);
    expect(game.might(a)).toBe(before);
    expect(game.might(b)).toBe(8);
    closeCombat(game);
    game.playerOne.assignDamage([b]);
    game.playerTwo.assignDamage([a]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(a).zone).toBe("trash");
    expect(game.might(b)).toBe(7);
  });
});
