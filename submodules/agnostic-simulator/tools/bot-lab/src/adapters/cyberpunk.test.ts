import { describe, expect, it } from "vite-plus/test";
import {
  BOT_CORE_SCHEMA_VERSION,
  stableBotHash,
  type BotCandidateManifestV1,
  type BotEvaluationReportV1,
  type BotScheduledMatch,
} from "@tcg/bot-core";
import { DEFAULT_GREEDY_WEIGHTS } from "@tcg/cyberpunk-engine";
import { cyberpunkBotLabAdapter } from "./cyberpunk";
import { createAuthoredBotLabDecks } from "../../../../../cyberpunk/tools/ai-runner/src/legal-decks.ts";

describe("cyberpunk bot-lab adapter", () => {
  it("uses a varied legal real-card deck matrix for promotion", () => {
    const pairs = cyberpunkBotLabAdapter.getPromotionDeckPairs("promotion");

    expect(pairs.length).toBeGreaterThan(1);
    expect(new Set(pairs.flatMap((pair) => [pair.deckA, pair.deckB])).size).toBeGreaterThan(1);
    expect(pairs.every((pair) => pair.deckA !== "test-deck" && pair.deckB !== "test-deck")).toBe(
      true,
    );
  });

  it("reports the real catalog and legal deck pool as healthy", async () => {
    const result = await cyberpunkBotLabAdapter.doctor();

    expect(result.ok).toBe(true);
    expect(result.checks.find((check) => check.name === "real-catalog")?.ok).toBe(true);
    expect(result.checks.find((check) => check.name === "legal-decks")?.ok).toBe(true);
  });

  it("evaluates over the authored archetype deck pool", async () => {
    const result = await cyberpunkBotLabAdapter.doctor();
    const decks = createAuthoredBotLabDecks();
    expect(result.checks.find((check) => check.name === "legal-decks")?.detail).toBe(
      `${decks.length} decks`,
    );
    const pairs = cyberpunkBotLabAdapter.getPromotionDeckPairs("promotion");
    expect(pairs.length).toBe(decks.length + Math.floor(decks.length / 2));
    expect(pairs.filter((pair) => pair.deckA === pair.deckB).map((pair) => pair.deckA)).toEqual(
      decks.map((deck) => deck.id),
    );
    const authored = new Set(decks.map((deck) => deck.id));
    expect(pairs.every(({ deckA, deckB }) => authored.has(deckA) && authored.has(deckB))).toBe(
      true,
    );
  });

  it("reports the full-information default for both the alias and runtime", () => {
    expect(cyberpunkBotLabAdapter.getStrategyDescriptor("default")?.id).toBe("default");
    expect(cyberpunkBotLabAdapter.getCurrentDefaultStrategyId()).toBe("expert-oracle");
    expect(cyberpunkBotLabAdapter.getStrategyDescriptor("default")?.informationPolicy).toBe(
      "oracle",
    );
    expect(cyberpunkBotLabAdapter.getStrategyDescriptor("expert-oracle")?.productionEligible).toBe(
      true,
    );
  });

  it("plays an authored mirror match end to end", async () => {
    const manifest: BotCandidateManifestV1 = {
      schemaVersion: BOT_CORE_SCHEMA_VERSION,
      game: "cyberpunk",
      candidateId: "default",
      parentStrategyId: "default",
      informationPolicy: "oracle",
      hypothesis: "Authored-pool mirror smoke",
      engineRevision: cyberpunkBotLabAdapter.getEngineRevision(),
      cardCatalogHash: cyberpunkBotLabAdapter.getCardCatalogHash(),
      adapterVersion: cyberpunkBotLabAdapter.adapterVersion,
      changes: {},
      evaluation: {
        suiteId: "promotion",
        seedBase: "smoke",
        minimumBlocks: 1,
        maximumBlocks: 1,
        batchSize: 1,
        confidenceLevel: 0.95,
        minimumMeanImprovement: 0,
        maximumCellRegression: 1,
      },
    };
    const record = await cyberpunkBotLabAdapter.runMatch({
      scheduledMatch: {
        blockId: "block-0",
        pairId: "authored-overwatch-recharge-control-mirror",
        legId: "a-seat-1",
        seed: "authored-smoke-1",
        p1Controller: "candidate",
        p2Controller: "baseline",
        p1DeckId: "authored-overwatch-recharge-control",
        p2DeckId: "authored-overwatch-recharge-control",
      },
      candidateManifest: manifest,
      baselineStrategyId: "default",
    });

    expect(record.candidateDeckId).toBe("authored-overwatch-recharge-control");
    expect(record.termination).toBe("rules-win");
    expect(record.turnCount).toBeGreaterThan(0);
  }, 240_000);

  /** A small real-shaped linear policy: two observation features, own action space. */
  function learnedPolicySpec(rows?: (slot: number) => [number, number]): Record<string, unknown> {
    const obsSize = 2;
    const numActions = 4096;
    const weights = new Float32Array(numActions * obsSize);
    if (rows) {
      for (let slot = 0; slot < numActions; slot++) {
        const [first, second] = rows(slot);
        weights[slot * 2] = first;
        weights[slot * 2 + 1] = second;
      }
    }
    return {
      weightsBase64: Buffer.from(weights.buffer, weights.byteOffset, weights.byteLength).toString(
        "base64",
      ),
      obsSize,
      hidden: 0,
      numActions,
    };
  }

  function learnedManifest(
    changes: Record<string, unknown>,
    informationPolicy: BotCandidateManifestV1["informationPolicy"] = "public",
  ): BotCandidateManifestV1 {
    return {
      schemaVersion: BOT_CORE_SCHEMA_VERSION,
      game: "cyberpunk",
      candidateId: "learned-toy",
      parentStrategyId: "greedy",
      informationPolicy,
      hypothesis: "Toy linear policy smoke",
      engineRevision: cyberpunkBotLabAdapter.getEngineRevision(),
      cardCatalogHash: cyberpunkBotLabAdapter.getCardCatalogHash(),
      adapterVersion: cyberpunkBotLabAdapter.adapterVersion,
      changes,
      evaluation: {
        suiteId: "promotion",
        seedBase: "learned-smoke",
        minimumBlocks: 1,
        maximumBlocks: 1,
        batchSize: 1,
        confidenceLevel: 0.95,
        minimumMeanImprovement: 0,
        maximumCellRegression: 1,
      },
    };
  }

  const LEARNED_MATCH: BotScheduledMatch = {
    blockId: "block-0",
    pairId: "authored-overwatch-recharge-control-mirror",
    legId: "a-seat-1",
    seed: "learned-smoke-1",
    p1Controller: "candidate",
    p2Controller: "baseline",
    p1DeckId: "authored-overwatch-recharge-control",
    p2DeckId: "authored-overwatch-recharge-control",
  };

  it("gives a learned candidate a descriptor without registering it", () => {
    const manifest = learnedManifest({ learnedPolicy: learnedPolicySpec() });
    const candidate = cyberpunkBotLabAdapter.getCandidateDescriptor(manifest);
    expect(candidate.id).toBe("learned-toy");
    expect(candidate.informationPolicy).toBe("public");
    expect(candidate.label).toContain("(trained)");
    // No weights delivery exists in production, so promote must refuse it.
    expect(candidate.productionEligible).toBe(false);
    // The policy stays out of the registry: registered descriptors are unchanged.
    expect(cyberpunkBotLabAdapter.getStrategyDescriptor("learned-toy")).toBeUndefined();
  });

  it("plays a learned candidate against greedy and replays the same final state", async () => {
    const manifest = learnedManifest({ learnedPolicy: learnedPolicySpec(() => [0, 0]) });
    const record = await cyberpunkBotLabAdapter.runMatch({
      scheduledMatch: LEARNED_MATCH,
      candidateManifest: manifest,
      baselineStrategyId: "greedy",
    });
    expect([
      "rules-win",
      "deck-out",
      "player-concession",
      "repeated-state",
      "max-actions",
    ]).toContain(record.termination);
    expect(record.actionCount).toBeGreaterThan(0);

    const report: BotEvaluationReportV1 = {
      schemaVersion: BOT_CORE_SCHEMA_VERSION,
      manifest,
      manifestHash: stableBotHash(manifest),
      scheduleHash: "unused-by-adapter-replay",
      candidate: cyberpunkBotLabAdapter.getCandidateDescriptor(manifest),
      baseline: cyberpunkBotLabAdapter.getStrategyDescriptor("greedy")!,
      engineRevision: manifest.engineRevision,
      cardCatalogHash: manifest.cardCatalogHash,
      matches: [record],
      summary: {
        blocks: 1,
        matches: 1,
        meanPairedImprovement: 0,
        confidenceInterval: { level: 0.95, lower: 0, upper: 0 },
        terminationCounts: { [record.termination]: 1 } as never,
        hardFailureCount: 0,
        cellRegressions: {},
      },
      verdict: "inconclusive",
      verdictReasons: [],
    };
    const replayed = await cyberpunkBotLabAdapter.replayMatch(record, report);
    expect(replayed).toEqual(record);
    expect(replayed.finalStateHash).toBe(record.finalStateHash);
  }, 240_000);

  it("rejects an invalid learnedPolicy with an error naming the candidate", () => {
    const malformed = learnedManifest({
      learnedPolicy: { weightsBase64: 42, obsSize: 2, hidden: 0, numActions: 16 },
    });
    expect(() => cyberpunkBotLabAdapter.getCandidateDescriptor(malformed)).toThrow(
      /learned-toy must provide a valid changes\.learnedPolicy spec/,
    );
    const mismatched = learnedManifest({
      learnedPolicy: { weightsBase64: "", obsSize: 2, hidden: 0, numActions: 16 },
    });
    expect(() => cyberpunkBotLabAdapter.getCandidateDescriptor(mismatched)).toThrow(
      /learned-toy has an unusable learnedPolicy spec/,
    );
  });

  it("refuses an unregistered candidate labelled with anything but public information", () => {
    // Both decide from the acting player's filtered view; an "oracle" label
    // would hide a cross-policy matchup from the evaluation's forced verdict.
    const learned = learnedManifest({ learnedPolicy: learnedPolicySpec() }, "oracle");
    expect(() => cyberpunkBotLabAdapter.getCandidateDescriptor(learned)).toThrow(
      /Cyberpunk candidate learned-toy decides from public information; declare informationPolicy "public"/,
    );
    const weighted = learnedManifest(
      { greedyWeights: { ...DEFAULT_GREEDY_WEIGHTS } },
      "oracle",
    );
    expect(() => cyberpunkBotLabAdapter.getCandidateDescriptor(weighted)).toThrow(
      /decides from public information/,
    );
  });

  it("still rejects an unregistered candidate with neither weights nor policy", () => {
    expect(() => cyberpunkBotLabAdapter.getCandidateDescriptor(learnedManifest({}))).toThrow(
      /greedyWeights or a valid learnedPolicy spec/,
    );
  });
});
