import { describe, expect, test, vi } from "vite-plus/test";
import {
  AIPlayer,
  CyberpunkTestEngine,
  LocalEngine,
  P1,
  P2,
  createTestMatchState,
  createMockUnit,
  firstLegalStrategy,
  greedyStrategy,
  type ActiveEffect,
  type AvailableMove,
  type CardRef,
  type MatchState,
} from "@tcg/cyberpunk-engine";
import {
  welcomeToNightCityRetailCorporateSurveillance,
  welcomeToNightCityRetailFloorIt,
  welcomeToNightCityRetailIndustrialAssembly,
  welcomeToNightCityRetailRebootOptics,
  welcomeToNightCityRetailAfterpartyAtLizzieS,
  welcomeToNightCityRetailCarnageAtTheColosseum,
  welcomeToNightCityRetailCyberpsychosis,
  welcomeToNightCityRetailPeaceOffering,
} from "@tcg/cyberpunk-cards";
import { CyberpunkServerEngine } from "./cyberpunk-server-engine.ts";

const PROGRAM_HEAVY_HAND = [
  welcomeToNightCityRetailCorporateSurveillance,
  welcomeToNightCityRetailFloorIt,
  welcomeToNightCityRetailIndustrialAssembly,
  welcomeToNightCityRetailRebootOptics,
  welcomeToNightCityRetailAfterpartyAtLizzieS,
  welcomeToNightCityRetailCarnageAtTheColosseum,
  welcomeToNightCityRetailCyberpsychosis,
  welcomeToNightCityRetailPeaceOffering,
] satisfies CardRef[];

function createProgramHeavyNoTargetFixture(): CyberpunkTestEngine {
  return CyberpunkTestEngine.createWithFixture(
    {
      field: [],
      gigArea: [],
    },
    {
      hand: PROGRAM_HEAVY_HAND,
      field: [],
      gigArea: [{ dieType: "d4", faceValue: 1 }],
      eddies: 12,
    },
    {
      activePlayerId: P2,
      seed: "program-heavy-no-target-engine-repro",
    },
  );
}

function createProgramHeavyNoTargetState(): MatchState {
  return createTestMatchState(
    {
      field: [],
      gigArea: [],
    },
    {
      hand: PROGRAM_HEAVY_HAND,
      field: [],
      gigArea: [{ dieType: "d4", faceValue: 1 }],
      eddies: 12,
    },
    {
      activePlayerId: P2,
      seed: "program-heavy-no-target-server-adapter-repro",
    },
  );
}

function createUnsafeDefaultAttackState(): MatchState {
  const attacker = createMockUnit({ id: "adapter-default-attacker", power: 2 });
  const defender = createMockUnit({ id: "adapter-default-defender", power: 5 });
  const engine = CyberpunkTestEngine.createWithFixture(
    { field: [{ card: attacker, spent: false, hasLag: true }] },
    { field: [{ card: defender, spent: true }] },
    { seed: "adapter-default-unsafe-attack" },
  );

  const attackerId = engine.findCardId(attacker, "field", P1);
  const effect: ActiveEffect = {
    id: "adapter-default-unit-only",
    sourceCardId: attackerId,
    targetCardId: attackerId,
    kind: "grantRule",
    rule: "canAttackOnPlayedTurnAgainstUnits",
    duration: "turn",
    origin: "imperative",
    abilityIndex: 0,
  };
  engine.judgeAddActiveEffect(effect, { as: P1 });

  return engine.getState();
}

function getPlayCardCandidates(engine: CyberpunkTestEngine): string[] {
  const playCard = engine
    .getPrompt(P2)
    .availableMoves.find((move): move is AvailableMove & { moveId: "playCard" } => {
      return move.moveId === "playCard";
    });
  expect(playCard).toBeDefined();
  expect(playCard!.inputSpec.type).toBe("playCard");
  if (playCard!.inputSpec.type !== "playCard") return [];
  return playCard!.inputSpec.candidates.map((candidate) => candidate.cardId);
}

function expectProgramInZone(
  engine: CyberpunkTestEngine,
  zone: "hand" | "trash",
  cardId: string,
): void {
  expect(engine.getCardsInZone(zone, P2).some((card) => card.definitionId === cardId)).toBe(true);
}

