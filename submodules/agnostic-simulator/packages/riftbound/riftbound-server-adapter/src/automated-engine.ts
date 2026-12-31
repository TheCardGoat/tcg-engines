import { projectAutomatedBoardData } from "./automated-presentation";
import { standardGameContextSchema } from "./standard-preparation-contract";
import { z } from "zod";
import { evaluateReserveTimeoutDrop } from "@tcg/protocol";
import { advanceReserveClocks, remainingReserveMs } from "@tcg/shared/game-engine";
import type {
  EvaluateOpponentTimeoutInput,
  OpponentTimeoutEvaluation,
} from "@tcg/shared/game-engine";
import { createRiftboundClock, riftboundClockSchema, type RiftboundClock } from "./automated-clock";
import type {
  InteractionPreviewRequest,
  InteractionPreviewResult,
  InteractionSubmission,
} from "@tcg/protocol";
import { riftboundInteractionView, prepareRiftboundInteraction } from "./automated-interactions";
import { createRiftboundCatalogIndex, type RiftboundCatalogIndex } from "@tcg/riftbound-cards";
import { createHash } from "node:crypto";
import {
  canCorrectRiftbound,
  applyAction,
  applyPriorityActions,
  chooseRiftboundHostedCommand,
  createGame,
  firstLegalRiftboundHostedFallback,
  replayLegacyHostedGame,
  resolveRiftboundHostedStrategy,
  type Action,
  type GameConfig,
  type GameState,
  type PlayerId,
  type RecordedAction,
  type RiftboundHostedCommand,
} from "@tcg/riftbound-engine";
import { riftboundConstructedPolicy, type RiftboundCatalog } from "@tcg/riftbound-types";
import type { CardsMaps } from "@tcg/shared/game-adapter";
import type {
  BotActionOptions,
  BotActionResult,
  DispatchContext,
  DispatchResult,
  EngineSnapshot,
  ServerEngineCreateInput,
  ServerEngineRestoreContext,
  ServerGameEngine,
} from "@tcg/shared/game-engine";
import {
  automatedActionSchema,
  automatedPreparationSchema,
  automatedSnapshotSchema,
} from "./automated-codecs";
import { deckFromMaps, executableCardId, validateMapOwnership } from "./automated-decks";

import { RIFTBOUND_AUTOMATED_PROFILE } from "./automated-profile";
export { RIFTBOUND_AUTOMATED_PROFILE } from "./automated-profile";
const SNAPSHOT_SCHEMA_VERSION = 1;
const MAX_ACTIONS = 20_000;
const MAX_SNAPSHOT_BYTES = 4 * 1024 * 1024;

function assertProfile(profile: ServerEngineCreateInput["executionProfile"]): void {
  if (
    profile &&
    (profile.id !== RIFTBOUND_AUTOMATED_PROFILE.id ||
      profile.version !== 1 ||
      profile.authority !== "rules-engine")
  )
    throw new Error("Unsupported Riftbound automated execution profile");
}

/** Stable string seed conversion; no wall clock or unseeded random source. */
function seedNumber(seed: string): number {
  let value = 2166136261;
  for (const char of seed) value = Math.imul(value ^ char.charCodeAt(0), 16777619) >>> 0;
  return value;
}

function stateHash(state: GameState): string {
  return createHash("sha256").update(canonicalJson(state)).digest("hex");
}

function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) =>
    item !== null && typeof item === "object" && !Array.isArray(item)
      ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : item,
  );
}

