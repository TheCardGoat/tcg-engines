import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { Domain } from "@tcg/riftbound-types";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  projectGame,
  activatedAbilities,
} from "../../../../engine/src/index.ts";
import type { PlayerId } from "../../../../engine/src/index.ts";
const fields = ["ogn-280-298", "ogn-297-298"];
const runeIds: Record<Domain, string> = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runeIds).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runeIds[cost.domains[0]], cost.power);
}
function play(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
}

const armory = "ogn-023-298",
  vengeance = "ogn-229-298",
  vanguard = "ogn-219-298";
function basic(extra: string[] = []) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [
          vanguard,
          vanguard,
          vengeance,
          vengeance,
          "ogn-005-298",
          "ogn-224-298",
          "ogn-104-298",
          "ogn-208-298",
          ...extra,
        ],
        board: [
          ...resources(),
          { cardId: armory },
          { cardId: "ogn-040-298" },
          { cardId: vanguard, location: "battlefield:0", damage: 1 },
        ],
      },
      p2: {
        hand: [vengeance, "ogn-203-298"],
        board: [...resources(), { cardId: "ogn-049-298", location: "battlefield:1" }],
      },
    },
    fields,
  );
}
function protect(
  game: RiftboundTestEngine,
  unit = game.id("p1", vanguard, "board"),
  source = game.id("p1", armory, "board"),
) {
  game.playerOne.activate(source, 0, {
    targets: [[unit]],
    costs: [[game.id("p1", vanguard, "hand")]],
  });
  game.settle({ triggerOrder: "listed" });
  return unit;
}
function threaten(
  game: RiftboundTestEngine,
  unit = game.id("p1", vanguard, "board"),
  spell = vengeance,
) {
  play(game, spell, [[unit]]);
  game.settle({ triggerOrder: "listed" });
  expect(game.state.prompt).toMatchObject({
    type: "replacementPayment",
    player: "p1",
    unit,
    cost: { energy: 0, power: 1, domains: ["fury"] },
  });
}
describe("Unlicensed Armory optional delayed protection", () => {
  it.each([true, false])("pays or declines only when the unit would die (pay=%s)", (pay) => {
    const game = basic(),
      unit = protect(game),
      source = game.id("p1", armory),
      version = game.card(unit).version;
    expect(game.card(source).ready).toBe(false);
    expect(game.playerOne.state.discardedThisTurn).toBe(1);
    expect(game.card(unit).damage).toBe(1);
    expect(game.card(unit).deathReplacements).toHaveLength(1);
    threaten(game, unit);
    if (pay) game.playerOne.power(runeIds.fury, 1);
    game.playerOne.payDeathReplacement(pay);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).zone).toBe(pay ? "board" : "trash");
    if (pay)
      expect(game.card(unit)).toMatchObject({
        location: "p1:base",
        ready: false,
        damage: 0,
        version,
      });
    expect(game.card(unit).deathReplacements).toEqual([]);
    expect(game.playerOne.state.unitsDiedThisTurn ?? 0).toBe(pay ? 0 : 1);
    expect(game.playerOne.state.power.fury ?? 0).toBe(0);
  });
  it("requires a discard, exhaust, and friendly unit at activation and rejects illegal choices atomically", () => {
    const game = basic(),
      source = game.id("p1", armory),
      unit = game.id("p1", vanguard, "board"),
      discard = game.id("p1", vanguard, "hand"),
      enemy = game.id("p2", "ogn-049-298");
    const before = game.state;
    for (const action of [
      { type: "activate" as const, card: source, ability: 0, targets: [[unit]] },
      {
        type: "activate" as const,
        card: source,
        ability: 0,
        targets: [[enemy]],
        costs: [[discard]],
      },
      {
        type: "activate" as const,
        card: source,
        ability: 0,
        targets: [[source]],
        costs: [[discard]],
      },
    ])
      game.playerOne.expectFailure(action);
    expect(game.state).toEqual(before);
    protect(game);
    game.playerOne.expectFailure({
      type: "activate",
      card: source,
      ability: 0,
      targets: [[unit]],
      costs: [[game.id("p1", vanguard, "hand")]],
    });
  });
  it("requires Fury or universal Power and permits rune activation during the payment", () => {
    const game = basic(),
      unit = protect(game);
    threaten(game, unit);
    game.playerOne.power(runeIds.mind, 1);
    const before = game.state;
    game.playerOne.expectFailure({ type: "payDeathReplacement", pay: true, power: ["mind"] });
    game.playerTwo.expectFailure({ type: "payDeathReplacement", pay: false });
    game.playerOne.expectFailure({ type: "pass" });
    game.playerOne.expectFailure({ type: "payDeathReplacement", pay: false, power: ["mind"] });
    expect(game.state).toEqual(before);
    game.playerOne.power(runeIds.fury, 1);
    game.playerOne.payDeathReplacement(true, { power: ["fury"] });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.power.mind).toBe(1);
    expect(game.playerOne.state.power.fury).toBe(0);
    expect(game.card(unit).zone).toBe("board");
  });
  it.each([vengeance, "ogn-005-298"])(
    "allows Add while %s is interrupted without recursively killing the lethal unit",
    (spell) => {
      const game = basic(),
        unit = protect(game),
        seal = game.id("p1", "ogn-040-298");
      threaten(game, unit, spell);
      expect([...suggestedActions(game.state, "p1")]).toContainEqual(
        expect.objectContaining({ type: "activate", card: seal, ability: 0 }),
      );
      game.playerOne.activate(seal, 0);
      expect(game.state.prompt).toMatchObject({ type: "replacementPayment", unit });
      expect(game.card(unit).zone).toBe("board");
      expect(game.card(seal).ready).toBe(false);
      game.playerOne.payDeathReplacement(true);
      game.settle({ triggerOrder: "listed" });
      expect(game.card(unit)).toMatchObject({
        zone: "board",
        damage: 0,
        location: "p1:base",
      });
      expect(game.playerOne.state.deck).toHaveLength(20);
      expect(game.state.events.filter((e) => e.type === "deathReplaced")).toHaveLength(1);
    },
  );
  it("does not permit normal abilities or reactions to interrupt replacement payment", () => {
    const game = basic(),
      unit = protect(game);
    threaten(game, unit);
    const before = game.state;
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", "ogn-104-298", "hand"),
      targets: [[unit]],
    });
    game.playerOne.expectFailure({
      type: "activate",
      card: game.id("p1", armory),
      ability: 0,
      targets: [[unit]],
      costs: [[game.id("p1", vanguard, "hand")]],
    });
    expect(game.state).toEqual(before);
  });
  it("survives destruction of the original Armory and cannot be used a second time", () => {
    const game = basic(),
      unit = protect(game),
      gear = game.id("p1", armory);
    play(game, "ogn-224-298", [[gear]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(gear).zone).toBe("trash");
    threaten(game, unit);
    game.playerOne.power(runeIds.fury, 1);
    game.playerOne.payDeathReplacement(true);
    game.settle({ triggerOrder: "listed" });
    play(game, vengeance, [[unit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(unit).zone).toBe("trash");
  });
  it("a returned target mistargets the grant without refunding its discard", () => {
    const game = basic(),
      unit = game.id("p1", vanguard, "board");
    game.playerOne.activate(game.id("p1", armory), 0, {
      targets: [[unit]],
      costs: [[game.id("p1", vanguard, "hand")]],
    });
    play(game, "ogn-104-298", [[unit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).zone).toBe("hand");
    expect(game.card(unit).deathReplacements).toEqual([]);
    expect(game.playerOne.state.discardedThisTurn).toBe(1);
  });
  it("expires at the end of the turn", () => {
    const game = basic(),
      unit = protect(game);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).deathReplacements).toEqual([]);
    play(game, vengeance, [[unit]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(unit).zone).toBe("trash");
  });
  it.each([true, false])(
    "a replaced or declined kill still pays Cruel Patron's cost (pay=%s)",
    (pay) => {
      const game = basic(),
        unit = protect(game),
        patron = game.id("p1", "ogn-208-298", "hand");
      fund(game, "ogn-208-298");
      game.playerOne.play(patron, { costs: [[unit]] });
      expect(game.state.prompt?.type).toBe("replacementPayment");
      if (pay) game.playerOne.activate(game.id("p1", "ogn-040-298"), 0);
      game.playerOne.payDeathReplacement(pay);
      game.settle({ triggerOrder: "listed" });
      expect(game.card(patron).zone).toBe("board");
      expect(game.card(unit).zone).toBe(pay ? "board" : "trash");
      expect(game.playerOne.state.energy).toBe(0);
      expect(game.playerOne.state.finalized).toBe(1);
      expect(
        game.state.events.filter((e) => e.type === "played" && e.card === patron),
      ).toHaveLength(1);
    },
  );
  it("declining Armory consumes that opportunity while a competing Hourglass can still save the unit", () => {
    const game = basic(["ogn-077-298"]),
      unit = protect(game);
    play(game, "ogn-077-298");
    game.settle({ triggerOrder: "listed" });
    play(game, vengeance, [[unit]]);
    game.settle({ triggerOrder: "listed" });
    const prompt = game.state.prompt;
    if (prompt?.type !== "deathReplacement") throw new Error("Expected replacement order");
    const option = prompt.options.find((o) => o.kind === "recall")!;
    game.playerOne.chooseDeathReplacement(unit, option.id);
    expect(game.state.prompt?.type).toBe("replacementPayment");
    game.playerOne.payDeathReplacement(false);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit)).toMatchObject({ zone: "board", deathReplacements: [] });
    expect(game.id("p1", "ogn-077-298", "trash")).toBeTruthy();
    play(game, vengeance, [[unit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(unit).zone).toBe("trash");
  });
  it("records resource inputs and rejected payments without duplicating discard, random state, or event history", () => {
    const game = basic(),
      unit = protect(game);
    threaten(game, unit);
    game.playerOne.power(runeIds.fury, 1);
    const state = game.state,
      restored = JSON.parse(JSON.stringify(state)),
      action = { type: "payDeathReplacement" as const, pay: true };
    expect([...suggestedActions(state, "p1")]).toContainEqual(action);
    expect(JSON.stringify(projectGame(state, "p2"))).not.toContain('"checkpoint"');
    const actual = applyAction(state, "p1", action),
      replay = applyAction(restored, "p1", action);
    expect(actual.ok).toBe(true);
    expect(JSON.parse(JSON.stringify(actual))).toEqual(JSON.parse(JSON.stringify(replay)));
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.discardedThisTurn).toBe(1);
    expect(game.state.events.filter((e) => e.type === "deathReplaced")).toHaveLength(1);
    expect(game.state.events.map((e) => e.sequence)).toEqual(
      game.state.events.map((_, i) => i + 1),
    );
    expect(game.state.suspendedAction).toBeUndefined();
  });
  it("can decline one of two delayed protections and pay for the other", () => {
    const game = basic([armory]),
      unit = protect(game),
      first = game.id("p1", armory, "board");
    const second = game.id("p1", armory, "hand");
    play(game, armory);
    game.settle({ triggerOrder: "listed" });
    protect(game, unit, second);
    play(game, vengeance, [[unit]]);
    game.settle({ triggerOrder: "listed" });
    const prompt = game.state.prompt;
    if (prompt?.type !== "deathReplacement") throw new Error("Expected order choice");
    game.playerOne.chooseDeathReplacement(unit, prompt.options.find((o) => o.source === first)!.id);
    game.playerOne.payDeathReplacement(false);
    expect(game.state.prompt).toMatchObject({ type: "replacementPayment", source: second });
    game.playerOne.power(runeIds.fury, 1);
    game.playerOne.payDeathReplacement(true);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit)).toMatchObject({
      zone: "board",
      deathReplacements: [],
      damage: 0,
    });
    expect(game.state.events.filter((e) => e.type === "deathReplaced")).toHaveLength(1);
    expect(game.playerOne.state.discardedThisTurn).toBe(2);
  });
  it("a Heimerdinger copy keeps the printed Fury payment and its own source identity", () => {
    const heimer = "ogn-111-298",
      game = new RiftboundTestEngine(
        {
          p1: {
            hand: [vanguard, vengeance],
            board: [
              ...resources(),
              { cardId: heimer },
              { cardId: armory, ready: false },
              { cardId: vanguard, location: "battlefield:0" },
            ],
          },
        },
        fields,
      );
    const source = game.id("p1", heimer),
      unit = game.id("p1", vanguard, "board");
    const ability = activatedAbilities(game.state, game.card(source)).find((a) =>
      a.ability.effects.some((e) => e.type === "recallOnDeath"),
    )!;
    game.playerOne.activate(source, ability.id, {
      targets: [[unit]],
      costs: [[game.id("p1", vanguard, "hand")]],
    });
    game.settle({ triggerOrder: "listed" });
    threaten(game, unit);
    expect(game.state.prompt).toMatchObject({ source, cost: { domains: ["fury"] } });
    game.playerOne.power(runeIds.mind, 1);
    game.playerOne.expectFailure({ type: "payDeathReplacement", pay: true });
    game.playerOne.power(runeIds.fury, 1);
    game.playerOne.payDeathReplacement(true);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).zone).toBe("board");
    expect(game.card(source).ready).toBe(false);
  });
  it("cannot spend spell-only Power on the replacement cost", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: "ogn-247-298",
          hand: [vanguard, vengeance],
          board: [...resources(), { cardId: armory }, { cardId: vanguard }],
        },
      },
      fields,
    );
    const unit = protect(game);
    threaten(game, unit);
    const source = game.id("p1", "ogn-247-298", "legend");
    game.playerOne.activate(source, 0);
    expect(game.playerOne.state.spellPower?.universal).toBe(1);
    const before = game.state;
    game.playerOne.expectFailure({ type: "payDeathReplacement", pay: true, power: ["universal"] });
    expect(game.state).toEqual(before);
    game.playerOne.payDeathReplacement(false);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).zone).toBe("trash");
    expect(game.playerOne.state.spellPower?.universal).toBe(1);
  });
  it("allows resource payment during lethal combat cleanup before healing or establishing control", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [vanguard],
          board: [
            ...resources(),
            { cardId: armory },
            { cardId: "ogn-040-298" },
            { cardId: vanguard },
          ],
        },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const unit = protect(game),
      enemy = game.id("p2", "ogn-088-298");
    game.playerOne.move([unit], "battlefield:0");
    game.pass();
    game.pass();
    game.playerOne.assignDamage([enemy]);
    game.playerTwo.assignDamage([unit]);
    expect(game.state.prompt).toMatchObject({ type: "replacementPayment", unit });
    expect(game.card(unit).damage).toBe(8);
    game.playerOne.activate(game.id("p1", "ogn-040-298"), 0);
    expect(game.card(unit).zone).toBe("board");
    expect(game.card(enemy).damage).toBe(4);
    game.playerOne.payDeathReplacement(true);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit)).toMatchObject({
      zone: "board",
      location: "p1:base",
      damage: 0,
      ready: false,
    });
    expect(game.card(enemy).damage).toBe(0);
    expect(game.state.showdown).toBeUndefined();
  });
});