describe("engine strategy program-heavy no-target bot reproduction", () => {
  test("firstLegalStrategy selects an affordable Program with no target and discards it", () => {
    const engine = createProgramHeavyNoTargetFixture();
    const candidateIds = getPlayCardCandidates(engine);

    expect(candidateIds).toHaveLength(PROGRAM_HEAVY_HAND.length);
    expect(candidateIds.map((id) => engine.getState().G.cardIndex[id]!.definitionId)).toContain(
      welcomeToNightCityRetailCorporateSurveillance.id,
    );

    const bot = new AIPlayer(engine.getLocalEngine(), P2, firstLegalStrategy, {
      rngSeed: "program-heavy-first-legal",
    });
    const result = bot.step();

    expect(result.kind).toBe("acted");
    if (result.kind !== "acted") return;
    expect(result.result.success).toBe(true);
    if (!result.result.success) return;
    expect(result.decision).toMatchObject({
      kind: "command",
      move: "playCard",
    });

    expectProgramInZone(engine, "trash", welcomeToNightCityRetailCorporateSurveillance.id);
    expect(engine.getState().G.turnMetadata.pendingChoice).toBeUndefined();
  });

  test("greedyStrategy selects the highest-cost no-target Program and discards it", () => {
    const engine = createProgramHeavyNoTargetFixture();
    const candidateIds = getPlayCardCandidates(engine);

    expect(candidateIds.map((id) => engine.getState().G.cardIndex[id]!.definitionId)).toContain(
      welcomeToNightCityRetailCarnageAtTheColosseum.id,
    );

    const bot = new AIPlayer(engine.getLocalEngine(), P2, greedyStrategy, {
      rngSeed: "program-heavy-greedy",
    });
    const result = bot.step();

    expect(result.kind).toBe("acted");
    if (result.kind !== "acted") return;
    expect(result.result.success).toBe(true);
    if (!result.result.success) return;
    expect(result.decision).toMatchObject({
      kind: "command",
      move: "playCard",
    });

    expectProgramInZone(engine, "trash", welcomeToNightCityRetailCarnageAtTheColosseum.id);
    expectProgramInZone(engine, "hand", welcomeToNightCityRetailCorporateSurveillance.id);
    expect(engine.getState().G.turnMetadata.pendingChoice).toBeUndefined();
  });
});