/** Keep native execution IDs resolvable while retaining the complete registered pool. */
function nativeCardsMaps(
  index: RiftboundCatalogIndex,
  source: CardsMaps,
  config: GameConfig,
  state: GameState,
  seats: readonly [string, string],
): CardsMaps {
  const cardInstances: Record<string, string> = {};
  const owners: Record<string, string[]> = {};
  const instanceSections: Record<string, string> = {};
  const printingIdByInstanceId: Record<string, string> = {};
  const remaining = new Map<string, string[]>();
  const key = (owner: string, section: string, cardId: string) =>
    JSON.stringify([owner, section, cardId]);
  for (const owner of seats) {
    owners[owner] = [];
    for (const instanceId of source.owners[owner]!) {
      const group = key(
        owner,
        source.instanceSections![instanceId]!,
        executableCardId(index, source.cardInstances[instanceId]!),
      );
      remaining.set(group, [...(remaining.get(group) ?? []), instanceId]);
    }
  }
  const add = (owner: string, instanceId: string, section: string, cardId: string) => {
    const sourceId = remaining.get(key(owner, section, cardId))?.shift();
    if (!sourceId) throw new Error("Native Riftbound instance is not in the registered deck");
    if (Object.hasOwn(cardInstances, instanceId))
      throw new Error("Duplicate native Riftbound instance");
    cardInstances[instanceId] = cardId;
    owners[owner]!.push(instanceId);
    instanceSections[instanceId] = section;
    const printing = source.presentation?.printingIdByInstanceId[sourceId];
    if (printing) printingIdByInstanceId[instanceId] = printing;
  };
  for (const [seatIndex, owner] of seats.entries()) {
    const player = seatIndex === 0 ? "p1" : "p2";
    for (const card of Object.values(state.cards).filter((card) => card.owner === player)) {
      const section =
        card.zone === "legend" ? "legend" : card.zone === "runeDeck" ? "rune" : "main";
      add(owner, card.id, section, card.cardId);
    }
    const field = state.battlefields[seatIndex]!;
    const deck = config.players[seatIndex]!;
    for (const [position, cardId] of deck.battlefields.entries())
      add(
        owner,
        cardId === field.cardId ? field.id : `inventory:${player}:battlefield:${position}`,
        "battlefield",
        cardId,
      );
    for (const [position, cardId] of (deck.sideboard ?? []).entries())
      add(owner, `inventory:${player}:side:${position}`, "side", cardId);
  }
  if ([...remaining.values()].some((group) => group.length))
    throw new Error("Registered Riftbound cards were omitted from the runtime pool");
  return {
    cardInstances,
    owners,
    instanceSections,
    deckDeclarationsByOwnerId: structuredClone(source.deckDeclarationsByOwnerId),
    ...(Object.keys(printingIdByInstanceId).length
      ? {
          presentation: {
            printingIdByInstanceId,
            ...(source.presentation?.printingIdBySetupSlotByOwnerId
              ? {
                  printingIdBySetupSlotByOwnerId: structuredClone(
                    source.presentation.printingIdBySetupSlotByOwnerId,
                  ),
                }
              : {}),
          },
        }
      : {}),
  };
}

function createConfig(
  index: RiftboundCatalogIndex,
  input: ServerEngineCreateInput,
): GameConfig & { battlefields: readonly [string, string]; format: "standard" } {
  if (input.gameSlug !== "riftbound") throw new Error("Wrong game for Riftbound automated engine");
  assertProfile(input.executionProfile);
  if (input.formatId && input.formatId !== "standard")
    throw new Error("Unsupported Riftbound format");
  const seats: [string, string] = [input.player1Id, input.player2Id];
  validateMapOwnership(input.cardsMaps, seats);
  if (
    input.participants &&
    (input.participants.length !== 2 || input.participants.some((p, i) => p.actorId !== seats[i]))
  )
    throw new Error("Riftbound participant order does not match seats");
  const standard = standardGameContextSchema.safeParse(input.seriesContext);
  const banList = standard.success
    ? (standard.data.seats[seats[0]]?.banList ?? "2026-09-18")
    : riftboundConstructedPolicy.updatedAt;
  if (standard.success && (standard.data.seats[seats[1]]?.banList ?? "2026-09-18") !== banList)
    throw new Error("Both seats must use the same registration ban list");
  const maps = standard.success
    ? {
        ...input.cardsMaps,
        deckDeclarationsByOwnerId: Object.fromEntries(
          Object.entries(standard.data.seats).map(([id, seat]) => [
            id,
            { chosenChampionId: seat.champion },
          ]),
        ),
      }
    : input.cardsMaps;
  const preparation = standard.success
    ? {
        battlefieldsByOwnerId: Object.fromEntries(
          Object.entries(standard.data.seats).map(([id, seat]) => [id, seat.battlefield]),
        ),
      }
    : automatedPreparationSchema.parse(input.seriesContext);
  if (Object.keys(preparation.battlefieldsByOwnerId).length !== 2)
    throw new Error("Riftbound preparation must contain exactly two battlefield choices");
  const selected = seats.map((id) => {
    const cardId = preparation.battlefieldsByOwnerId[id];
    if (!cardId) throw new Error("Both seated players must select a battlefield before creation");
    return executableCardId(index, cardId);
  });
  if (input.firstPlayerChooserId && !input.firstTurnPlayerId)
    throw new Error("The selected first player is required after the chooser's decision");
  if (input.firstPlayerChooserId && !seats.includes(input.firstPlayerChooserId))
    throw new Error("The first-player chooser is not seated");
  if (input.firstTurnPlayerId && !seats.includes(input.firstTurnPlayerId))
    throw new Error("The selected first player is not seated");
  return {
    players: [
      deckFromMaps(index, maps, seats[0], banList),
      deckFromMaps(index, maps, seats[1], banList),
    ],
    banList,
    battlefields: [selected[0]!, selected[1]!],
    seed: seedNumber(input.seed),
    format: "standard",
    ...(input.firstTurnPlayerId
      ? { firstPlayer: input.firstTurnPlayerId === seats[0] ? "p1" : "p2" }
      : {}),
  };
}

