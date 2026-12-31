import { expect, it } from "vitest";
import {
  chooseRiftboundHostedCommand,
  firstLegalRiftboundHostedFallback,
  resolveRiftboundHostedStrategy,
  RIFTBOUND_HOSTED_STRATEGIES,
  RIFTBOUND_HOSTED_STRATEGY_ID,
} from "./bot-hosted.ts";
import { applyPriorityActions } from "./priority.ts";
import { tournamentDecks } from "./practice-decks.ts";
import { applyAction } from "./reducer.ts";
import { createGame } from "./setup.ts";
import type { GameState } from "./types.ts";

const finished = (state: GameState): GameState => ({ ...state, winner: "p1" });

it("resolves known ids to their own budget and unknown ids to the selected default", () => {
  expect(resolveRiftboundHostedStrategy(undefined)).toBe(RIFTBOUND_HOSTED_STRATEGIES.expert);
  expect(resolveRiftboundHostedStrategy(null)).toBe(RIFTBOUND_HOSTED_STRATEGIES.expert);
  expect(resolveRiftboundHostedStrategy("expert")).toBe(RIFTBOUND_HOSTED_STRATEGIES.expert);
  expect(resolveRiftboundHostedStrategy("not-a-strategy")).toBe(RIFTBOUND_HOSTED_STRATEGIES.expert);
  // Inherited keys must not resolve: their undefined options would silently
  // run the unbounded 2048-node expert and report no strategyId.
  for (const inherited of ["constructor", "toString", "hasOwnProperty"]) {
    expect(resolveRiftboundHostedStrategy(inherited)).toBe(RIFTBOUND_HOSTED_STRATEGIES.expert);
    expect(resolveRiftboundHostedStrategy(inherited).options).toEqual({ maxNodes: 128 });
  }
  expect(resolveRiftboundHostedStrategy("expert-full")).toBe(
    RIFTBOUND_HOSTED_STRATEGIES["expert-full"],
  );
  expect(resolveRiftboundHostedStrategy("expert-fast")).toBe(
    RIFTBOUND_HOSTED_STRATEGIES["expert-fast"],
  );
  expect(RIFTBOUND_HOSTED_STRATEGY_ID).toBe("expert");
  expect(RIFTBOUND_HOSTED_STRATEGIES["expert-full"]!.options).toEqual({});
  expect(RIFTBOUND_HOSTED_STRATEGIES["expert-fast"]!.options).toEqual({ reviewSafety: true });
});

it("emits legal atomic commands; grouped prefixes fund one play or activation", () => {
  const options = RIFTBOUND_HOSTED_STRATEGIES["expert-full"]!.options;
  let state = createGame({
    players: [tournamentDecks["budapest-ornn"]!, tournamentDecks["budapest-irelia"]!],
    firstPlayer: "p1",
    format: "standard",
    banList: "2026-11-23",
    seed: 4021,
  });
  for (let step = 0; step < 24 && !state.winner; step++) {
    const command = chooseRiftboundHostedCommand(state, options);
    expect(command).toBeDefined();
    const player = state.prompt?.player ?? state.priority;
    if (command!.actions.length > 1) {
      expect(command!.family).toBe("execute_plan");
      const paid = command!.actions.at(-1)!;
      expect(["play", "activate"]).toContain(paid.type);
      for (const action of command!.actions.slice(0, -1)) expect(action.type).toBe("rune");
    } else {
      expect(command!.family).toBe(command!.actions[0]!.type);
    }
    const result = applyPriorityActions(state, player, command!.actions);
    expect(result.ok).toBe(true);
    state = result.state;
  }
  expect(state.winner).toBeUndefined();
}, 120_000);

it("pins the measured hosted default budget and plays legal commands with it", () => {
  expect(RIFTBOUND_HOSTED_STRATEGIES.expert).toEqual({
    id: "expert",
    options: { maxNodes: 128 },
  });
  const hosted = resolveRiftboundHostedStrategy(undefined);
  expect(hosted.options).toEqual({ maxNodes: 128 });
  let state = createGame({
    players: [tournamentDecks["budapest-ornn"]!, tournamentDecks["budapest-irelia"]!],
    firstPlayer: "p1",
    format: "standard",
    banList: "2026-11-23",
    seed: 4021,
  });
  for (let step = 0; step < 12 && !state.winner; step++) {
    const command = chooseRiftboundHostedCommand(state, hosted.options);
    expect(command).toBeDefined();
    const player = state.prompt?.player ?? state.priority;
    if (command!.actions.length > 1) {
      const paid = command!.actions.at(-1)!;
      expect(["play", "activate"]).toContain(paid.type);
    }
    const result = applyPriorityActions(state, player, command!.actions);
    expect(result.ok).toBe(true);
    state = result.state;
  }
  expect(state.winner).toBeUndefined();
});

it("offers a safe legal fallback that never concedes or corrects the board", () => {
  let state = createGame({
    players: [tournamentDecks["budapest-ornn"]!, tournamentDecks["budapest-master-yi"]!],
    firstPlayer: "p1",
    format: "standard",
    banList: "2026-11-23",
    seed: 613,
  });
  for (let step = 0; step < 6 && !state.winner; step++) {
    const player = state.prompt?.player ?? state.priority;
    const fallback = firstLegalRiftboundHostedFallback(state);
    expect(fallback).toBeDefined();
    expect(fallback!.actions).toHaveLength(1);
    expect(["concede", "manualCorrection"]).not.toContain(fallback!.actions[0]!.type);
    expect(fallback!.family).toBe(fallback!.actions[0]!.type);
    const result = applyPriorityActions(state, player, fallback!.actions);
    expect(result.ok).toBe(true);
    state = result.state;
  }
});

it("declines to choose once the game has finished", () => {
  let state = createGame({
    players: [tournamentDecks["budapest-ornn"]!, tournamentDecks["budapest-irelia"]!],
    firstPlayer: "p1",
    format: "standard",
    banList: "2026-11-23",
    seed: 4021,
  });
  state = finished(state);
  expect(chooseRiftboundHostedCommand(state, {})).toBeUndefined();
  expect(firstLegalRiftboundHostedFallback(state)).toBeUndefined();
  expect(applyAction(state, "p1", { type: "pass" }).ok).toBe(false);
});
