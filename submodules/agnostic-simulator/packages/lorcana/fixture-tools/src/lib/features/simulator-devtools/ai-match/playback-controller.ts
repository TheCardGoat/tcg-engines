import {
  type AcceptedMoveRecord,
  type AutomatedActionExecutionResult,
  type AutomatedActionStrategyOption,
  type AutomatedActionTraceSink,
  type DeepReadonly,
  type EngineMoveHistoryEntry,
  type EngineLogRecord,
  type LorcanaMatchState,
  type LorcanaServer,
  type PlayerId,
} from "@tcg/lorcana-engine";
import { LorcanaMultiplayerSimulatorAdapter } from "../harness/index.js";
import type {
  LorcanaPlayerSide,
  LorcanaSimulatorView,
  MoveLogEntrySnapshot,
  SimulatorSerializedObject,
} from "@/features/simulator/model/contracts.js";
import { isLorcanaSimulatorMoveId } from "@/features/simulator/model/contracts.js";
import { formatEventLogBody } from "@/features/simulator/model/event-log-formatting.js";
export interface AutomatedMatchPlaybackServer {
  concede(playerId: PlayerId): { error?: string; success: boolean };
  enumerateAutomatedActionsForCurrentActor(args?: {
    strategy?: AutomatedActionStrategyOption["strategy"];
  }): { actorId?: PlayerId };
  getActivePlayer(): PlayerId | undefined;
  getCurrentActorId(): PlayerId | undefined;
  getCurrentPhase(): string | undefined;
  getCurrentStep(): string | null | undefined;
  getGameSegment(): string | undefined;
  getMoveHistory(limit?: number): EngineMoveHistoryEntry[];
  getMoveLogHistory(): import("@tcg/lorcana-engine").MoveLog[];
  getState(): DeepReadonly<LorcanaMatchState>;
  getStateID(): number;
  getTurnNumber(): number;
  getWinner(): PlayerId | undefined;
  resolveAutomatedActionStrategyForPlayer(
    strategyId: string,
    playerId: PlayerId,
  ): AutomatedActionStrategyOption | undefined;
  takeAutomatedActionForCurrentActor(args: {
    strategy: AutomatedActionStrategyOption["strategy"];
    traceSink?: AutomatedActionTraceSink;
  }): AutomatedActionExecutionResult;
}

export interface AutomatedMatchPlaybackSession<
  TEngine = LorcanaServer,
  TReadModel = AutomatedMatchPlaybackReadModel,
> {
  dispose(): void;
  engine: TEngine;
  readModel: TReadModel;
  server: AutomatedMatchPlaybackServer;
}

function normalizePersistedMoveParams(
  input?: AcceptedMoveRecord["input"],
): SimulatorSerializedObject | undefined {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return undefined;
  }

  const args = "args" in input ? input.args : undefined;
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    return undefined;
  }

  return args as SimulatorSerializedObject;
}

// Legacy helpers removed — EngineLogRecord now uses .log: MoveLog directly

export function createPersistedMoveLogEntries(args: {
  acceptedMoves: AcceptedMoveRecord[];
  engineLogs: EngineLogRecord[];
  resolveActorSide?: (actorId: string) => LorcanaPlayerSide | undefined;
}): MoveLogEntrySnapshot[] {
  const { acceptedMoves, engineLogs, resolveActorSide } = args;

  return acceptedMoves.flatMap((acceptedMove, index) => {
    if (!isLorcanaSimulatorMoveId(acceptedMove.moveId)) {
      return [];
    }

    // Each EngineLogRecord now contains a single MoveLog.
    // Correlate by stateVersion.
    const matchingLog = engineLogs.find(
      (record) => record.stateVersion === acceptedMove.stateVersion,
    );

    const entry: MoveLogEntrySnapshot = {
      actorSide: resolveActorSide?.(acceptedMove.actorId),
      id: `persisted-${acceptedMove.stateVersion}-${index}-${acceptedMove.moveId}`,
      moveId: acceptedMove.moveId,
      playerId: acceptedMove.actorId,
      params: normalizePersistedMoveParams(acceptedMove.input),
      timestamp: acceptedMove.timestamp,
      title: "",
      turnNumber: acceptedMove.turnNumber,
      typedLogEntry: matchingLog?.log as MoveLogEntrySnapshot["typedLogEntry"],
    };

    const presentation = formatEventLogBody(entry);
    return [
      {
        ...entry,
        title: presentation.text,
      },
    ];
  });
}

export class AutomatedMatchPlaybackReadModel extends LorcanaMultiplayerSimulatorAdapter {
  #listeners = new Set<(stateID: number) => void>();
  #manualRevision = 0;
  #syntheticEntries: MoveLogEntrySnapshot[] = [];

  override getMoveLog(
    limit = 50,
    view: LorcanaSimulatorView = "authoritative",
  ): MoveLogEntrySnapshot[] {
    const entries = [...super.getMoveLog(limit, view), ...this.#syntheticEntries].sort(
      (left, right) => {
        if (left.turnNumber !== right.turnNumber) {
          return left.turnNumber - right.turnNumber;
        }

        if (left.timestamp !== right.timestamp) {
          return left.timestamp - right.timestamp;
        }

        return left.id.localeCompare(right.id);
      },
    );
    return limit > 0 ? entries.slice(-limit) : entries;
  }

  override getStateID(): number {
    return super.getStateID() * 1_000 + this.#manualRevision;
  }

  pushSyntheticMoveEntry(entry: MoveLogEntrySnapshot): void {
    this.#syntheticEntries = [...this.#syntheticEntries, entry];
    this.#notifySyntheticListeners();
  }

  pushSyntheticMoveEntries(entries: MoveLogEntrySnapshot[]): void {
    if (entries.length === 0) {
      return;
    }

    this.#syntheticEntries = [...this.#syntheticEntries, ...entries];
    this.#notifySyntheticListeners();
  }

  override subscribeStateUpdates(handler: (stateID: number) => void): () => void {
    this.#listeners.add(handler);
    const unsubscribe = super.subscribeStateUpdates(handler);

    return () => {
      this.#listeners.delete(handler);
      unsubscribe();
    };
  }

  #notifySyntheticListeners(): void {
    this.#manualRevision = (this.#manualRevision + 1) % 1_000;
    const stateID = this.getStateID();
    for (const listener of this.#listeners) {
      listener(stateID);
    }
  }
}