export class RiftboundAutomatedServerEngine implements ServerGameEngine {
  readonly executionProfile = RIFTBOUND_AUTOMATED_PROFILE;
  private state: GameState;
  private clock?: RiftboundClock;
  private terminalReason?: "timeout" | "disconnect";
  private readonly history: RecordedAction[] = [];
  private readonly maps: CardsMaps;
  constructor(
    private readonly config: GameConfig,
    private readonly seats: readonly [string, string],
    sourceMaps: CardsMaps,
    index: RiftboundCatalogIndex,
  ) {
    this.state = createGame(structuredClone(config));
    this.maps = nativeCardsMaps(index, sourceMaps, config, this.state, seats);
  }

  private player(actorId: string): PlayerId | undefined {
    return actorId === this.seats[0] ? "p1" : actorId === this.seats[1] ? "p2" : undefined;
  }
  private actor(player: PlayerId): string {
    return this.seats[player === "p1" ? 0 : 1];
  }
  getStateID(): number {
    return this.history.length;
  }
  getState(): GameState & { ctx?: RiftboundClock } {
    return {
      ...structuredClone(this.state),
      ...(this.clock ? { ctx: structuredClone(this.clock) } : {}),
    };
  }
  setClock(clock: RiftboundClock | undefined, terminalReason?: "timeout" | "disconnect"): void {
    if (
      clock &&
      (Object.keys(clock.clockState).length !== 2 || this.seats.some((id) => !clock.clockState[id]))
    )
      throw new Error("Clock seats do not match runtime seats");
    this.clock = structuredClone(clock);
    this.terminalReason = terminalReason;
  }
  evaluateOpponentTimeout(input: EvaluateOpponentTimeoutInput): OpponentTimeoutEvaluation {
    const player = this.clock?.clockState[input.opponentPlayerId];
    return {
      skip: { allowed: false, reason: "skip_unsupported" },
      drop:
        this.clock && player
          ? evaluateReserveTimeoutDrop({
              nowMs: input.nowMs,
              mode: "chess",
              graceMs: this.clock.timeControl.config.graceMs,
              effectiveReserveMs: remainingReserveMs(player, input.nowMs),
              isActive: player.isOnClock,
              skipSupported: false,
            })
          : { allowed: false, reason: "no_time_control", facts: {} },
    };
  }
  getActivePlayerId(): string | undefined {
    return this.state.winner
      ? undefined
      : this.actor(this.state.prompt?.player ?? this.state.priority);
  }
  hasGameEnded(): boolean {
    return !!this.state.winner;
  }
  getGameEndResult(): { winnerId: string; reason: string } | undefined {
    if (!this.state.winner) return undefined;
    return {
      winnerId: this.actor(this.state.winner),
      reason:
        this.terminalReason ??
        (this.history.at(-1)?.action.type === "concede" ? "concession" : "rules"),
    };
  }
  getViewerState(
    viewer: { role: "player"; actorId: string } | { role: "spectator" } | { role: "replay" },
  ) {
    const player = viewer.role === "player" ? this.player(viewer.actorId) : undefined;
    if (viewer.role === "player" && !player) throw new Error("Viewer is not seated");
    return {
      executionProfile: this.executionProfile,
      ...(this.clock ? { ctx: structuredClone(this.clock) } : {}),
      correctionAvailable: canCorrectRiftbound(this.state),
      stateVersion: this.getStateID(),
      actorIdsByPlayer: { p1: this.seats[0], p2: this.seats[1] },
      ...projectAutomatedBoardData(this.state, player),
    };
  }

