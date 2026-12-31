import {
  computeAutomatedActionStateFingerprint,
  createPlayerId,
  getSafeAutomatedActionStrategyOption,
  type AutomatedActionStrategyOption,
  type AutomatedActionExecutionResult,
  type AutomatedActionTraceSink,
  type PlayerId,
} from "@tcg/lorcana-engine";
import { LorcanaMultiplayerTestEngine } from "@tcg/lorcana-engine/testing";
import {
  createRepeatedStateDeadlockTracker,
  resolveRepeatedStateDeadlockByConceding,
} from "./automation-deadlock";
import { createAutomatedMatchFixture } from "./fixture";
import type {
  AutomatedMatchConfig,
  AutomatedMatchPlaybackState,
  AutomatedMatchStatusSnapshot,
} from "./types";
const PLAYER_ONE_ID = createPlayerId("player_one");
const PLAYER_TWO_ID = createPlayerId("player_two");

export class AutomatedMatchPlaybackController {
  #actionCount = 0;
  #listeners = new Set<() => void>();
  #playbackState: AutomatedMatchPlaybackState = { mode: "idle", speedMs: 800 };
  #repeatTracker = createRepeatedStateDeadlockTracker();
  #timer: ReturnType<typeof setTimeout> | null = null;
  #timerRevision = 0;
  #playerOneStrategyOption: AutomatedActionStrategyOption;
  #playerTwoStrategyOption: AutomatedActionStrategyOption;
  static async create(config: AutomatedMatchConfig) {
    const fixture = await createAutomatedMatchFixture(config);
    const engine = LorcanaMultiplayerTestEngine.createWithFixture(
      fixture.playerOne,
      fixture.playerTwo,
      {
        capturePatches: false,
        seed: fixture.seed,
        skipPreGame: false,
        includeSpectator: true,
        validateSync: false,
      },
    );
    return new AutomatedMatchPlaybackController(config, engine);
  }

  private constructor(
    readonly config: AutomatedMatchConfig,
    readonly engine: LorcanaMultiplayerTestEngine,
  ) {
    const server = engine.asServer();
    this.#playerOneStrategyOption =
      server.resolveAutomatedActionStrategyForPlayer(config.playerOneStrategyId, PLAYER_ONE_ID) ??
      getSafeAutomatedActionStrategyOption(config.playerOneStrategyId);
    this.#playerTwoStrategyOption =
      server.resolveAutomatedActionStrategyForPlayer(config.playerTwoStrategyId, PLAYER_TWO_ID) ??
      getSafeAutomatedActionStrategyOption(config.playerTwoStrategyId);
    this.#syncTerminalState();
  }
  dispose() {
    this.#clearTimer();
    this.#listeners.clear();
    void this.engine.dispose();
  }
  getPlaybackState() {
    return this.#playbackState;
  }
  getStatusSnapshot(): AutomatedMatchStatusSnapshot {
    return {
      actionsExecuted: this.#actionCount,
      gameSegment: this.engine.asServer().getGameSegment(),
      phase: this.engine.asServer().getCurrentPhase(),
      priorityPlayer: this.engine.asServer().getActivePlayer(),
      step: this.engine.asServer().getCurrentStep(),
      turnNumber: this.engine.asServer().getTurnNumber(),
      winner: this.engine.asServer().getWinner(),
    };
  }