describe("server adapter automated action strategy dispatch", () => {
  test("server-authoritative forfeit commits the supplied automation reason", () => {
    const serverEngine = new CyberpunkServerEngine(
      new LocalEngine(createProgramHeavyNoTargetState()),
    );

    const result = serverEngine.forfeit("p1", "automation-concession", {
      gameId: "program-heavy-forfeit",
      sourceAuthority: "server",
    });

    expect(result.success).toBe(true);
    if (!result.success) return;
    const state = result.state as MatchState;
    expect(state.G.gameEnded).toBe(true);
    expect(state.G.winnerId).toBe("p1");
    expect(state.G.winReason).toBe("automation-concession");
    expect(result.acceptedMoveRecord?.moveId).toBe("forfeitGame");
    expect(result.patches).toContainEqual({
      op: "replace",
      path: ["G", "winReason"],
      value: "automation-concession",
    });
    expect(serverEngine.getGameEndResult()).toEqual({
      winnerId: "p1",
      reason: "automation-concession",
    });
  });

  test("tactical decisions expose bounded public search diagnostics", () => {
    const serverEngine = new CyberpunkServerEngine(
      new LocalEngine(createProgramHeavyNoTargetState()),
    );

    const result = serverEngine.takeAutomatedAction(
      { strategyId: "tactical" },
      { gameId: "program-heavy-tactical", sourceAuthority: "server" },
    );

    expect(result.finalResult.success).toBe(true);
    expect(result.strategyId).toBe("tactical");
    expect(result.decisionDiagnostics).toMatchObject({
      kind: "search",
      strategyId: "tactical",
    });
    expect(result.decisionDiagnostics?.candidateCount).toBeGreaterThan(1);
    expect(result.decisionDiagnostics?.nodesEvaluated).toBeGreaterThan(0);
    expect(result.decisionDiagnostics?.depthReached).toBeGreaterThanOrEqual(0);
  });

  test("the default compatibility id resolves to Expert", () => {
    const serverEngine = new CyberpunkServerEngine(
      new LocalEngine(createProgramHeavyNoTargetState()),
    );

    const result = serverEngine.takeAutomatedAction(
      { strategyId: "default" },
      { gameId: "program-heavy-default", sourceAuthority: "server" },
    );

    expect(result.finalResult.success).toBe(true);
    expect(result.strategyId).toBe("expert-oracle");
    expect(result.decisionDiagnostics?.strategyId).toBe("expert-oracle");
  }, 30_000);

  test("takeAutomatedAction uses the requested engine strategy to choose Program args", () => {
    const state = createProgramHeavyNoTargetState();
    const serverEngine = new CyberpunkServerEngine(new LocalEngine(state));
    const prompt = serverEngine.engine.getPrompt(P2);
    const playCard = prompt.availableMoves.find((move) => move.moveId === "playCard");

    expect(playCard?.inputSpec.type).toBe("playCard");
    if (!playCard || playCard.inputSpec.type !== "playCard") return;
    expect(playCard.inputSpec.candidates).toHaveLength(PROGRAM_HEAVY_HAND.length);
    expect(
      playCard.inputSpec.candidates.map(
        (candidate) => serverEngine.engine.getState().G.cardIndex[candidate.cardId]!.definitionId,
      ),
    ).toContain(welcomeToNightCityRetailCorporateSurveillance.id);

    const result = serverEngine.takeAutomatedAction(
      { strategyId: "greedy" },
      { gameId: "program-heavy-no-target", sourceAuthority: "server" },
    );

    expect(result.finalResult.success).toBe(true);
    if (!result.finalResult.success) return;
    expect(result.finalResult.acceptedMoveRecord?.moveId).toBe("playCard");
    expect(result.selectedCandidate?.family).toBe("playCard");
    expect(
      serverEngine
        .getRawState()
        .G.players[P2 as string]!.zones.trash.some(
          (cardId) =>
            serverEngine.getRawState().G.cardIndex[cardId as string]?.definitionId ===
            welcomeToNightCityRetailCarnageAtTheColosseum.id,
        ),
    ).toBe(true);
  });

  test("missing strategyId resolves to the default strategy and avoids losing Unit fights", () => {
    const local = new LocalEngine(createUnsafeDefaultAttackState());
    const serverEngine = new CyberpunkServerEngine(local);
    expect(local.getEffectiveActivePlayerId()).toBe(P1);
    const moves = local.getPrompt(P1).availableMoves.map((move) => move.moveId);
    expect(moves).toContain("attackUnit");
    expect(moves).not.toContain("attackRival");

    const result = serverEngine.takeAutomatedAction(
      {},
      { gameId: "default-unsafe-attack", sourceAuthority: "server" },
    );

    expect(result.finalResult.success).toBe(true);
    if (!result.finalResult.success) return;
    expect(result.strategyId).toBe("expert-oracle");
    expect(result.finalResult.acceptedMoveRecord?.moveId).toBe("callLegend");
    expect(result.selectedCandidate?.family).toBe("callLegend");
  });

  test("recovers when a stale prompt advertises an unavailable ability", () => {
    const local = new LocalEngine(createProgramHeavyNoTargetState());
    const serverEngine = new CyberpunkServerEngine(local);
    const authoritativePrompt = local.getPrompt(P2);
    const sourceCardId = local.getState().G.players[P2 as string]!.zones.hand[0]!;
    vi.spyOn(local, "getPrompt").mockImplementationOnce(() => ({
      ...authoritativePrompt,
      availableMoves: [
        {
          moveId: "activateAbility",
          inputSpec: {
            type: "selectAbility",
            candidates: [
              {
                cardId: sourceCardId as string,
                abilityIndex: 0,
                eddieCost: 0,
                spendsCard: false,
                effectHints: ["stealGig", "defeat"],
              },
            ],
          },
        },
      ],
    }));

    const result = serverEngine.takeAutomatedAction(
      { strategyId: "greedy" },
      { gameId: "stale-alt-ability", sourceAuthority: "server" },
    );

    expect(result.finalResult.success).toBe(true);
    expect(result.fallbackTaken).toBe("automation-recovery:passPhase");
    expect(result.selectedCandidate?.family).toBe("passPhase");
    expect(serverEngine.getActivePlayerId()).toBe(P1);
  });

  test("uses an engine board correction when no normal exit is available", () => {
    const local = new LocalEngine(createProgramHeavyNoTargetState());
    const serverEngine = new CyberpunkServerEngine(local);
    vi.spyOn(local, "getPrompt").mockReturnValue({
      status: "action",
      availableMoves: [],
      choice: null,
    });

    const result = serverEngine.takeAutomatedAction(
      { strategyId: "greedy" },
      { gameId: "blocked-bot-board-correction", sourceAuthority: "server" },
    );

    expect(result.finalResult.success).toBe(true);
    expect(result.fallbackTaken).toBe("automation-recovery:manualForcePassTurn");
    expect(result.selectedCandidate?.family).toBe("manualForcePassTurn");
    expect(serverEngine.getActivePlayerId()).toBe(P1);
  });
});
