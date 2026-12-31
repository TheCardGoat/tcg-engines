import { expect, test } from "vite-plus/test";
import { ACTION_SPACE_SIZE } from "../../src/automation/learned/action-space.ts";
import { canonicalSlot } from "../../src/automation/learned/canonical-action.ts";
import { runResolver } from "../../src/automation/ai-player.ts";
import { buildDecisionContext } from "../../src/automation/decision-context.ts";
import { greedyStrategy, runAutoMatch } from "../../src/automation/index.ts";
import { defaultChoiceResolvers } from "../../src/automation/resolvers/index.ts";
import type { ChoiceResolverMap, DecisionContext } from "../../src/automation/types.ts";
import { createLearnedPolicyStrategy, type LearnedPolicy } from "../../src/learned/index.ts";
import { createMatchState } from "../../src/state/initial-state.ts";
import { SeededRNG } from "../../src/state/rng.ts";
import { LocalEngine } from "../../src/transport/local-engine.ts";
import { createTestCatalog, createTestDecks, createTestPlayers } from "./fixtures.ts";

function linearPolicy(
  rows: (slot: number) => number[],
  options?: Partial<LearnedPolicy>,
): LearnedPolicy {
  const weights = new Float32Array(ACTION_SPACE_SIZE * 2);
  for (let slot = 0; slot < ACTION_SPACE_SIZE; slot++) {
    const row = rows(slot);
    weights[slot * 2] = row[0]!;
    weights[slot * 2 + 1] = row[1]!;
  }
  return {
    obsSize: 2,
    hidden: 0,
    numActions: ACTION_SPACE_SIZE,
    ordinaryActionTemperature: 1,
    mulliganTemperature: 1,
    actionEncodingVersion: 2,
    weights,
    ...options,
  };
}

/** Feature [0] is the setup-phase one-hot, so only the opening sees row [0]. */
const OPENING_KEEP = canonicalSlot("keepHand", ACTION_SPACE_SIZE);

function decisivePolicy(): LearnedPolicy {
  // keepHand's row reads the setup feature: the opening choice is forced, and
  // every later decision samples uniformly over the legal set.
  return linearPolicy((slot) => (slot === OPENING_KEEP ? [0, 50] : [0, 0]));
}

function seededRng(seed: string): () => number {
  const rng = new SeededRNG(seed);
  return () => rng.next();
}

function createEngine(seed = "learned-strategy-test") {
  const players = createTestPlayers();
  const state = createMatchState({
    players,
    catalog: createTestCatalog(),
    deckLists: createTestDecks(),
    seed,
  });
  return { engine: new LocalEngine(state), players };
}

test("a learned seat plays a full auto match against greedy without an illegal or conceded step", () => {
  const learned = createLearnedPolicyStrategy(decisivePolicy(), { name: "learned-under-test" });
  const result = runAutoMatch({
    players: createTestPlayers(),
    decks: createTestDecks(),
    strategies: [learned, greedyStrategy],
    catalog: createTestCatalog(),
    seed: "learned-strategy-auto-match",
    maxSteps: 1500,
  });
  expect(result.reason).toBe("winCondition");
  expect(result.automationConcessionApplied).toBe(false);
  for (const entry of result.log) {
    expect(entry.result.kind).not.toBe("illegal");
    expect(entry.result.kind).not.toBe("stuck");
  }
});

test("the same seed reproduces the same learned-seat game", () => {
  const run = () =>
    runAutoMatch({
      players: createTestPlayers(),
      decks: createTestDecks(),
      strategies: [createLearnedPolicyStrategy(decisivePolicy()), greedyStrategy],
      catalog: createTestCatalog(),
      seed: "learned-strategy-auto-match",
      maxSteps: 1500,
    });
  expect(run().finalStateHash).toBe(run().finalStateHash);
});

test("a decision context without the authoritative engine yields stuck, not a guess", () => {
  const strategy = createLearnedPolicyStrategy(decisivePolicy());
  const { engine, players } = createEngine();
  const full = buildDecisionContext(engine, players[0]!.id, seededRng("context"));
  const withoutEngine: DecisionContext = { ...full, engine: undefined };
  const stuck = {
    kind: "stuck",
    reason: expect.stringContaining("authoritative LocalEngine"),
  };
  expect(strategy.decideAction(withoutEngine)).toEqual(stuck);
  const choice = withoutEngine.prompt.choice;
  if (choice) expect(runResolver(choice, strategy, withoutEngine)).toEqual(stuck);
});

test("decideChoice covers every pending-choice variant and answers real choice prompts legally", () => {
  const strategy = createLearnedPolicyStrategy(decisivePolicy());
  // `defaultChoiceResolvers` is a complete `ChoiceResolverMap`, so its runtime
  // keys enumerate exactly the pending-choice variants the compiler enforces.
  const choiceTypes = Object.keys(defaultChoiceResolvers) as (keyof ChoiceResolverMap)[];
  expect(choiceTypes.length).toBeGreaterThan(0);
  for (const type of choiceTypes) {
    expect(typeof strategy.decideChoice?.[type], `missing resolver for ${type}`).toBe("function");
  }

  // Drive one real game and route every pending choice through the strategy's
  // own resolver; each answer must be a command the engine accepts.
  const { engine, players } = createEngine("learned-strategy-auto-match");
  const policy = decisivePolicy();
  let answeredChoices = 0;
  let ended = engine.getFilteredView(players[0]!.id).gameEnded;
  for (let step = 0; step < 2000 && !ended; step++) {
    const actor = engine.getEffectiveActivePlayerId() ?? players[0]!.id;
    const ctx = buildDecisionContext(engine, actor, seededRng(`drive:${step}`));
    const choice = ctx.prompt.choice;
    if (choice) {
      // The driver's own dispatcher: it picks the strategy's override when present.
      const decision = runResolver(choice, strategy, ctx);
      expect(decision.kind, `resolver for ${choice.type}`).toBe("command");
      if (decision.kind === "command") {
        const applied = engine.fork().processCommand(
          {
            commandID: `learned-choice:${step}`,
            move: decision.move,
            input: decision.args ? { args: decision.args } : undefined,
          },
          actor,
        );
        expect(applied.success, applied.success ? undefined : applied.error).toBe(true);
        answeredChoices++;
      }
    }
    const next = strategy.decideAction(ctx);
    if (next.kind !== "command") break;
    engine.processCommand(
      {
        commandID: `learned-drive:${step}`,
        move: next.move,
        input: next.args ? { args: next.args } : undefined,
      },
      actor,
    );
    ended = engine.getState().G.gameEnded;
  }
  expect(answeredChoices).toBeGreaterThan(0);
});
