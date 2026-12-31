import { fileURLToPath } from "node:url";

import {
  AUTOMATED_ACTION_STRATEGIES,
  CYBERPUNK_AUTOMATION_REVISION,
  getAutomatedActionStrategyOption,
  getSafeAutomatedActionStrategyOption,
  isGreedyWeights,
  createGreedyStrategy,
  createLearnedPolicyStrategy,
  decodeLearnedPolicy,
  isLearnedPolicySpec,
  runAutoMatch,
  withDeckProfile,
  type AIStrategy,
  type AutoMatchResult,
} from "@tcg/cyberpunk-engine";
import {
  stableBotHash,
  type BotCandidateManifestV1,
  type BotEvaluationReportV1,
  type BotMatchRecordV1,
  type BotTerminationReason,
} from "@tcg/bot-core";

import { createTestPlayers } from "../../../../../cyberpunk/tools/ai-runner/src/test-catalog.ts";
import {
  createStructuredCatalog,
  createAuthoredBotLabDecks,
  deckListFromGenerated,
  type GeneratedDeck,
} from "../../../../../cyberpunk/tools/ai-runner/src/legal-decks.ts";
import { resolveDeckProfile } from "../../../../../cyberpunk/tools/ai-runner/src/deck-profiles.ts";
import type { DeckStrategyProfile } from "@tcg/cyberpunk-engine";
import { trainGreedy } from "../../../../../cyberpunk/tools/ai-runner/src/train.ts";
import type { BotLabAdapter, BotLabMatchInput } from "../adapter.ts";
import { candidateWinner, promotionWrite, strategyDescriptor } from "./shared.ts";

const PROMOTION_PATH = fileURLToPath(
  new URL(
    "../../../../../cyberpunk/packages/engine/src/automation/promotions/current.json",
    import.meta.url,
  ),
);

const REAL_DECK_POOL = createAuthoredBotLabDecks();
const REAL_DECKS_BY_ID = new Map(REAL_DECK_POOL.map((deck) => [deck.id, deck]));

function requiredDeck(id: string): GeneratedDeck {
  const deck = REAL_DECKS_BY_ID.get(id);
  if (!deck) throw new Error(`Unknown Cyberpunk bot-lab deck: ${id}`);
  return deck;
}

function descriptor(id: string) {
  const option = getAutomatedActionStrategyOption(id);
  if (!option) return undefined;
  return strategyDescriptor({
    game: "cyberpunk",
    id,
    label: option.label,
    strategyVersion: CYBERPUNK_AUTOMATION_REVISION,
    informationPolicy: option.informationPolicy,
    cardProfileVersion: "2",
    productionEligible: option.testOnly !== true,
  });
}

function requiredEvaluationStrategy(id: string) {
  const option = getAutomatedActionStrategyOption(id);
  if (!option) throw new Error(`Unknown Cyberpunk evaluation strategy: ${id}`);
  return option.strategy;
}

/**
 * Validate an unregistered candidate's `changes.learnedPolicy` spec and mount
 * it as the seat's strategy. The policy makes its own decisions exactly as it
 * did in training, so errors must name the candidate, not a raw decode failure.
 */