  getViewerResources(
    viewer: { role: "player"; actorId: string } | { role: "spectator" } | { role: "replay" },
  ) {
    const view = this.getViewerState(viewer).game;
    const cardInstances: Record<string, string> = {};
    for (const card of [
      ...view.cards,
      ...view.hidden,
      ...Object.values(view.players).flatMap((player) => player.hand ?? []),
      ...(view.choiceCards ?? []),
    ]) {
      if ("id" in card && "cardId" in card) cardInstances[card.id] = card.cardId;
    }
    for (const battlefield of view.battlefields) cardInstances[battlefield.id] = battlefield.cardId;
    const printingIdByInstanceId = Object.fromEntries(
      Object.entries(this.maps.presentation?.printingIdByInstanceId ?? {}).filter(([id]) =>
        Object.hasOwn(cardInstances, id),
      ),
    );
    return { cardInstances, presentation: { printingIdByInstanceId } };
  }

  getInteractionActorIds(): readonly string[] {
    return this.seats;
  }
  getInteractionView(actorId: string) {
    const player = this.player(actorId);
    return player
      ? riftboundInteractionView(this.state, player, actorId, this.getStateID())
      : undefined;
  }
  previewInteraction(
    actorId: string,
    request: InteractionPreviewRequest,
  ): InteractionPreviewResult {
    const player = this.player(actorId);
    if (!player)
      return {
        status: "unavailable",
        stateVersion: this.getStateID(),
        message: "Viewer is not seated",
      };
    return prepareRiftboundInteraction(this.state, player, actorId, this.getStateID(), request)
      .result;
  }
  submitInteraction(
    actorId: string,
    submission: InteractionSubmission,
    context: DispatchContext,
  ): DispatchResult {
    if (context.sourceAuthority !== "server")
      return this.reject("Client-authority actions are not supported", "untrusted_source");
    const player = this.player(actorId);
    if (!player) return this.reject("Actor is not seated", "not_seated");
    const prepared = prepareRiftboundInteraction(
      this.state,
      player,
      actorId,
      this.getStateID(),
      submission,
    );
    if (prepared.result.status !== "ready" || !prepared.actions)
      return this.reject(
        prepared.result.message ?? "Complete the current choice",
        "invalid_interaction",
      );
    if (
      submission.requestId !== prepared.result.action.requestId ||
      prepared.result.ignoredInputIds.length
    )
      return this.reject("Interaction identity or values changed", "invalid_interaction");
    return this.applySequence(player, prepared.actions, context);
  }

  dispatch(
    moveType: string,
    actorId: string,
    payload: Record<string, unknown>,
    context: DispatchContext,
  ): DispatchResult {
    if (context.sourceAuthority !== "server")
      return this.reject("Client-authority actions are not supported", "untrusted_source");
    const player = this.player(actorId);
    if (!player) return this.reject("Actor is not seated", "not_seated");
    if (moveType === "execute_plan") {
      const plan = z
        .strictObject({ actions: z.array(automatedActionSchema).min(1).max(64) })
        .safeParse(payload);
      return plan.success
        ? this.applySequence(player, plan.data.actions, context)
        : this.reject("Invalid action plan", "invalid_action");
    }
    // There is no end_game, state import, counter edit or arbitrary winner command.
    const parsed = automatedActionSchema.safeParse({ ...payload, type: moveType });
    if (!parsed.success) return this.reject("Invalid automated Riftbound action", "invalid_action");
    if (Object.hasOwn(payload, "type") && payload.type !== moveType)
      return this.reject("Action type does not match command", "invalid_action");
    return this.apply(player, parsed.data, context);
  }

