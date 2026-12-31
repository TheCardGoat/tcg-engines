import {
  currentGrandArchiveArt,
  grandArchivePinnedImage,
  grandArchivePinnedImageAspectRatio,
  type GrandArchiveFrozenArt,
} from "./presentation.ts";
import {
  decodeGrandArchiveCommand,
  GrandArchiveMatchRuntime,
  isGrandArchiveMoveName,
  projectGrandArchiveViewerState,
  projectGrandArchiveViewerLog,
  readGrandArchiveWaitState,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
  type GrandArchiveCommand,
  type GrandArchiveMatchProgram,
  type GrandArchiveViewerPlayer,
  type GrandArchiveViewerState,
  type GrandArchiveViewerZone,
} from "@tcg/grand-archive-engine/simulator";
import { grandArchiveObjectId, grandArchivePlayerId } from "@tcg/grand-archive-engine/runtime";
import type { GrandArchiveZone } from "@tcg/grand-archive-types";
import {
  validateInteractionSubmission,
  type EngineInteractionView,
  type InteractionSubmission,
  type InteractionPreviewRequest,
  type InteractionPreviewResult,
} from "@tcg/protocol";
import { capUndoCheckpoints } from "@tcg/shared/game-engine";
import type {
  AcceptedMoveRecord,
  BotActionOptions,
  BotActionResult,
  DispatchContext,
  DispatchResult,
  EngineLogRecord,
  ServerGameEngine,
} from "@tcg/shared/game-engine";
import {
  chooseGrandArchiveAutomatedAction,
  passOnlyGrandArchiveStrategy,
  resolveGrandArchiveAutomatedActionStrategyOption,
} from "@tcg/grand-archive-engine/automation";
import {
  GRAND_ARCHIVE_PREVIEW_REQUEST_PREFIX,
  grandArchivePreviewView,
  previewGrandArchiveInteraction,
} from "./interaction-preview.ts";
import {
  commandForGrandArchiveSubmission,
  grandArchiveCommandIncarnations,
  projectGrandArchiveInteraction,
} from "./interaction.ts";
import {
  appendGrandArchiveReplayCommand,
  createGrandArchiveReplayJournal,
  exportGrandArchiveReplay,
  fingerprintGrandArchiveValue,
  grandArchiveUndoSnapshot,
  type GrandArchiveReplayV1,
  type GrandArchiveReplayJournalV1,
} from "./replay.ts";
import {
  emptyGrandArchiveUndoState,
  hasGrandArchiveUndoBarrier,
  type GrandArchiveUndoCheckpoint,
  type GrandArchiveUndoState,
} from "./undo.ts";

function projectedZoneObjects(zone: GrandArchiveViewerZone) {
  return zone.visibility === "visible" ? zone.objects : zone.revealedObjects;
}

function projectedZoneCount(zone: GrandArchiveViewerZone): number {
  return zone.visibility === "visible" ? zone.objects.length + zone.hiddenCount : zone.count;
}

function intersectProjectedZones(zones: readonly GrandArchiveViewerZone[]): GrandArchiveViewerZone {
  const first = zones[0];
  if (!first) throw new Error("Grand Archive replay requires every player zone projection");
  const sharedObjects = projectedZoneObjects(first).filter((object) =>
    zones.every((zone) =>
      projectedZoneObjects(zone).some((candidate) => candidate.id === object.id),
    ),
  );
  const count = Math.max(...zones.map(projectedZoneCount));
  return zones.every((zone) => zone.visibility === "visible")
    ? { visibility: "visible", objects: sharedObjects, hiddenCount: count - sharedObjects.length }
    : { visibility: "hidden", count, revealedObjects: sharedObjects };
}

