import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions, projectGame } from "./index.ts";
import type { PlayerId } from "./index.ts";
const fields = ["ogn-280-298", "ogn-297-298"];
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

const hourglass = "ogn-077-298",
  vengeance = "ogn-229-298",
  highlander = "ogs-020-024";
function choose(game: RiftboundTestEngine, unit: string, source: string) {
  const prompt = game.state.prompt;
  if (prompt?.type !== "deathReplacement") throw new Error("Expected replacement choice");
  const option = prompt.options.find((o) => o.unit === unit && o.source === source);
  if (!option) throw new Error("Missing replacement option");
  game.asPlayer(prompt.player).chooseDeathReplacement(unit, option.id);
}
function basic(copies = 1) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [vengeance, vengeance, "ogn-005-298", "ogn-123-298"],
        trash: ["ogn-037-298"],
        board: runeBoard(12),
      },
      p2: {
        board: [
          ...runeBoard(12),
          ...Array.from({ length: copies }, () => ({ cardId: hourglass })),
          { cardId: "ogn-219-298", location: "battlefield:0", damage: 1 },
          { cardId: "ogn-049-298", location: "battlefield:1" },
        ],
      },
    },
    fields,
  );
}
describe("Zhonya's Hourglass death replacements", () => {
  it("kills the gear instead and heals, exhausts and recalls without changing unit incarnation or buffs", () => {
    const game = basic(),
      unit = game.id("p2", "ogn-219-298", "board"),
      source = game.id("p2", hourglass),
      version = game.card(unit).version;
    play(game, vengeance, [[unit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(unit)).toMatchObject({
      zone: "board",
      location: "p2:base",
      ready: false,
      damage: 0,
      version,
    });
    expect(game.card(source).zone).toBe("trash");
    expect(game.playerTwo.state.unitsDiedThisTurn ?? 0).toBe(0);
    expect(game.state.events.filter((e) => e.type === "killed")).toEqual([
      expect.objectContaining({ card: source, actor: "p2", source, spell: false }),
    ]);
    expect(game.state.events.filter((e) => e.type === "moved")).toEqual([]);
  });
  it("a saved unit produces neither Disintegrate's draw nor Phoenix's spell-kill trigger", () => {
    const game = basic(),
      unit = game.id("p2", "ogn-219-298", "board");
    play(game, "ogn-005-298", [[unit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.playerOne.state.deck).toHaveLength(20);
    expect(game.card(unit)).toMatchObject({ zone: "board", damage: 0 });
    expect(game.card(game.id("p1", "ogn-037-298", "trash")).zone).toBe("trash");
  });
  it.each(["ogn-123-298", "ogn-256-298"])(
    "chooses the saved unit before simultaneous deaths from %s",
    (spell) => {
      const game = new RiftboundTestEngine(
        {
          p1: { hand: [spell], board: runeBoard(12) },
          p2: {
            board: [
              { cardId: hourglass },
              { cardId: "ogn-044-298", location: "battlefield:0" },
              { cardId: "ogn-044-298", location: "battlefield:0" },
            ],
          },
        },
        fields,
      );
      const [first, second] = game.ids("p2", "ogn-044-298"),
        gear = game.id("p2", hourglass);
      play(game, spell, spell === "ogn-256-298" ? [[first, second]] : []);
      game.settle({ triggerOrder: "listed" });
      expect(game.state.prompt).toMatchObject({ type: "deathReplacement", player: "p2" });
      expect(game.card(first).zone).toBe("board");
      expect(game.card(second).zone).toBe("board");
      expect(game.state.events.some((e) => e.type === "killed")).toBe(false);
      choose(game, second, gear);
      game.settle({ triggerOrder: "listed" });
      expect(game.card(second)).toMatchObject({
        zone: "board",
        location: "p2:base",
        damage: 0,
      });
      expect(game.card(first).zone).toBe("trash");
      const recalled = game.state.events.findIndex(
          (e) => e.type === "recalled" && e.card === second,
        ),
        died = game.state.events.findIndex((e) => e.type === "killed" && e.card === first);
      expect(recalled).toBeLessThan(died);
      expect(game.playerTwo.state.unitsDiedThisTurn).toBe(1);
      expect(game.state.suspendedAction).toBeUndefined();
    },
  );
  it("chooses which of two Hourglasses dies, keeping the other for the next kill", () => {
    const game = basic(2),
      unit = game.id("p2", "ogn-219-298", "board"),
      [first, second] = game.ids("p2", hourglass);
    play(game, vengeance, [[unit]]);
    game.settle({ triggerOrder: "listed" });
    choose(game, unit, second);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(first).zone).toBe("board");
    expect(game.card(second).zone).toBe("trash");
    play(game, vengeance, [[unit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(first).zone).toBe("trash");
    expect(game.card(unit).zone).toBe("board");
  });
  it("saves two simultaneous victims using two sequential replacement choices", () => {
    const game = basic(2),
      first = game.id("p2", "ogn-219-298", "board"),
      second = game.id("p2", "ogn-049-298"),
      [gear1, gear2] = game.ids("p2", hourglass);
    play(game, "ogn-123-298");
    game.settle({ triggerOrder: "listed" });
    choose(game, second, gear2);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(first)).toMatchObject({
      zone: "board",
      location: "p2:base",
      damage: 0,
    });
    expect(game.card(second)).toMatchObject({
      zone: "board",
      location: "p2:base",
      damage: 0,
    });
    expect(game.card(gear1).zone).toBe("trash");
    expect(game.card(gear2).zone).toBe("trash");
    expect(game.state.events.filter((e) => e.type === "deathReplaced")).toHaveLength(2);
  });
  it.each(["hourglass", "highlander"])(
    "lets the affected controller choose %s before the competing replacement",
    (kind) => {
      const game = new RiftboundTestEngine(
        {
          p1: { hand: [vengeance, vengeance], board: runeBoard(12) },
          p2: {
            hand: [highlander],
            board: [
              ...runeBoard(12),
              { cardId: hourglass },
              { cardId: "ogn-219-298", location: "battlefield:0" },
            ],
          },
        },
        fields,
      );
      const unit = game.id("p2", "ogn-219-298", "board"),
        gear = game.id("p2", hourglass),
        spell = game.id("p2", highlander, "hand");
      play(game, vengeance, [[unit]]);
      game.pass();
      play(game, highlander, [[unit]], "p2");
      game.settle({ triggerOrder: "listed" });
      choose(game, unit, kind === "hourglass" ? gear : spell);
      game.settle({ triggerOrder: "listed" });
      expect(game.card(gear).zone).toBe(kind === "hourglass" ? "trash" : "board");
      expect(game.card(unit).deathReplacements ?? []).toHaveLength(kind === "hourglass" ? 1 : 0);
      play(game, vengeance, [[unit]]);
      game.settle({ triggerOrder: "listed" });
      expect(game.card(unit).zone).toBe("board");
      expect(game.card(gear).zone).toBe("trash");
      expect(game.card(unit).deathReplacements).toEqual([]);
    },
  );
  it("resumes a partially paid kill cost exactly once, with no reaction window", () => {
    const patron = "ogn-208-298",
      game = new RiftboundTestEngine(
        {
          p1: {
            hand: [patron],
            board: [
              ...runeBoard(12),
              { cardId: hourglass },
              { cardId: hourglass },
              { cardId: "ogn-219-298", damage: 1 },
            ],
          },
          p2: { hand: ["ogn-064-298"], board: runeBoard(12) },
        },
        fields,
      );
    const unit = game.id("p1", "ogn-219-298", "board"),
      card = game.id("p1", patron, "hand"),
      [first, second] = game.ids("p1", hourglass);
    fund(game, patron);
    game.playerOne.play(card, { costs: [[unit]] });
    expect(game.state.prompt).toMatchObject({ type: "deathReplacement", player: "p1" });
    const before = game.state;
    game.playerTwo.expectFailure({ type: "pass" });
    game.playerOne.expectFailure({ type: "pass" });
    game.playerOne.expectFailure({ type: "chooseDeathReplacement", unit, replacement: "invalid" });
    game.playerOne.expectFailure({
      type: "rune",
      card: game.id("p1", runeIds.calm, "board"),
      mode: "energy",
    });
    expect(game.state).toEqual(before);
    choose(game, unit, second);
    expect(game.card(card).zone).toBe("board");
    expect(game.card(unit)).toMatchObject({ zone: "board", damage: 0, ready: false });
    expect(game.card(first).zone).toBe("board");
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.state.events.filter((e) => e.type === "played" && e.card === card)).toHaveLength(1);
    expect(game.playerOne.state.finalized).toBe(1);
  });
  it("resumes inside a prior card-selection prompt and then asks the other player's selection", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-209-298"],
          board: [
            ...runeBoard(12),
            { cardId: hourglass },
            { cardId: hourglass },
            { cardId: "ogn-219-298" },
          ],
        },
        p2: { board: [{ cardId: "ogn-049-298" }] },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      enemy = game.id("p2", "ogn-049-298"),
      gear = game.ids("p1", hourglass)[1];
    play(game, "ogn-209-298");
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseCards([unit]);
    choose(game, unit, gear);
    expect(game.state.prompt).toMatchObject({ type: "selectCards", player: "p2" });
    game.playerTwo.chooseCards([enemy]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).zone).toBe("board");
    expect(game.card(enemy).zone).toBe("trash");
  });
  it("recalls from Vilemaw's Lair without triggering movement or losing buffs", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [vengeance], board: runeBoard(12) },
        p2: {
          board: [
            { cardId: hourglass },
            { cardId: "ogn-219-298", location: "battlefield:0", buff: 1, damage: 2, ready: false },
          ],
        },
      },
      ["ogn-295-298", fields[1]],
    );
    const unit = game.id("p2", "ogn-219-298", "board");
    play(game, vengeance, [[unit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit)).toMatchObject({
      zone: "board",
      location: "p2:base",
      buff: 1,
      damage: 0,
      ready: false,
      movesThisTurn: 0,
    });
    expect(game.state.events.some((e) => e.type === "moved")).toBe(false);
  });
  it("replaces combat deaths before healing and control determination", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-088-298" }] },
        p2: {
          board: [
            { cardId: hourglass },
            { cardId: "ogn-044-298", location: "battlefield:0" },
            { cardId: "ogn-044-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const attacker = game.id("p1", "ogn-088-298"),
      [first, second] = game.ids("p2", "ogn-044-298"),
      gear = game.id("p2", hourglass);
    game.playerOne.move([attacker], "battlefield:0");
    game.pass();
    game.pass();
    game.playerOne.assignDamage([first, second]);
    game.playerTwo.assignDamage([attacker]);
    expect(game.state.prompt).toMatchObject({ type: "deathReplacement", player: "p2" });
    expect(game.card(attacker).damage).toBe(4);
    choose(game, second, gear);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(first).zone).toBe("trash");
    expect(game.card(second)).toMatchObject({
      zone: "board",
      location: "p2:base",
      damage: 0,
    });
    expect(game.card(attacker).damage).toBe(0);
    expect(game.playerOne.state.points).toBe(1);
    expect(game.state.showdown).toBeUndefined();
  });
  it("offers each player's simultaneous replacements in turn order and preserves earlier choices", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-123-298"],
          board: [
            ...runeBoard(12),
            { cardId: hourglass },
            { cardId: "ogn-044-298", location: "battlefield:0" },
            { cardId: "ogn-044-298", location: "battlefield:0" },
          ],
        },
        p2: {
          board: [
            { cardId: hourglass },
            { cardId: "ogn-044-298", location: "battlefield:1" },
            { cardId: "ogn-044-298", location: "battlefield:1" },
          ],
        },
      },
      fields,
    );
    const [own, otherOwn] = game.ids("p1", "ogn-044-298"),
      [enemy, otherEnemy] = game.ids("p2", "ogn-044-298");
    play(game, "ogn-123-298");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.player).toBe("p1");
    choose(game, own, game.id("p1", hourglass));
    expect(game.state.prompt?.player).toBe("p2");
    expect(game.card(otherOwn).zone).toBe("board");
    expect(game.card(own).location).toBe("p1:base");
    choose(game, enemy, game.id("p2", hourglass));
    game.settle({ triggerOrder: "listed" });
    expect([otherOwn, otherEnemy].map((id) => game.card(id).zone)).toEqual(["trash", "trash"]);
    expect(game.state.events.filter((e) => e.type === "deathReplaced")).toHaveLength(2);
  });
  it("keeps the checkpoint private and replays every legal replacement after JSON serialization", () => {
    const game = basic(2);
    play(game, "ogn-123-298");
    game.settle({ triggerOrder: "listed" });
    const state = game.state,
      restored = JSON.parse(JSON.stringify(state)),
      actions = [...suggestedActions(state, "p2")];
    expect(actions).toHaveLength(4);
    for (const viewer of ["p1", "p2", undefined] as const) {
      const projected = projectGame(state, viewer);
      expect(projected).not.toHaveProperty("suspendedAction");
      expect(JSON.stringify(projected)).not.toContain('"checkpoint"');
    }
    for (const action of actions) {
      const result = applyAction(state, "p2", action),
        replay = applyAction(restored, "p2", action);
      expect(result.ok).toBe(true);
      expect(JSON.parse(JSON.stringify(result))).toEqual(JSON.parse(JSON.stringify(replay)));
    }
    const snapshot = JSON.stringify(state);
    [...suggestedActions(state, "p2")];
    expect(JSON.stringify(state)).toBe(snapshot);
  });
  it("allows concession during a replacement without resuming the pending kill", () => {
    const game = basic(2),
      unit = game.id("p2", "ogn-219-298", "board");
    play(game, vengeance, [[unit]]);
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.concede();
    expect(game.state.winner).toBe("p1");
    expect(game.card(unit).zone).toBe("board");
    expect(game.state.suspendedAction).toBeUndefined();
  });
  it.each([false, true])(
    "a Hidden Hourglass protects only after it is played (reveal=%s)",
    (reveal) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: [hourglass, vengeance],
            board: [
              ...runeBoard(12),
              { cardId: "ogn-049-298", location: "battlefield:0" },
              { cardId: "ogn-219-298", location: "battlefield:1" },
            ],
          },
        },
        fields,
      );
      const gear = game.id("p1", hourglass, "hand"),
        unit = game.id("p1", "ogn-219-298", "board");
      game.playerOne.power(runeIds.mind, 1);
      game.playerOne.hide(gear, "battlefield:0");
      game.playerOne.endTurn();
      game.settle({ triggerOrder: "listed" });
      game.playerTwo.endTurn();
      game.settle({ triggerOrder: "listed" });
      play(game, vengeance, [[unit]]);
      if (reveal) {
        game.playerOne.play(gear);
        expect(game.card(gear)).toMatchObject({
          zone: "board",
          location: "p1:base",
          ready: true,
          fromHidden: "battlefield:0",
        });
        expect(game.playerOne.state.energy).toBe(0);
      }
      game.settle({ triggerOrder: "listed" });
      expect(game.card(unit).zone).toBe(reveal ? "board" : "trash");
      expect(game.card(gear).zone).toBe(reveal ? "trash" : "hidden");
    },
  );
  it("uses current controllers and sends the sacrificed borrowed gear to its owner's trash", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [vengeance], board: runeBoard(12) },
        p2: {
          board: [
            { cardId: hourglass, owner: "p1" },
            { cardId: "ogn-219-298", owner: "p1", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const unit = game.id("p2", "ogn-219-298", "board"),
      gear = game.id("p2", hourglass);
    play(game, vengeance, [[unit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit)).toMatchObject({
      zone: "board",
      owner: "p1",
      controller: "p2",
      location: "p2:base",
    });
    expect(game.card(gear)).toMatchObject({ zone: "trash", owner: "p1", controller: "p1" });
    expect(game.playerOne.state.trash).toContain(gear);
  });
  it("does not protect gear or opposing units", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [vengeance, "ogn-224-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298" }],
        },
        p2: { board: [{ cardId: hourglass }, { cardId: "ogn-186-298" }] },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      gear = game.id("p2", hourglass),
      trove = game.id("p2", "ogn-186-298");
    play(game, vengeance, [[unit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).zone).toBe("trash");
    expect(game.card(gear).zone).toBe("board");
    play(game, "ogn-224-298", [[trove]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(trove).zone).toBe("trash");
    expect(game.card(gear).zone).toBe("board");
  });
  it("keeps separately created Highlander protections distinct", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [highlander, highlander, vengeance, vengeance],
          board: [...runeBoard(12), { cardId: "ogn-219-298" }],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      [first, second] = game.ids("p1", highlander);
    play(game, highlander, [[unit]]);
    game.settle({ triggerOrder: "listed" });
    play(game, highlander, [[unit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).deathReplacements).toHaveLength(2);
    play(game, vengeance, [[unit]]);
    game.settle({ triggerOrder: "listed" });
    choose(game, unit, second);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).deathReplacements).toEqual([
      expect.objectContaining({ source: expect.objectContaining({ id: first }) }),
    ]);
    play(game, vengeance, [[unit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).zone).toBe("board");
    expect(game.card(unit).deathReplacements).toEqual([]);
  });
  it("does not trigger Deathknell for the saved unit while unmodified simultaneous deaths still trigger", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-256-298"], board: runeBoard(12) },
        p2: {
          board: [
            { cardId: hourglass },
            { cardId: "ogn-096-298", location: "battlefield:0" },
            { cardId: "ogn-096-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const [first, second] = game.ids("p2", "ogn-096-298");
    play(game, "ogn-256-298", [[first, second]]);
    game.settle({ triggerOrder: "listed" });
    choose(game, first, game.id("p2", hourglass));
    game.settle({ triggerOrder: "listed" });
    expect(game.card(first).zone).toBe("board");
    expect(game.card(second).zone).toBe("trash");
    expect(game.playerTwo.state.deck).toHaveLength(19);
    expect(game.playerTwo.state.unitsDiedThisTurn).toBe(1);
  });
});
