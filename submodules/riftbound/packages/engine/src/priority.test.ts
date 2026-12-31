import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  applyAction,
  applyPriorityActions,
  planRunePayment,
  priorityPreferences,
  priorityWindow,
  projectGame,
  RiftboundTestEngine,
  runeBoard,
} from "./index.ts";
import type { Action, GameState, PlayerId, RecordedAction } from "./index.ts";

const consult = getGameplayCard("ogn-083-298");
const guard = getGameplayCard("ogn-219-298");
const fast = getGameplayCard("sfd-045-221");
const mage = getGameplayCard("ogs-014-024");
const fields = ["ogn-280-298", "ogn-280-298"];
function apply(state: GameState, player: PlayerId, ...actions: Action[]) {
  const result = applyPriorityActions(state, player, actions);
  if (!result.ok) throw new Error(result.error);
  return result;
}
function replay(state: GameState, records: RecordedAction[]) {
  for (const record of records) {
    const result = applyAction(state, record.player, record.action);
    if (!result.ok) throw new Error(result.error);
    state = result.state;
  }
  return state;
}
function spell(response = false) {
  const game = new RiftboundTestEngine(
    {
      p1: { hand: [consult], board: runeBoard(4, ["mind"]) },
      p2: { hand: response ? [fast] : [], board: response ? runeBoard(4, ["calm"]) : [] },
    },
    fields,
  );
  game.playerOne.energy(4);
  return {
    game,
    play: { type: "play", card: game.playerOne.id(consult, "hand") } satisfies Action,
  };
}