  /**
   * One automated action for the current active actor. Bot decisions stay in
   * the Riftbound engine: the hosted expert chooser resolves the requested
   * strategy (unknown ids fall back to the hosted default; the unbounded
   * tournament budget stays opt-in by id), and the chosen command commits
   * through `dispatch`, the same player command path that records retained
   * history, snapshots, accepted move records and clock updates. When the
   * strategy throws or returns nothing, or the dispatch rejects the chosen
   * command, a legal non-concede fallback runs; the bot never concedes and
   * never requests a board correction, so an accepted bot turn always
   * produces a legal command.
   */
  takeAutomatedAction(options: BotActionOptions, context: DispatchContext): BotActionResult {
    const actorId = this.getActivePlayerId();
    if (!actorId) {
      return {
        finalResult: {
          success: false,
          error: "Riftbound has no active bot actor.",
          errorCode: "MOVE_NOT_AVAILABLE",
          stateID: this.getStateID(),
        },
        blocked: { reason: "no-active-actor" },
      };
    }
    const strategy = resolveRiftboundHostedStrategy(options.strategyId);
    const dispatchPlan = (plan: RiftboundHostedCommand): DispatchResult =>
      this.dispatch(
        "execute_plan",
        actorId,
        { actions: structuredClone([...plan.actions]) },
        context,
      );
    let chosen: RiftboundHostedCommand | undefined;
    try {
      chosen = chooseRiftboundHostedCommand(this.state, strategy.options);
    } catch {
      // A strategy failure must never take the hosted turn down with it; the
      // legal fallback below keeps producing moves.
      chosen = undefined;
    }
    let executed: RiftboundHostedCommand;
    let fallbackTaken: string | undefined;
    let finalResult: DispatchResult;
    if (chosen) {
      executed = chosen;
      finalResult = dispatchPlan(chosen);
      if (!finalResult.success) {
        const recovery = firstLegalRiftboundHostedFallback(this.state);
        if (recovery) {
          executed = recovery;
          fallbackTaken = "first-legal";
          finalResult = dispatchPlan(recovery);
        }
      }
    } else {
      const recovery = firstLegalRiftboundHostedFallback(this.state);
      if (!recovery) {
        return {
          finalResult: {
            success: false,
            error: "The selected Riftbound strategy could not produce an action.",
            errorCode: "MOVE_NOT_AVAILABLE",
            stateID: this.getStateID(),
          },
          blocked: { reason: "strategy-stuck" },
          strategyId: strategy.id,
        };
      }
      executed = recovery;
      fallbackTaken = "first-legal";
      finalResult = dispatchPlan(recovery);
    }
    return {
      finalResult,
      strategyId: strategy.id,
      selectedCandidate: { family: executed.family },
      ...(fallbackTaken ? { fallbackTaken } : {}),
    };
  }

  forfeit(winnerId: string, reason: string, context: DispatchContext): DispatchResult {
    if (!["forfeit", "concede", "concession", "timeout", "disconnect"].includes(reason))
      return this.reject(
        "Non-concession outcomes require a competition decision",
        "unsupported_outcome",
      );
    const winner = this.player(winnerId);
    if (!winner) return this.reject("Winner is not seated", "not_seated");
    const result = this.dispatch("concede", this.actor(winner === "p1" ? "p2" : "p1"), {}, context);
    if (result.success && (reason === "timeout" || reason === "disconnect"))
      this.terminalReason = reason;
    return result;
  }