/** Public replay state is the visibility intersection of every player's projection. */
export function intersectGrandArchiveReplayProjections(
  projections: readonly GrandArchiveViewerState[],
  baseViewerId?: string,
): GrandArchiveViewerState {
  const base =
    projections.find((projection) => projection.selfId === baseViewerId) ?? projections[0];
  if (!base) throw new Error("Grand Archive replay requires at least one player");
  return {
    ...base,
    players: base.players.map((basePlayer): GrandArchiveViewerPlayer => {
      const projectedPlayers = projections.map((projection) => {
        const player = projection.players.find((candidate) => candidate.id === basePlayer.id);
        if (!player) throw new Error(`Grand Archive replay cannot project player ${basePlayer.id}`);
        return player;
      });
      const zones: Record<GrandArchiveZone, GrandArchiveViewerZone> = { ...basePlayer.zones };
      for (const zoneId of Object.keys(basePlayer.zones) as GrandArchiveZone[]) {
        zones[zoneId] = intersectProjectedZones(
          projectedPlayers.map((player) => player.zones[zoneId]),
        );
      }
      return { ...basePlayer, zones };
    }),
  };
}

function projectGrandArchivePublicReplayState(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchRuntime["state"],
): GrandArchiveViewerState {
  return intersectGrandArchiveReplayProjections(
    state.turnOrder.map((viewerId) => projectGrandArchiveViewerState(program, state, viewerId)),
    state.turnOrder.find((playerId) => playerId !== state.decision?.playerId),
  );
}

function visibleDefinitionIds(projected: GrandArchiveViewerState): Set<string> {
  return new Set(
    projected.players.flatMap((player) =>
      Object.values(player.zones).flatMap((zone) =>
        (zone.visibility === "visible" ? zone.objects : zone.revealedObjects).flatMap((object) => [
          object.definitionId,
          ...(object.activeDefinitionId ? [object.activeDefinitionId] : []),
        ]),
      ),
    ),
  );
}

function authorizedDecisionCardInstances(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchRuntime["state"],
  viewerId: string,
): {
  readonly definitionIds: Readonly<Record<string, string>>;
  readonly ownerIds: Readonly<Record<string, string>>;
  readonly names: Readonly<Record<string, string>>;
} {
  const decision = state.decision;
  if (!decision || decision.playerId !== grandArchivePlayerId(viewerId)) {
    return { definitionIds: {}, ownerIds: {}, names: {} };
  }
  // The canonical interaction also covers semantic decisions such as Glimpse.
  // Its candidates are already scoped to this viewer and native decision.
  const view = projectGrandArchiveInteraction(
    new GrandArchiveMatchRuntime(program, state),
    viewerId,
  ).view;
  const candidateIds = [
    ...new Set([
      // All viewed faces are authorized for the Glimpse chooser, including cards
      // that enter the form only after selecting an operation.
      ...(decision.kind === "resolve-glimpse" ? decision.cardIds : []),
      ...view.actions.flatMap((action) =>
        action.inputs.flatMap((input) =>
          "candidates" in input
            ? input.candidates.map((candidate) => candidate.entity.instanceId)
            : [],
        ),
      ),
    ]),
  ];
  const candidates = candidateIds.flatMap((candidateId) => {
    const object = state.objects[grandArchiveObjectId(candidateId)];
    return !object || (object.facing === "face-down" && object.zone === "banishment")
      ? []
      : [object];
  });
  const catalogCandidates = candidateIds.filter(
    (id) =>
      !state.objects[grandArchiveObjectId(id)] && program.cardsById[id]?.definitionKind === "card",
  );
  return {
    definitionIds: Object.fromEntries([
      ...candidates.map((object) => [object.id, object.activeDefinitionId ?? object.definitionId]),
      ...catalogCandidates.map((id) => [id, id]),
    ]),
    ownerIds: Object.fromEntries(candidates.map((object) => [object.id, object.ownerId])),
    names: Object.fromEntries(
      candidates.flatMap((object) =>
        object.nameOverride ? [[object.id, object.nameOverride]] : [],
      ),
    ),
  };
}

export class GrandArchiveServerEngine implements ServerGameEngine {
  readonly program: GrandArchiveMatchProgram;
  readonly art: GrandArchiveFrozenArt;
  runtime: GrandArchiveMatchRuntime;
  #replayJournal: GrandArchiveReplayJournalV1;
  #undoState: GrandArchiveUndoState;