function learnedCandidateStrategy(id: string, raw: unknown): AIStrategy {
  if (!isLearnedPolicySpec(raw)) {
    throw new Error(
      `Cyberpunk candidate ${id} must provide a valid changes.learnedPolicy spec (weightsBase64, obsSize, hidden, numActions, ordinaryActionTemperature, mulliganTemperature)`,
    );
  }
  try {
    return createLearnedPolicyStrategy(decodeLearnedPolicy(raw), { name: id });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Cyberpunk candidate ${id} has an unusable learnedPolicy spec: ${message}`);
  }
}

/**
 * An unregistered candidate (weighted greedy or learned policy) decides from
 * the acting player's filtered view. A manifest labelled otherwise would
 * pass a cross-policy matchup off as a same-policy comparison.
 */
function publicInformationPolicy(manifest: BotCandidateManifestV1): "public" {
  if (manifest.informationPolicy !== "public") {
    throw new Error(
      `Cyberpunk candidate ${manifest.candidateId} decides from public information; declare informationPolicy "public"`,
    );
  }
  return "public";
}

/**
 * Bind the seat's authored plan (fixture id, else core-interaction
 * signature) so both candidate and baseline play that deck's mulligan,
 * Gear hosts, and sell protection.
 */
function strategyForSeat(base: AIStrategy, deck: GeneratedDeck): AIStrategy {
  const profile = resolveDeckProfile({
    deckId: deck.id,
    cards: [...deck.legends, ...deck.mainDeck],
  });
  return profile ? withDeckProfile(base, profile as DeckStrategyProfile) : base;
}

function termination(reason: AutoMatchResult["reason"]): BotTerminationReason {
  if (reason === "deckOut") return "deck-out";
  if (reason === "concede") return "player-concession";
  if (reason === "illegal") return "illegal-command";
  if (reason === "stuck") return "unsupported-prompt";
  if (reason === "repeatedState") return "repeated-state";
  if (reason === "maxSteps") return "max-actions";
  return "rules-win";
}

function run(input: {
  readonly seed: string;
  readonly candidateSeat: "p1" | "p2";
  readonly candidateStrategyId: string;
  readonly candidateWeights?: unknown;
  readonly candidateLearnedPolicy?: unknown;
  readonly baselineStrategyId: string;
  readonly blockId: string;
  readonly legId: string;
  readonly p1DeckId: string;
  readonly p2DeckId: string;
}): BotMatchRecordV1 {
  // A present learnedPolicy always wins over greedyWeights; the two shapes are
  // distinct candidate families, and mixing them in one manifest is a bug.
  const candidate =
    input.candidateLearnedPolicy !== undefined
      ? learnedCandidateStrategy(input.candidateStrategyId, input.candidateLearnedPolicy)
      : input.candidateWeights && typeof input.candidateWeights === "object"
        ? createGreedyStrategy(
            input.candidateWeights as Parameters<typeof createGreedyStrategy>[0],
            input.candidateStrategyId,
          )
        : requiredEvaluationStrategy(input.candidateStrategyId);
  const baseline = requiredEvaluationStrategy(input.baselineStrategyId);
  const candidateIsP1 = input.candidateSeat === "p1";
  const p1Deck = requiredDeck(input.p1DeckId);
  const p2Deck = requiredDeck(input.p2DeckId);
  // A learned candidate is NOT deck-profile bound: its weights make their own
  // mulligan and Gear decisions, exactly as they did in training.
  const seatStrategy = (deck: GeneratedDeck): AIStrategy =>
    input.candidateLearnedPolicy === undefined ? strategyForSeat(candidate, deck) : candidate;
  const result = runAutoMatch({
    players: createTestPlayers(),
    decks: [deckListFromGenerated(p1Deck, "p1"), deckListFromGenerated(p2Deck, "p2")],
    strategies: candidateIsP1
      ? [seatStrategy(p1Deck), strategyForSeat(baseline, p2Deck)]
      : [strategyForSeat(baseline, p1Deck), seatStrategy(p2Deck)],
    catalog: createStructuredCatalog(),
    seed: input.seed,
  });
  const winnerIsP1 = result.winnerId === null ? null : result.winnerId === "p1";
  return {
    blockId: input.blockId,
    legId: input.legId,
    seed: input.seed,
    candidateSeat: input.candidateSeat,
    candidateDeckId: candidateIsP1 ? input.p1DeckId : input.p2DeckId,
    baselineDeckId: candidateIsP1 ? input.p2DeckId : input.p1DeckId,
    winner: candidateWinner({ winnerIsP1, candidateSeat: input.candidateSeat }),
    termination: termination(result.reason),
    turnCount: result.turnCount,
    actionCount: result.stepCount,
    finalStateHash: result.finalStateHash,
  };
}

export const cyberpunkBotLabAdapter: BotLabAdapter = {
  game: "cyberpunk",
  adapterVersion: "5",
  getEngineRevision: () =>
    stableBotHash({
      revision: CYBERPUNK_AUTOMATION_REVISION,
      strategies: AUTOMATED_ACTION_STRATEGIES.map((option) => ({
        id: option.id,
        informationPolicy: option.informationPolicy,
        testOnly: option.testOnly === true,
      })),
    }),
  getCardCatalogHash: () => stableBotHash([...createStructuredCatalog().entries()]),
  getCurrentDefaultStrategyId: () => getSafeAutomatedActionStrategyOption().id,
  getStrategyDescriptor: descriptor,
  getCandidateDescriptor: (manifest) => {
    if (manifest.changes.learnedPolicy !== undefined) {
      // Mount once here so an unusable spec fails at descriptor time, not
      // mid-match. The registry has no way to deliver weights in production,
      // so a learned candidate cannot be promoted until that decision exists.
      learnedCandidateStrategy(manifest.candidateId, manifest.changes.learnedPolicy);
      return strategyDescriptor({
        game: "cyberpunk",
        id: manifest.candidateId,
        label: `${manifest.candidateId} (trained)`,
        strategyVersion: CYBERPUNK_AUTOMATION_REVISION,
        informationPolicy: publicInformationPolicy(manifest),
        cardProfileVersion: "2",
        productionEligible: false,
      });
    }
    const registered = descriptor(manifest.candidateId);
    if (registered) return registered;
    if (!isGreedyWeights(manifest.changes.greedyWeights)) {
      throw new Error(
        "An unregistered Cyberpunk candidate must provide valid greedyWeights or a valid learnedPolicy spec",
      );
    }
    return strategyDescriptor({
      game: "cyberpunk",
      id: manifest.candidateId,
      label: `${manifest.candidateId} (trained)`,
      strategyVersion: CYBERPUNK_AUTOMATION_REVISION,
      informationPolicy: publicInformationPolicy(manifest),
      cardProfileVersion: "2",
      productionEligible: true,
    });
  },
  getPromotionDeckPairs: () => {
    const pairs = REAL_DECK_POOL.map((deck) => ({
      id: `${deck.id}-mirror`,
      deckA: deck.id,
      deckB: deck.id,
    }));
    for (let index = 0; index + 1 < REAL_DECK_POOL.length; index += 2) {
      const a = REAL_DECK_POOL[index]!;
      const b = REAL_DECK_POOL[index + 1]!;
      pairs.push({ id: `${a.id}-vs-${b.id}`, deckA: a.id, deckB: b.id });
    }
    return pairs;
  },
  runMatch: (input: BotLabMatchInput) =>
    run({
      seed: input.scheduledMatch.seed,
      candidateSeat: input.scheduledMatch.p1Controller === "candidate" ? "p1" : "p2",
      candidateStrategyId: input.candidateManifest.candidateId,
      candidateWeights: input.candidateManifest.changes.greedyWeights,
      candidateLearnedPolicy: input.candidateManifest.changes.learnedPolicy,
      baselineStrategyId: input.baselineStrategyId,
      blockId: input.scheduledMatch.blockId,
      legId: input.scheduledMatch.legId,
      p1DeckId: input.scheduledMatch.p1DeckId,
      p2DeckId: input.scheduledMatch.p2DeckId,
    }),
  replayMatch: (record: BotMatchRecordV1, report: BotEvaluationReportV1) =>
    run({
      seed: record.seed,
      candidateSeat: record.candidateSeat,
      candidateStrategyId: report.candidate.id,
      candidateWeights: report.manifest.changes.greedyWeights,
      candidateLearnedPolicy: report.manifest.changes.learnedPolicy,
      baselineStrategyId: report.baseline.id,
      blockId: record.blockId,
      legId: record.legId,
      p1DeckId: record.candidateSeat === "p1" ? record.candidateDeckId : record.baselineDeckId,
      p2DeckId: record.candidateSeat === "p1" ? record.baselineDeckId : record.candidateDeckId,
    }),
  planPromotion: (record) => promotionWrite(PROMOTION_PATH, record),
  doctor: () => ({
    ok: true,
    checks: [
      { name: "default", ok: true, detail: getSafeAutomatedActionStrategyOption().id },
      { name: "real-catalog", ok: true, detail: `${createStructuredCatalog().size} cards` },
      {
        name: "legal-decks",
        ok: REAL_DECK_POOL.length > 0,
        detail: `${REAL_DECK_POOL.length} decks`,
      },
    ],
  }),
  train: (raw) => {
    const plan = (raw ?? {}) as {
      opponent?: string;
      matchesPerEval?: number;
      iterations?: number;
      seed?: string;
      maxSteps?: number;
      evaluation?: Partial<{
        minimumBlocks: number;
        maximumBlocks: number;
        batchSize: number;
      }>;
    };
    const seed = plan.seed ?? "bot-lab-cyberpunk-train";
    const result = trainGreedy({
      opponent: plan.opponent ?? "default",
      matchesPerEval: plan.matchesPerEval ?? 20,
      iterations: plan.iterations ?? 40,
      seed,
      maxSteps: plan.maxSteps,
      realCards: true,
      log: () => {},
    });
    const candidateId = `greedy-trained-${stableBotHash(result.bestWeights).split(":")[1]}`;
    return {
      schemaVersion: 1,
      game: "cyberpunk",
      candidateId,
      parentStrategyId: "greedy",
      informationPolicy: "public",
      hypothesis: "Seat-balanced hill climbing improves the public greedy heuristic.",
      engineRevision: cyberpunkBotLabAdapter.getEngineRevision(),
      cardCatalogHash: cyberpunkBotLabAdapter.getCardCatalogHash(),
      adapterVersion: cyberpunkBotLabAdapter.adapterVersion,
      changes: {
        greedyWeights: result.bestWeights,
        trainingBaselineWinRate: result.baselineWinRate,
        trainingBestWinRate: result.bestWinRate,
      },
      training: {
        generator: "seat-balanced-hill-climb",
        seed,
        iterations: plan.iterations ?? 40,
        corpusId: "cyberpunk-real-single-v1",
      },
      evaluation: {
        suiteId: "promotion",
        seedBase: `${seed}/holdout`,
        minimumBlocks: plan.evaluation?.minimumBlocks ?? 200,
        maximumBlocks: plan.evaluation?.maximumBlocks ?? 2_000,
        batchSize: plan.evaluation?.batchSize ?? 100,
        confidenceLevel: 0.95,
        minimumMeanImprovement: 0.02,
        maximumCellRegression: 0.05,
      },
    };
  },
};