  private reject(error: string, errorCode: string): DispatchResult {
    return { success: false, error, errorCode, stateID: this.getStateID() };
  }
  private apply(player: PlayerId, action: Action, context: DispatchContext): DispatchResult {
    return this.applySequence(player, [action], context);
  }
  private applySequence(
    player: PlayerId,
    actions: readonly Action[],
    context: DispatchContext,
  ): DispatchResult {
    if (
      !actions.length ||
      actions.length > 64 ||
      this.history.length + actions.length > MAX_ACTIONS
    )
      return this.reject("The retained action limit requires recovery review", "history_limit");
    const now = Date.now();
    const expired =
      this.clock &&
      Object.values(this.clock.clockState).some(
        (clock) =>
          clock.isOnClock &&
          remainingReserveMs(clock, now) < -this.clock!.timeControl.config.graceMs,
      );
    if (expired && actions.some((action) => action.type !== "concede"))
      return this.reject("Player clock has expired", "clock_expired");
    const corrections = actions.some((action) => action.type === "manualCorrection");
    if (corrections && !context.correctionModeEnabled)
      return this.reject(
        "Request opponent approval before correcting the board",
        "correction_disabled",
      );
    if (
      context.correctionModeEnabled &&
      actions.some((action) => action.type !== "manualCorrection" && action.type !== "concede")
    )
      return this.reject("Exit board correction before continuing play", "correction_active");
    const result = applyPriorityActions(this.state, player, actions);
    if (!result.ok) return this.reject(result.error, "illegal_action");
    const nextState = result.state;
    const entries = result.records;
    const nextHistory = [...this.history, ...entries];
    if (nextHistory.length > MAX_ACTIONS)
      return this.reject("The retained action limit requires recovery review", "history_limit");
    if (
      new TextEncoder().encode(JSON.stringify(this.snapshotState(nextHistory, nextState)))
        .byteLength > MAX_SNAPSHOT_BYTES
    )
      return this.reject("The retained snapshot limit requires recovery review", "history_limit");
    // No state, history or RNG changes occur before every step and persistence bound passes.
    const opening = this.state.phase === "mulligan";
    this.state = nextState;
    this.history.push(...entries);
    if (this.clock) {
      const active = this.getActivePlayerId();
      const clockState = advanceReserveClocks(
        this.clock.clockState,
        active ? [active] : [],
        now,
        this.actor(player),
      );
      // Setup and preference changes cannot farm increment time.
      const increment =
        !opening &&
        actions.some(
          (action) => !["setPriority", "manualCorrection", "concede"].includes(action.type),
        )
          ? this.clock.timeControl.config.incrementMs
          : 0;
      clockState[this.actor(player)]!.reserveMsRemaining += increment;
      this.clock = {
        ...this.clock,
        clockState: riftboundClockSchema.shape.clockState.parse(clockState),
      };
    }
    const stateID = this.getStateID();
    const command =
      actions.length === 1 ? structuredClone(actions[0]!) : { actions: structuredClone(actions) };
    const moveId = actions.length === 1 ? actions[0]!.type : "execute_plan";
    return {
      success: true,
      transition: "move",
      stateID,
      state: this.getState(),
      undoable: false,
      commandVisibility: "actor",
      acceptedMoveRecord: {
        gameId: context.gameId,
        stateVersion: stateID,
        turnNumber: this.state.turn,
        actorId: this.actor(player),
        moveId,
        input: command,
        processedCommand: command,
        timestamp: Date.now(),
        sourceAuthority: "server",
        visibility: "actor",
      },
    };
  }

  private snapshotState(
    actions: readonly RecordedAction[] = this.history,
    state: GameState = this.state,
  ) {
    return {
      ...(this.clock ? { ctx: structuredClone(this.clock) } : {}),
      ...(this.terminalReason ? { terminalReason: this.terminalReason } : {}),
      kind: "riftbound-automated",
      codecVersion: SNAPSHOT_SCHEMA_VERSION,
      rulesVersion: this.state.rulesVersion,
      seats: [...this.seats],
      config: structuredClone(this.config),
      actions: structuredClone(actions),
      stateVersion: actions.length,
      stateID: actions.length,
      stateHash: stateHash(state),
    };
  }
  serialize(): EngineSnapshot {
    return {
      gameSlug: "riftbound",
      executionProfile: this.executionProfile,
      snapshotSchemaVersion: SNAPSHOT_SCHEMA_VERSION,
      state: this.snapshotState(),
      historyLength: this.history.length,
      cardsMaps: structuredClone(this.maps),
    };
  }
  /** Only a parsed, version-matched snapshot may call this replay path. */
  restoreActions(actions: readonly RecordedAction[]): void {
    for (const entry of actions) {
      const result = applyAction(this.state, entry.player, entry.action);
      if (!result.ok)
        throw new Error(
          `Invalid Riftbound retained action ${this.history.length + 1}: ${result.error}`,
        );
      this.state = result.state;
      this.history.push(structuredClone(entry));
    }
  }
}