describe("interactive Riftbound priority", () => {
  it("Auto resolves empty chain windows and records each pass without ending the turn", () => {
    const { game, play } = spell();
    const before = game.state;
    const result = apply(before, "p1", play);
    expect(result.records.map((entry) => entry.action.type)).toEqual(["play", "pass", "pass"]);
    expect(result.state).toMatchObject({
      chain: [],
      turn: before.turn,
      phase: "main",
      priority: "p1",
    });
    expect(result.state.cards[play.card].zone).toBe("trash");
    expect(replay(before, result.records)).toEqual(result.state);
    expect(game.state).toEqual(before);
  });

  it("Full Control holds empty windows, including after serialization", () => {
    const { game, play } = spell();
    const configured = apply(game.state, "p1", { type: "setPriority", mode: "full-control" });
    const result = apply(JSON.parse(JSON.stringify(configured.state)), "p1", play);
    expect(result.records).toHaveLength(1);
    expect(result.state.chain).toHaveLength(1);
    expect(priorityWindow(result.state, "p1").autoPass).toBe(false);
    const passed = apply(result.state, "p1", { type: "pass" });
    expect(passed.state.chain).toHaveLength(0);
  });

  it("allows a waiting seat to arm a hold and consumes it only on its explicit pass", () => {
    const { game, play } = spell();
    const armed = apply(game.state, "p2", { type: "setPriority", holdNext: true });
    const result = apply(armed.state, "p1", play);
    expect(result.state.priority).toBe("p2");
    expect(result.state.chain).toHaveLength(1);
    expect(priorityPreferences(result.state, "p2").holdNext).toBe(true);
    const passed = apply(result.state, "p2", { type: "pass" });
    expect(passed.state.chain).toHaveLength(0);
    expect(priorityPreferences(passed.state, "p2").holdNext).toBe(false);
  });

  it("Play and hold is atomic and rejected plays leave the hold and resources unchanged", () => {
    const { game, play } = spell();
    const result = apply(game.state, "p1", { ...play, holdPriority: true });
    expect(result.records).toHaveLength(1);
    expect(result.state.chain).toHaveLength(1);
    expect(priorityPreferences(result.state, "p1").holdNext).toBe(true);
    const rejected = applyPriorityActions(game.state, "p1", [
      { ...play, card: "missing", holdPriority: true },
    ]);
    expect(rejected.ok).toBe(false);
    expect(rejected.state).toEqual(game.state);
  });

  it("keeps a hold through resource generation and a mode change", () => {
    const { game, play } = spell();
    const held = apply(game.state, "p1", { ...play, holdPriority: true }).state;
    const rune = game.ids("p1", "ogn-089-298", "board")[0]!;
    const funded = apply(held, "p1", { type: "rune", card: rune, mode: "power" }).state;
    const mode = apply(funded, "p1", { type: "setPriority", mode: "auto" }).state;
    expect(mode.chain).toHaveLength(1);
    expect(priorityPreferences(mode, "p1").holdNext).toBe(true);
  });

  it("stops for an opponent response even with an empty resource pool", () => {
    const { game, play } = spell(true);
    const result = apply(game.state, "p1", play);
    expect(result.state.priority).toBe("p2");
    expect(result.state.players.p2.energy).toBe(0);
    expect(result.state.chain).toHaveLength(1);
    expect(priorityWindow(result.state, "p2")).toMatchObject({
      response: "possible",
      autoPass: false,
    });
  });

  it("holds potential responses to your own play", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: [consult, fast], board: runeBoard(4, ["mind"]) } },
      fields,
    );
    game.playerOne.energy(4);
    const result = apply(game.state, "p1", {
      type: "play",
      card: game.playerOne.id(consult, "hand"),
    });
    expect(result.state.priority).toBe("p1");
    expect(result.records).toHaveLength(1);
  });

  it("rechecks newly drawn responses before resolving the next chain item", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [consult, consult],
          deck: [fast, guard, guard, guard],
          board: runeBoard(8, ["mind"]),
        },
      },
      fields,
    );
    game.playerOne.energy(8);
    for (const card of game.ids("p1", consult.id, "hand")) game.act("p1", { type: "play", card });
    const result = apply(game.state, "p1", { type: "setPriority", mode: "auto" });
    expect(result.records.map(({ action }) => action.type)).toEqual([
      "setPriority",
      "pass",
      "pass",
    ]);
    expect(result.state.chain).toHaveLength(1);
    expect(result.state.priority).toBe("p1");
    expect(result.state.players.p1.hand.map((id) => result.state.cards[id]!.cardId)).toContain(
      fast.id,
    );
    expect(priorityWindow(result.state, "p1").response).toBe("possible");
  });

  it("keeps resource-only windows when the player disables that shortcut", () => {
    const { game, play } = spell();
    const state = apply(game.state, "p1", { type: "setPriority", skipResourceOnly: false }).state;
    const result = apply(state, "p1", play);
    expect(result.state.priority).toBe("p1");
    expect(priorityWindow(result.state, "p1")).toMatchObject({
      response: "resource-only",
      autoPass: false,
    });
  });

  it("never skips a non-rune Add activation", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: [consult], board: runeBoard(4, ["mind"]) }, p2: { board: [{ cardId: mage }] } },
      fields,
    );
    game.playerOne.energy(4);
    const result = apply(game.state, "p1", {
      type: "play",
      card: game.playerOne.id(consult, "hand"),
    });
    expect(result.state.priority).toBe("p2");
    expect(result.state.chain).toHaveLength(1);
  });

  it("passes empty showdown focus but stops at damage assignment", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: guard }] },
        p2: { board: [{ cardId: guard, location: "battlefield:0" }] },
      },
      fields,
    );
    const result = apply(game.state, "p1", {
      type: "move",
      cards: [game.playerOne.id(guard, "board")],
      destination: "battlefield:0",
    });
    expect(result.records.map((entry) => entry.action.type)).toEqual(["move", "pass", "pass"]);
    expect(result.state.prompt?.type).toBe("damage");
    expect(priorityWindow(result.state, "p1").autoPass).toBe(false);
  });

  it("never uses passing to end the main phase", () => {
    const game = new RiftboundTestEngine({}, fields);
    const result = apply(game.state, "p1", { type: "setPriority", mode: "auto" });
    expect(result.records).toHaveLength(1);
    expect(result.state).toMatchObject({ phase: "main", turnPlayer: "p1", turn: 1 });
  });

  it("commits payment and Play and hold together; partial payment cannot pass", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: [consult], board: runeBoard(4, ["mind"]) } },
      fields,
    );
    const plan = planRunePayment(game.state, "p1", {
      type: "play",
      card: game.playerOne.id(consult, "hand"),
      holdPriority: true,
    });
    if (plan.status !== "ready") throw new Error(plan.reason);
    const result = apply(game.state, "p1", ...plan.actions);
    expect(result.records.map((record) => record.action.type)).toEqual(
      plan.actions.map((action) => action.type),
    );
    expect(result.state.chain).toHaveLength(1);
    expect(result.state.players.p1.energy).toBe(0);
    expect(replay(game.state, result.records)).toEqual(result.state);
  });

  it("exposes preferences only to their owner", () => {
    const { game } = spell();
    const state = apply(game.state, "p2", {
      type: "setPriority",
      mode: "full-control",
      holdNext: true,
    }).state;
    expect(projectGame(state, "p2").priorityPreferences).toMatchObject({
      mode: "full-control",
      holdNext: true,
    });
    expect(projectGame(state, "p1").priorityPreferences).toMatchObject({
      mode: "auto",
      holdNext: false,
    });
    expect(projectGame(state).priorityPreferences).toBeUndefined();
  });

  it("keeps a later-turn Hidden response open without revealing it to the opponent", () => {
    const cub = getGameplayCard("ogn-135-298");
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [cub, consult],
          board: [...runeBoard(5, ["mind"]), { cardId: guard, location: "battlefield:0" }],
        },
      },
      fields,
    );
    const hidden = game.playerOne.id(cub, "hand");
    game.playerOne.power("ogn-089-298");
    game.act("p1", { type: "hide", card: hidden, location: "battlefield:0" });
    game.act("p1", { type: "endTurn" });
    game.act("p2", { type: "endTurn" });
    game.resolveChain();
    game.playerOne.energy(4);
    const result = apply(game.state, "p1", {
      type: "play",
      card: game.playerOne.id(consult, "hand"),
    });
    expect(result.state.priority).toBe("p1");
    expect(result.state.chain).toHaveLength(1);
    expect(priorityWindow(result.state, "p1").response).toBe("possible");
    expect(projectGame(result.state, "p2").hidden[0]).not.toHaveProperty("cardId");
  });

  it("rechecks the window after each chain item and retains focus after a trigger chain", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-131-298" }] },
        p2: { board: [{ cardId: "ogn-121-298", location: "battlefield:0" }] },
      },
      fields,
    );
    game.act("p1", { type: "setPriority", mode: "full-control" });
    const drake = game.id("p1", "ogn-131-298");
    game.act("p1", { type: "move", cards: [drake], destination: "battlefield:0" });
    const started = apply(game.state, "p2", { type: "chooseTargets", targets: [[drake]] });
    expect(started.state.chain).toHaveLength(2);
    expect(started.state.priority).toBe("p1");
    const first = apply(started.state, "p1", { type: "pass" });
    expect(first.state.chain).toHaveLength(1);
    expect(first.state.priority).toBe("p1");
    const second = apply(first.state, "p1", { type: "pass" });
    expect(second.state.chain).toHaveLength(0);
    expect(second.state.showdown).toMatchObject({ focus: "p1", passes: 0 });
    expect(second.state.priority).toBe("p1");
    expect(second.state.prompt).toBeUndefined();
  });

  it("stops for a replacement choice and preserves settings across its resumed checkpoint", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-123-298"], board: runeBoard(12) },
        p2: {
          board: [
            { cardId: "ogn-077-298" },
            { cardId: "ogn-044-298", location: "battlefield:0" },
            { cardId: "ogn-044-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const plan = planRunePayment(game.state, "p1", {
      type: "play",
      card: game.id("p1", "ogn-123-298", "hand"),
    });
    if (plan.status !== "ready") throw new Error(plan.reason);
    const stopped = apply(game.state, "p1", ...plan.actions);
    expect(stopped.state.prompt?.type).toBe("deathReplacement");
    expect(stopped.state.suspendedAction).toBeDefined();
    expect(stopped.state.moveLog.some((entry) => entry.action === "play")).toBe(true);
    const configured = apply(stopped.state, "p2", {
      type: "setPriority",
      mode: "full-control",
      holdNext: true,
    });
    expect(configured.records).toHaveLength(1);
    const prompt = configured.state.prompt;
    if (prompt?.type !== "deathReplacement") throw new Error("Expected replacement choice");
    const choice = prompt.options[0]!;
    const resumed = apply(configured.state, "p2", {
      type: "chooseDeathReplacement",
      unit: choice.unit,
      replacement: choice.id,
    });
    expect(resumed.state.suspendedAction).toBeUndefined();
    expect(resumed.state.moveLog.slice(0, stopped.state.moveLog.length)).toEqual(
      stopped.state.moveLog,
    );
    expect(
      resumed.state.moveLog.filter((entry) => entry.action === "chooseDeathReplacement"),
    ).toHaveLength(1);
    expect(priorityPreferences(resumed.state, "p2")).toMatchObject({
      mode: "full-control",
      holdNext: true,
    });
  });
});