  play(): void {
    if (this.#playbackState.mode === "complete" || this.#playbackState.mode === "error") {
      return;
    }

    this.#setPlaybackState({
      ...this.#playbackState,
      mode: "running",
    });
    this.#scheduleNextStep();
  }

  pause(): void {
    if (this.#playbackState.mode !== "running") {
      return;
    }

    this.#clearTimer();
    this.#setPlaybackState({
      ...this.#playbackState,
      mode: "paused",
    });
  }

  setSpeed(speedMs: number): void {
    this.#setPlaybackState({
      ...this.#playbackState,
      speedMs,
    });

    if (this.#playbackState.mode === "running") {
      this.#clearTimer();
      this.#scheduleNextStep();
    }
  }

  step(): AutomatedActionExecutionResult | undefined {
    if (this.#playbackState.mode === "running") {
      return undefined;
    }

    return this.#executeStep();
  }

  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  getResolvedStrategyOption(playerId: PlayerId): AutomatedActionStrategyOption | undefined {
    return this.#resolveStrategyOptionForActor(playerId);
  }

  #resolveStrategyOptionForActor(
    actorId: PlayerId | undefined,
  ): AutomatedActionStrategyOption | undefined {
    if (actorId === "player_one") {
      return this.#playerOneStrategyOption;
    }

    if (actorId === "player_two") {
      return this.#playerTwoStrategyOption;
    }

    return undefined;
  }

  #clearTimer(): void {
    this.#timerRevision += 1;

    if (this.#timer === null) {
      return;
    }

    clearTimeout(this.#timer);
    this.#timer = null;
  }

  #executeStep(): AutomatedActionExecutionResult | undefined {
    const winner = this.engine.asServer().getWinner();
    if (winner) {
      this.#setPlaybackState({
        ...this.#playbackState,
        mode: "complete",
      });
      return undefined;
    }

    let latestTrace = this.#playbackState.lastTrace;
    const traceSink: AutomatedActionTraceSink = {
      push(trace) {
        latestTrace = trace;
      },
    };
    const activePlayer = this.engine.asServer().getActivePlayer();
    const strategyOption = this.#resolveStrategyOptionForActor(activePlayer);
    if (!strategyOption) {
      this.#setPlaybackState({
        error: "Unable to resolve the acting player's automated strategy.",
        lastResult: undefined,
        lastTrace: latestTrace,
        mode: "error",
        speedMs: this.#playbackState.speedMs,
      });
      return undefined;
    }

    const stateFingerprint = computeAutomatedActionStateFingerprint(
      this.engine.asServer().getState(),
    );
    const result = this.engine.asServer().takeAutomatedActionForCurrentActor({
      strategy: strategyOption.strategy,
      traceSink,
    });

    this.#actionCount += 1;

    const observation = this.#repeatTracker.observe({
      actorId: result.actorId,
      stateFingerprint,
    });

    if (!result.finalResult.success) {
      this.#setPlaybackState({
        error: result.finalResult.error ?? "Automated action failed.",
        lastResult: result,
        lastTrace: latestTrace,
        mode: "error",
        speedMs: this.#playbackState.speedMs,
      });
      return result;
    }

    if (result.fallbackTaken === "concede" || this.engine.asServer().getWinner()) {
      const nextWinner = this.engine.asServer().getWinner();
      this.#setPlaybackState({
        error: undefined,
        lastResult: result,
        lastTrace: latestTrace,
        mode: nextWinner ? "complete" : this.#playbackState.mode,
        speedMs: this.#playbackState.speedMs,
      });
      this.#syncTerminalState();
      return result;
    }

    const deadlockResolution = resolveRepeatedStateDeadlockByConceding({
      actorId: result.actorId,
      concede: (actorId) => this.engine.asServer().concede(actorId),
      observation,
    });

    if (deadlockResolution.attempted && !deadlockResolution.conceded) {
      this.#setPlaybackState({
        error:
          deadlockResolution.error ?? "Repeated state detected while both AIs were taking actions.",
        lastResult: result,
        lastTrace: latestTrace,
        mode: "error",
        speedMs: this.#playbackState.speedMs,
      });
      return result;
    }

    const nextWinner = this.engine.asServer().getWinner();
    this.#setPlaybackState({
      error: undefined,
      lastResult: result,
      lastTrace: latestTrace,
      mode: nextWinner ? "complete" : this.#playbackState.mode,
      speedMs: this.#playbackState.speedMs,
    });
    this.#syncTerminalState();

    return result;
  }

  #notify(): void {
    for (const listener of this.#listeners) {
      listener();
    }
  }

  #scheduleNextStep(): void {
    if (this.#playbackState.mode !== "running") {
      return;
    }

    const timerRevision = this.#timerRevision + 1;
    this.#timerRevision = timerRevision;

    this.#timer = setTimeout(() => {
      if (timerRevision !== this.#timerRevision) {
        return;
      }

      this.#timer = null;
      const result = this.#executeStep();
      if (!result) {
        return;
      }

      if (this.#playbackState.mode === "running") {
        this.#scheduleNextStep();
      }
    }, this.#playbackState.speedMs);
  }

  #setPlaybackState(nextState: AutomatedMatchPlaybackState): void {
    this.#playbackState = nextState;
    this.#notify();
  }

  #syncTerminalState(): void {
    if (this.#playbackState.mode === "complete" || this.#playbackState.mode === "error") {
      this.#clearTimer();
      return;
    }

    if (this.engine.asServer().getWinner()) {
      this.#clearTimer();
      this.#setPlaybackState({
        ...this.#playbackState,
        mode: "complete",
      });
    }
  }
}