export function createRiftboundAutomatedServerEngine(
  catalog: RiftboundCatalog,
  input: ServerEngineCreateInput,
): RiftboundAutomatedServerEngine {
  const config = createConfig(createRiftboundCatalogIndex(catalog), input);
  const engine = new RiftboundAutomatedServerEngine(
    config,
    [input.player1Id, input.player2Id],
    structuredClone(input.cardsMaps),
    createRiftboundCatalogIndex(catalog),
  );
  engine.setClock(
    createRiftboundClock(
      input.timeControl,
      [input.player1Id, input.player2Id],
      engine.getActivePlayerId()!,
      Date.now(),
    ),
  );
  return engine;
}

export async function restoreRiftboundAutomatedServerEngine(
  catalog: RiftboundCatalog,
  snapshot: EngineSnapshot,
  context: ServerEngineRestoreContext,
): Promise<RiftboundAutomatedServerEngine> {
  if (
    snapshot.gameSlug !== "riftbound" ||
    context.gameSlug !== "riftbound" ||
    snapshot.snapshotSchemaVersion !== SNAPSHOT_SCHEMA_VERSION
  )
    throw new Error("Unsupported Riftbound automated snapshot");
  if (!snapshot.executionProfile) throw new Error("Automated snapshot requires execution profile");
  assertProfile(snapshot.executionProfile);
  assertProfile(context.executionProfile);
  if (new TextEncoder().encode(JSON.stringify(snapshot.state)).byteLength > MAX_SNAPSHOT_BYTES)
    throw new Error("Riftbound snapshot exceeds retained history limit");
  const data = automatedSnapshotSchema.parse(snapshot.state);
  if (data.seats[0] !== context.player1Id || data.seats[1] !== context.player2Id)
    throw new Error("Riftbound snapshot seats do not match runtime seats");
  if (
    data.stateVersion !== data.actions.length ||
    data.stateID !== data.actions.length ||
    snapshot.historyLength !== data.actions.length
  )
    throw new Error("Riftbound snapshot history/version mismatch");
  if (data.config.seed !== seedNumber(context.seed))
    throw new Error("Riftbound snapshot seed mismatch");
  if (!snapshot.cardsMaps) throw new Error("Riftbound snapshot is missing cardsMaps");
  validateMapOwnership(snapshot.cardsMaps, data.seats);
  const index = createRiftboundCatalogIndex(catalog);
  const banList = data.config.banList ?? "2026-09-18";
  const decks = data.seats.map((seat) => deckFromMaps(index, snapshot.cardsMaps!, seat, banList));
  if (canonicalJson(decks) !== canonicalJson(data.config.players))
    throw new Error("Riftbound snapshot decks do not match registered maps");
  const config = { ...data.config, banList };
  const engine = new RiftboundAutomatedServerEngine(
    config,
    data.seats,
    structuredClone(snapshot.cardsMaps),
    index,
  );
  if (canonicalJson(engine.serialize().cardsMaps) !== canonicalJson(snapshot.cardsMaps))
    throw new Error("Riftbound snapshot native instance mapping mismatch");
  engine.restoreActions(data.actions);
  if (
    stateHash(engine.getState()) !== data.stateHash &&
    (data.config.banList !== undefined ||
      stateHash(replayLegacyHostedGame(config, data.actions)) !== data.stateHash)
  )
    throw new Error(
      "Riftbound retained state does not match replay; incompatible or corrupt snapshot",
    );
  engine.setClock(data.ctx, data.terminalReason);
  return engine;
}