  constructor(
    program: GrandArchiveMatchProgram,
    runtime: GrandArchiveMatchRuntime,
    replayJournal: GrandArchiveReplayJournalV1 = createGrandArchiveReplayJournal(
      serializeGrandArchiveMatchSnapshot(runtime.state),
      program.fingerprint,
    ),
    art: GrandArchiveFrozenArt = currentGrandArchiveArt(),
    undoState?: GrandArchiveUndoState,
    readonly admissionPolicyVersion: string | null = null,
  ) {
    this.program = program;
    this.art = art;
    this.runtime = runtime;
    this.#replayJournal = replayJournal;
    this.#undoState =
      undoState ?? emptyGrandArchiveUndoState(serializeGrandArchiveMatchSnapshot(runtime.state));
  }

  getUndoState(): GrandArchiveUndoState {
    return structuredClone(this.#undoState);
  }

  canUndo(actorId: string): boolean {
    const checkpoint = this.#undoState.checkpoints.at(-1);
    return Boolean(
      checkpoint &&
      checkpoint.actorId === actorId &&
      this.runtime.state.status === "playing" &&
      this.runtime.state.turn.playerId === actorId &&
      checkpoint.snapshot.turn.number === this.runtime.state.turn.number,
    );
  }

  canUndoToTurnStart(actorId: string): boolean {
    return (
      this.canUndo(actorId) &&
      this.#undoState.turnStart?.actorId === actorId &&
      this.#undoState.turnStart.snapshot.turn.number === this.runtime.state.turn.number
    );
  }

  #restoreUndo(
    actorId: string,
    context: DispatchContext,
    scope: "last_move" | "turn_start",
  ): DispatchResult {
    const checkpoint =
      scope === "last_move" ? this.#undoState.checkpoints.at(-1) : this.#undoState.turnStart;
    const allowed =
      scope === "last_move" ? this.canUndo(actorId) : this.canUndoToTurnStart(actorId);
    if (!allowed || !checkpoint) {
      return {
        success: false,
        error: "No action is available to undo.",
        errorCode: "undo_unavailable",
        stateID: this.getStateID(),
      };
    }
    const previousStateID = this.getStateID();
    const current = serializeGrandArchiveMatchSnapshot(this.runtime.state);
    const stateVersion = previousStateID + 1;
    const restored = grandArchiveUndoSnapshot(current, checkpoint.snapshot, stateVersion);
    this.runtime = new GrandArchiveMatchRuntime(
      this.program,
      restoreGrandArchiveMatchSnapshot(this.program, restored),
    );
    const restoredTurnStart = checkpoint.stateVersion === this.#undoState.turnStart?.stateVersion;
    if (scope === "turn_start") this.#undoState = emptyGrandArchiveUndoState(restored);
    else {
      this.#undoState.checkpoints.pop();
      if (this.#undoState.checkpoints.length === 0) {
        this.#undoState.turnStart = null;
        this.#undoState.turnStartStateVersion = restoredTurnStart ? stateVersion : null;
      }
    }
    const moveId = scope === "turn_start" ? "undoToTurnStart" : "undo";
    this.#replayJournal = appendGrandArchiveReplayCommand(this.#replayJournal, {
      sequence: this.#replayJournal.commands.length,
      actorId,
      expectedStateVersion: previousStateID,
      resultingStateVersion: stateVersion,
      command: {
        move: moveId,
        checkpointStateVersion: checkpoint.stateVersion,
        checkpointSnapshot: checkpoint.snapshot,
      },
      eventTypes: [],
    });
    const timestamp = Date.now();
    return {
      success: true,
      stateID: stateVersion,
      state: this.runtime.state,
      transition: "move",
      undoable: this.canUndo(actorId),
      acceptedMoveRecord: {
        gameId: context.gameId,
        stateVersion,
        turnNumber: restored.turn.number,
        actorId,
        moveId,
        input: { args: {} },
        processedCommand: { move: moveId },
        timestamp,
        sourceAuthority: context.sourceAuthority,
        transitionType: "undo",
        newStateID: stateVersion,
        undoneStateID: previousStateID,
        restoredCheckpointStateID: checkpoint.stateVersion,
        ...(scope === "last_move" ? { undoneMoveId: checkpoint.moveId } : {}),
      },
      engineLogRecords: [
        {
          gameId: context.gameId,
          stateVersion,
          timestamp,
          sourceAuthority: context.sourceAuthority,
          log: {
            moveType: moveId,
            playerId: actorId,
            timestamp,
            turnNumber: restored.turn.number,
            public: [
              {
                key: "grand-archive.undo",
                defaultMessage:
                  scope === "turn_start" ? "Undid the turn." : "Undid the last action.",
              },
            ],
            privateByPlayerId: {},
          },
        },
      ],
    };
  }

  get replayJournal(): GrandArchiveReplayJournalV1 {
    return this.#replayJournal;
  }
  exportReplay(): GrandArchiveReplayV1 {
    return exportGrandArchiveReplay(
      this.program,
      this.#replayJournal,
      serializeGrandArchiveMatchSnapshot(this.runtime.state),
      { catalog: this.art.catalog, printingIdByObjectId: this.art.printingIdByObjectId },
    );
  }

  dispatch(
    moveType: string,
    actorId: string,
    payload: Record<string, unknown>,
    context: DispatchContext,
  ): DispatchResult {
    if (moveType === "undo") return this.#restoreUndo(actorId, context, "last_move");
    if (moveType === "undoToTurnStart") return this.#restoreUndo(actorId, context, "turn_start");
    if (!isGrandArchiveMoveName(moveType)) {
      return {
        success: false,
        error: `Unknown move: ${moveType}`,
        errorCode: "unknown_move",
        stateID: this.getStateID(),
      };
    }
    const { expectedStateVersion, objectIncarnations, ...commandPayload } = payload;
    if (
      typeof expectedStateVersion !== "number" ||
      !Number.isSafeInteger(expectedStateVersion) ||
      expectedStateVersion < 0
    ) {
      return {
        success: false,
        error: "Grand Archive commands require a non-negative integer expectedStateVersion.",
        errorCode: "invalid_command_payload",
        stateID: this.getStateID(),
      };
    }
    // The envelope guards the current match version. A decision command's
    // stateVersion guards the pending decision and can be an earlier version.
    const command = decodeGrandArchiveCommand(moveType, commandPayload);
    if (!command) {
      return {
        success: false,
        error: "Grand Archive command payload is malformed.",
        errorCode: "invalid_command_payload",
        stateID: this.getStateID(),
      };
    }
    const expectedIncarnations = grandArchiveCommandIncarnations(this.runtime, command);
    if (Object.keys(expectedIncarnations).length > 0) {
      if (
        !objectIncarnations ||
        typeof objectIncarnations !== "object" ||
        Array.isArray(objectIncarnations)
      ) {
        return {
          success: false,
          error: "Object-targeting commands require incarnation guards.",
          errorCode: "missing_object_incarnation",
          stateID: this.getStateID(),
        };
      }
      for (const [objectId, incarnation] of Object.entries(expectedIncarnations)) {
        if ((objectIncarnations as Record<string, unknown>)[objectId] !== incarnation) {
          return {
            success: false,
            error: `Command targets a stale incarnation of ${objectId}.`,
            errorCode: "stale_interaction",
            stateID: this.getStateID(),
          };
        }
      }
    }
    return this.execute(command, actorId, expectedStateVersion, context);
  }

  getStateID(): number {
    return this.runtime.state.stateVersion;
  }
  getState(): unknown {
    return this.runtime.state;
  }

  getViewerState(viewer: { role: "player"; actorId: string }): GrandArchiveViewerState;
  getViewerState(
    viewer: { role: "player"; actorId: string } | { role: "spectator" } | { role: "replay" },
  ): unknown;
  getViewerState(
    viewer: { role: "player"; actorId: string } | { role: "spectator" } | { role: "replay" },
  ): unknown {
    if (viewer.role === "player") {
      return projectGrandArchiveViewerState(
        this.program,
        this.runtime.state,
        grandArchivePlayerId(viewer.actorId),
      );
    }
    if (viewer.role === "replay") {
      return projectGrandArchivePublicReplayState(this.program, this.runtime.state);
    }
    const state = this.runtime.state;
    return {
      schemaVersion: 1,
      stateVersion: state.stateVersion,
      mode: state.mode,
      status: state.status,
      winnerIds: state.winnerIds,
      turn: state.turn,
      players: state.turnOrder.map((id) => ({
        id,
        name: state.players[id]?.name,
        lost: state.players[id]?.lost,
      })),
    };
  }

  getViewerResources(
    viewer: { role: "player"; actorId: string } | { role: "spectator" } | { role: "replay" },
  ) {
    if (viewer.role === "spectator") return { cardsById: {} };
    const projected =
      viewer.role === "player"
        ? projectGrandArchiveViewerState(
            this.program,
            this.runtime.state,
            grandArchivePlayerId(viewer.actorId),
          )
        : projectGrandArchivePublicReplayState(this.program, this.runtime.state);
    const visibleIds = visibleDefinitionIds(projected);
    const authorizedCards =
      viewer.role === "player"
        ? authorizedDecisionCardInstances(this.program, this.runtime.state, viewer.actorId)
        : { definitionIds: {}, ownerIds: {}, names: {} };
    const interactionCommandNamesByActionId =
      viewer.role === "player"
        ? Object.fromEntries(
            projectGrandArchiveInteraction(this.runtime, viewer.actorId).commandNamesByActionId,
          )
        : {};
    if (viewer.role === "player") {
      for (const definitionId of Object.values(authorizedCards.definitionIds)) {
        visibleIds.add(definitionId);
      }
    }
    const cardImageUrls: Record<string, string> = {};
    const cardBoardImageUrls: Record<string, string> = {};
    const cardBoardImageAspectRatios: Record<string, number> = {};
    const cardImageAspectRatios: Record<string, number> = {};
    for (const player of projected.players)
      for (const zone of Object.values(player.zones)) {
        for (const object of projectedZoneObjects(zone)) {
          const image = grandArchivePinnedImage(
            this.art,
            object.activeDefinitionId ?? object.definitionId,
            object.id,
          );
          if (image) cardImageUrls[object.id] = image;
          const board = grandArchivePinnedImage(
            this.art,
            object.activeDefinitionId ?? object.definitionId,
            object.id,
            "board",
          );
          if (board) cardBoardImageUrls[object.id] = board;
          const definition = object.activeDefinitionId ?? object.definitionId;
          const boardRatio = grandArchivePinnedImageAspectRatio(
            this.art,
            definition,
            object.id,
            "board",
          );
          const fullRatio = grandArchivePinnedImageAspectRatio(this.art, definition, object.id);
          if (boardRatio) cardBoardImageAspectRatios[object.id] = boardRatio;
          if (fullRatio) cardImageAspectRatios[object.id] = fullRatio;
        }
      }
    for (const [id, definition] of Object.entries(authorizedCards.definitionIds)) {
      const image = grandArchivePinnedImage(this.art, definition, id);
      if (image) cardImageUrls[id] = image;
      const board = grandArchivePinnedImage(this.art, definition, id, "board");
      if (board) cardBoardImageUrls[id] = board;
      const boardRatio = grandArchivePinnedImageAspectRatio(this.art, definition, id, "board");
      const fullRatio = grandArchivePinnedImageAspectRatio(this.art, definition, id);
      if (boardRatio) cardBoardImageAspectRatios[id] = boardRatio;
      if (fullRatio) cardImageAspectRatios[id] = fullRatio;
    }
    return {
      cardImageUrls,
      cardBoardImageUrls,
      cardBoardImageAspectRatios,
      cardImageAspectRatios,
      cardsById: Object.fromEntries(
        [...visibleIds].flatMap((id) =>
          this.program.cardsById[id] ? [[id, this.program.cardsById[id]]] : [],
        ),
      ),
      authorizedCardDefinitionIds: authorizedCards.definitionIds,
      authorizedCardOwnerIds: authorizedCards.ownerIds,
      authorizedCardNames: authorizedCards.names,
      interactionCommandNamesByActionId,
    };
  }

  getActivePlayerId(): string | undefined {
    const wait = readGrandArchiveWaitState(this.runtime.state);
    return "playerId" in wait
      ? wait.playerId
      : wait.kind === "game-over"
        ? undefined
        : this.runtime.state.turn.playerId;
  }
  getInteractionActorIds(): readonly string[] {
    return this.runtime.state.turnOrder;
  }
  getInteractionView(actorId: string): EngineInteractionView {
    return projectGrandArchiveInteraction(this.runtime, actorId).view;
  }

  /**
   * One automated action for the current active actor. Bot decisions stay in
   * the Grand Archive engine: the strategy registry resolves the requested
   * strategy (unknown ids fall back to the champion-profile default), the
   * engine picks a legal command, and it commits through the same execute
   * path as player moves (replay journal, undo checkpoints, and logs).
   */
  takeAutomatedAction(options: BotActionOptions, context: DispatchContext): BotActionResult {
    const actorId = this.getActivePlayerId();
    if (!actorId) {
      return {
        finalResult: {
          success: false,
          error: "Grand Archive has no active bot actor.",
          errorCode: "MOVE_NOT_AVAILABLE",
          stateID: this.getStateID(),
        },
        blocked: { reason: "no-active-actor" },
      };
    }
    const strategy = resolveGrandArchiveAutomatedActionStrategyOption(options.strategyId);
    const chosen = chooseGrandArchiveAutomatedAction(
      this.program,
      this.runtime.state,
      grandArchivePlayerId(actorId),
      strategy.strategy,
    );
    if (!chosen) {
      return {
        finalResult: {
          success: false,
          error: "The selected Grand Archive strategy could not produce an action.",
          errorCode: "MOVE_NOT_AVAILABLE",
          stateID: this.getStateID(),
        },
        blocked: { reason: "strategy-stuck" },
        strategyId: strategy.id,
      };
    }
    // Legal commands are probe-verified by the engine against this exact state
    // version, so the chosen command is safe to commit synchronously without
    // the untrusted-payload envelope guards that public dispatch applies.
    let executed = chosen;
    let finalResult = this.execute(chosen.command, actorId, chosen.stateVersion, context);
    let fallbackTaken: string | undefined;
    if (!finalResult.success) {
      const fallback = chooseGrandArchiveAutomatedAction(
        this.program,
        this.runtime.state,
        grandArchivePlayerId(actorId),
        passOnlyGrandArchiveStrategy,
      );
      if (fallback && fallback.command.move !== "concede") {
        executed = fallback;
        fallbackTaken = "pass-only";
        finalResult = this.execute(fallback.command, actorId, fallback.stateVersion, context);
      }
    }
    return {
      finalResult,
      strategyId: strategy.id,
      selectedCandidate: { family: executed.command.move },
      ...(fallbackTaken ? { fallbackTaken } : {}),
    };
  }

  previewInteraction(
    actorId: string,
    request: InteractionPreviewRequest,
  ): InteractionPreviewResult {
    return previewGrandArchiveInteraction(this.runtime, actorId, request).result;
  }

  submitInteraction(
    actorId: string,
    submission: InteractionSubmission,
    context: DispatchContext,
  ): DispatchResult {
    if (
      submission.correlationId &&
      this.#replayJournal.acceptedCorrelationIds.includes(submission.correlationId)
    ) {
      return {
        success: false,
        error: "This interaction was already accepted.",
        errorCode: "duplicate_interaction",
        stateID: this.getStateID(),
      };
    }
    // Reject stale drafts before building a potentially expensive action list.
    // No declaration or payment in an old form can be submitted at this version.
    if (submission.stateVersion !== this.getStateID()) {
      return {
        success: false,
        error: "The match changed; refresh the interaction.",
        errorCode: "stale_interaction",
        stateID: this.getStateID(),
      };
    }
    if (
      typeof submission.requestId === "string" &&
      submission.requestId.startsWith(GRAND_ARCHIVE_PREVIEW_REQUEST_PREFIX)
    ) {
      const { result, command } = previewGrandArchiveInteraction(this.runtime, actorId, {
        protocolVersion: submission.protocolVersion,
        stateVersion: submission.stateVersion,
        actionId: submission.actionId,
        values: submission.values,
      });
      if (result.status !== "ready" || !command)
        return {
          success: false,
          error:
            "message" in result && result.message
              ? result.message
              : "Complete the declaration before submitting.",
          errorCode:
            submission.stateVersion !== this.getStateID()
              ? "stale_interaction"
              : "invalid_interaction_submission",
          stateID: this.getStateID(),
        };
      // Validate the exact submitted draft against the recomputed form, including its
      // request identity. Obsolete values are normalized by preview, never silently accepted.
      const validation = validateInteractionSubmission(
        grandArchivePreviewView(actorId, result),
        submission,
      );
      if (!validation.ok)
        return {
          success: false,
          error: validation.error,
          errorCode: validation.issues.some(
            (issue) => issue.code === "stale_state" || issue.code === "stale_request",
          )
            ? "stale_interaction"
            : "invalid_interaction_submission",
          stateID: this.getStateID(),
        };
      return this.execute(
        command,
        actorId,
        submission.stateVersion,
        context,
        undefined,
        submission.correlationId,
      );
    }
    const view = this.getInteractionView(actorId);
    const validation = validateInteractionSubmission(view, submission);
    if (!validation.ok) {
      return {
        success: false,
        error: validation.error,
        errorCode: validation.issues.some(
          (issue) => issue.code === "stale_state" || issue.code === "stale_request",
        )
          ? "stale_interaction"
          : "invalid_interaction_submission",
        stateID: this.getStateID(),
      };
    }
    const legal = commandForGrandArchiveSubmission(this.runtime, actorId, submission);
    if (!legal || legal.stateVersion !== submission.stateVersion) {
      return {
        success: false,
        error: "The selected Grand Archive action is no longer legal.",
        errorCode: "stale_interaction",
        stateID: this.getStateID(),
      };
    }
    return this.execute(
      legal.command,
      actorId,
      submission.stateVersion,
      context,
      undefined,
      submission.correlationId,
    );
  }

  hasGameEnded(): boolean {
    return this.runtime.state.status === "finished";
  }
  getGameEndResult(): { winnerId?: string; reason?: string } | undefined {
    if (!this.hasGameEnded()) return undefined;
    const winnerId =
      this.runtime.state.winnerIds.length === 1 ? this.runtime.state.winnerIds[0] : undefined;
    return {
      ...(winnerId ? { winnerId } : {}),
      reason: winnerId ? "Grand Archive game outcome" : "draw",
    };
  }
  forfeit(winnerId: string, reason: string, context: DispatchContext): DispatchResult {
    const loserId = this.runtime.state.turnOrder.find((id) => id !== winnerId);
    if (!loserId || !this.runtime.state.players[grandArchivePlayerId(winnerId)]) {
      return {
        success: false,
        error: "Forfeit winner is not seated.",
        errorCode: "invalid_forfeit_winner",
        stateID: this.getStateID(),
      };
    }
    return this.execute({ move: "concede" }, loserId, this.getStateID(), context, reason);
  }

  private execute(
    command: GrandArchiveCommand,
    actorId: string,
    expectedStateVersion: number,
    context: DispatchContext,
    reason?: string,
    correlationId?: string,
  ): DispatchResult {
    const before = serializeGrandArchiveMatchSnapshot(this.runtime.state);
    const transition = this.runtime.execute(command, {
      playerId: grandArchivePlayerId(actorId),
      expectedStateVersion,
    });
    if (!transition.ok) {
      return {
        success: false,
        error: transition.message,
        errorCode: transition.code === "stale-state" ? "stale_interaction" : transition.code,
        stateID: transition.state.stateVersion,
      };
    }
    const after = serializeGrandArchiveMatchSnapshot(transition.state);
    if (
      hasGrandArchiveUndoBarrier(
        before,
        after,
        transition.events.map((event) => event.type),
        actorId,
      )
    ) {
      this.#undoState = emptyGrandArchiveUndoState(
        after,
        before.turn.number !== after.turn.number || before.status === "pregame",
      );
    } else {
      const checkpoint: GrandArchiveUndoCheckpoint = {
        actorId,
        moveId: command.move,
        stateVersion: before.stateVersion,
        snapshot: before,
      };
      if (
        this.#undoState.turnStartStateVersion === before.stateVersion &&
        !this.#undoState.turnStart
      ) {
        this.#undoState.turnStart = checkpoint;
      }
      this.#undoState.checkpoints = capUndoCheckpoints([
        ...this.#undoState.checkpoints,
        checkpoint,
      ]);
    }
    const timestamp = Date.now();
    this.#replayJournal = appendGrandArchiveReplayCommand(this.#replayJournal, {
      sequence: this.#replayJournal.commands.length,
      actorId,
      expectedStateVersion,
      resultingStateVersion: transition.state.stateVersion,
      command,
      eventTypes: transition.events.map((event) => event.type),
      ...(correlationId ? { correlationId } : {}),
    });
    const safeCommand = { move: command.move };
    const acceptedMoveRecord: AcceptedMoveRecord = {
      gameId: context.gameId,
      stateVersion: transition.state.stateVersion,
      turnNumber: transition.state.turn.number,
      actorId,
      moveId: command.move,
      input: { stateVersion: expectedStateVersion },
      processedCommand: safeCommand,
      timestamp,
      sourceAuthority: context.sourceAuthority,
      newStateID: transition.state.stateVersion,
      transitionType: "move",
    };
    const projectedLogs = Object.fromEntries(
      transition.state.turnOrder.map((playerId) => [
        playerId,
        projectGrandArchiveViewerLog(this.program, transition.state, playerId, transition.events),
      ]),
    );
    const firstPlayerLogs = projectedLogs[transition.state.turnOrder[0]!] ?? [];
    const publicLogs = firstPlayerLogs.filter((message) => {
      const fingerprint = fingerprintGrandArchiveValue(message);
      return transition.state.turnOrder
        .slice(1)
        .every((playerId) =>
          projectedLogs[playerId]?.some(
            (candidate) => fingerprintGrandArchiveValue(candidate) === fingerprint,
          ),
        );
    });
    const publicFingerprints = new Set(publicLogs.map(fingerprintGrandArchiveValue));
    const privateByPlayerId = Object.fromEntries(
      Object.entries(projectedLogs).map(([playerId, messages]) => [
        playerId,
        messages.filter(
          (message) => !publicFingerprints.has(fingerprintGrandArchiveValue(message)),
        ),
      ]),
    );
    const engineLogRecords: EngineLogRecord[] = [
      {
        gameId: context.gameId,
        stateVersion: transition.state.stateVersion,
        timestamp,
        sourceAuthority: context.sourceAuthority,
        log: {
          moveType: command.move,
          playerId: actorId,
          timestamp,
          turnNumber: transition.state.turn.number,
          public: publicLogs,
          privateByPlayerId,
        },
      },
    ];
    return {
      success: true,
      stateID: transition.state.stateVersion,
      state: transition.state,
      transition: "move",
      undoable: this.canUndo(actorId),
      acceptedMoveRecord,
      engineLogRecords,
      processedCommand: { ...safeCommand, ...(reason ? { reason } : {}) },
    };
  }
}
