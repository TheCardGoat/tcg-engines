import { describe, expect, it } from "vite-plus/test";
import { greedyStrategy, runAutoMatch, type AIStrategy } from "@tcg/cyberpunk-engine";

import {
  createHeuristicStrategy,
  heuristicStrategy,
  heuristicVariant,
  isHeuristicAIStrategy,
  mustStealNow,
  ruleFirings,
  stealAmount,
} from "../src/heuristic-bot.ts";
import { bindStrategyToDeck } from "../src/bind-deck-strategy.ts";
import { runHeadToHeadTasks } from "../src/head-to-head.ts";
import {
  createAuthoredBotLabDecks,
  createStructuredCatalog,
  deckListFromGenerated,
} from "../src/legal-decks.ts";
import { lookupStrategy } from "../src/runner.ts";
import { createTestPlayers } from "../src/test-catalog.ts";

const decks = createAuthoredBotLabDecks();

/** Wrap a strategy so any read of ctx.engine (true-state fork) throws. */
function noEngine(strategy: AIStrategy): AIStrategy {
  const blind = <T extends { engine?: unknown }>(ctx: T): T =>
    new Proxy(ctx, {
      get(target, key, receiver) {
        if (key === "engine") throw new Error("level 2 pilot touched ctx.engine");
        return Reflect.get(target, key, receiver);
      },
    });
  return {
    name: strategy.name,
    decideAction: (ctx) => strategy.decideAction(blind(ctx)),
    decideChoice: strategy.decideChoice,
  };
}

function play(strategies: [AIStrategy, AIStrategy], seed: string, a = 0, b = 1) {
  return runAutoMatch({
    players: createTestPlayers(),
    decks: [deckListFromGenerated(decks[a]!, "p1"), deckListFromGenerated(decks[b]!, "p2")],
    strategies,
    catalog: createStructuredCatalog(),
    seed,
  });
}

describe("level 2 heuristic pilot", () => {
  it("is registered as a fair strategy", () => {
    expect(isHeuristicAIStrategy(lookupStrategy("heuristic"))).toBe(true);
  });

  it("binds the deck plan and its own list for each seat", () => {
    const bound = bindStrategyToDeck(heuristicStrategy, decks[0]!);
    expect(isHeuristicAIStrategy(bound)).toBe(true);
    if (!isHeuristicAIStrategy(bound)) return;
    expect(bound.deckProfile).toBeDefined();
    const copies = [...(bound.deckList?.values() ?? [])].reduce((sum, n) => sum + n, 0);
    expect(copies).toBe(decks[0]!.mainDeck.length);
    expect(bound.rules).toEqual(heuristicStrategy.rules);
  });

  it("never reads ctx.engine (fair view only) and finishes games cleanly", () => {
    for (const [a, b] of [
      [0, 1],
      [4, 10],
      [12, 13],
    ] as const) {
      const p1 = noEngine(bindStrategyToDeck(heuristicStrategy, decks[a]!));
      const p2 = noEngine(bindStrategyToDeck(heuristicStrategy, decks[b]!));
      const result = play([p1, p2], `l2-fair/${a}-${b}`, a, b);
      expect(result.reason).toBe("winCondition");
      expect(result.log.some((entry) => entry.result.kind === "illegal")).toBe(false);
    }
  });

  it("with every rule off plays exactly like greedy", () => {
    const off = bindStrategyToDeck(heuristicVariant("heuristic+none"), decks[2]!);
    const greedy = bindStrategyToDeck(greedyStrategy, decks[2]!);
    const rival = bindStrategyToDeck(greedyStrategy, decks[3]!);
    const x = play([off, rival], "l2-none", 2, 3);
    const y = play([greedy, rival], "l2-none", 2, 3);
    expect(x.winnerId).toBe(y.winnerId);
    expect(x.stepCount).toBe(y.stepCount);
  });

  it("rejects unknown rule names in variants", () => {
    expect(() => heuristicVariant("heuristic+peekAtHand")).toThrow(/Unknown heuristic rule/);
  });

  it("steals per rule 9.23.2", () => {
    expect(stealAmount(0, 5)).toBe(0);
    expect(stealAmount(9, 5)).toBe(1);
    expect(stealAmount(10, 5)).toBe(2);
    expect(stealAmount(25, 2)).toBe(2);
  });

  it("head-to-head of identical pilots is exactly even", () => {
    const summary = runHeadToHeadTasks(
      { strategyA: "greedy", strategyB: "greedy", seeds: 1, seed: "h2h-test" },
      [
        { aDeck: 0, bDeck: 1, match: 0 },
        { aDeck: 1, bDeck: 0, match: 0 },
      ],
    );
    expect(summary.games).toBe(4);
    expect(summary.aWins).toBe(2);
    expect(summary.hardFailures).toEqual([]);
  });

  it("drops kill-first when only a steal can stop the rival winning", () => {
    const ctx = (rivalGigs: number, overtimeActive = false) =>
      ({
        playerId: "p1",
        view: {
          overtimeActive,
          players: { p1: { gigCount: 3 }, p2: { gigCount: rivalGigs } },
        },
      }) as unknown as Parameters<typeof mustStealNow>[0];
    expect(mustStealNow(ctx(6))).toBe(false);
    expect(mustStealNow(ctx(7))).toBe(true);
    expect(mustStealNow(ctx(2, true))).toBe(true);
  });

  it("each rule fires in real games", () => {
    const before = { ...ruleFirings };
    runHeadToHeadTasks(
      { strategyA: "heuristic", strategyB: "greedy", seeds: 1, seed: "l2-fires" },
      [0, 3, 6, 9, 12].flatMap((x) => [{ aDeck: x, bDeck: (x + 4) % 15, match: 0 }]),
    );
    expect(ruleFirings.sellFirst).toBeGreaterThan(before.sellFirst);
    expect(ruleFirings.fightFirst).toBeGreaterThan(before.fightFirst);
  });

  it("keeps rule toggles independent per instance", () => {
    const custom = createHeuristicStrategy({
      lethalGuard: false,
      sellFirst: true,
      fightFirst: false,
      sellCounting: false,
    });
    expect(custom.rules.fightFirst).toBe(false);
    expect(heuristicStrategy.rules.fightFirst).toBe(true);
  });
});
