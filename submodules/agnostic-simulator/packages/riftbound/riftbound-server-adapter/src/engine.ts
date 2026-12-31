import { readBattlefieldSeries } from "./series-context";
import { initializeStandardManualOpening } from "./standard-manual-opening";
import {
  coerceRiftboundClientMatchStateV1,
  createRiftboundClientMatchStateV1,
  isRiftboundClientMatchStateV1,
  reduceRiftboundClientMatchStateV1,
  RIFTBOUND_POWER_TYPES,
  TABLE_ZONES,
  readTabletopBatch,
  projectManualTable,
  resolveManualPayload,
  manualState,
  isMeaningfulManualAction,
  type RiftboundRunePool,
  type RiftboundClientCardDefinitionV1,
  type RiftboundClientMatchActionV1,
  type RiftboundClientMatchStateV1,
  type RiftboundTableZone,
} from "@tcg/riftbound-tabletop";
import type { CardsMaps } from "@tcg/shared/game-adapter";
import {
  capUndoCheckpoints,
  createCanonicalEngineMoveLog,
  createEngineLogMessage,
} from "@tcg/shared/game-engine";
import type {
  DispatchContext,
  DispatchResult,
  DispatchSuccess,
  EngineSnapshot,
  ServerEngineCreateInput,
  ServerEngineParticipant,
  ServerEngineRestoreContext,
  ServerGameEngine,
} from "@tcg/shared/game-engine";

interface UndoCheckpoint {
  actorId: string;
  moveId: string;
  stateVersion: number;
  state: RiftboundClientMatchStateV1;
}

interface ActionReceipt {
  key: string;
  fingerprint: string;
  stateVersion: number;
}
interface UndoState {
  forward?: UndoCheckpoint;
  checkpoints: UndoCheckpoint[];
  turnStart: UndoCheckpoint | null;
  turnStartStateVersion: number | null;
}
type MoveSuccess = DispatchSuccess & { transition: "move" };

const ZONES = TABLE_ZONES;

export class RiftboundServerEngine implements ServerGameEngine {
  private version: number;
  private undoState: UndoState;
  private receipts = new Map<string, Omit<ActionReceipt, "key">>();

  constructor(
    public state: RiftboundClientMatchStateV1,
    version = 0,
    undoState?: UndoState,
    receipts: ActionReceipt[] = [],
  ) {
    this.version = version;
    for (const r of receipts.slice(-64))
      this.receipts.set(r.key, { fingerprint: r.fingerprint, stateVersion: r.stateVersion });
    this.undoState = undoState ?? {
      checkpoints: [],
      turnStart: null,
      turnStartStateVersion: state.turn.actorId ? version : null,
    };
  }

  getStateID(): number {
    return this.version;
  }
  getState(): unknown {
    return this.state;
  }
  getActivePlayerId(): string | undefined {
    return this.state.turn.actorId ?? undefined;
  }
  getInteractionActorIds(): readonly string[] {
    return this.state.players;
  }
  forfeit(winnerId: string, reason: string, context: DispatchContext): DispatchResult {
    if (!this.state.players.includes(winnerId))
      return { success: false, error: "Winner is not seated", stateID: this.version };
    return this.dispatch("end_game", winnerId, { winnerId, reason }, context);
  }
  hasGameEnded(): boolean {
    return Boolean(this.state.terminal);
  }
  getGameEndResult(): { winnerId?: string; reason?: string } | undefined {
    const end = this.state.terminal;
    return end
      ? { ...(end.winnerId ? { winnerId: end.winnerId } : {}), reason: end.reason }
      : undefined;
  }

  getViewerState(
    viewer: { role: "player"; actorId: string } | { role: "spectator" } | { role: "replay" },
  ): RiftboundClientMatchStateV1 {
    if (viewer.role === "player" && !this.state.players.includes(viewer.actorId)) {
      throw new Error("Viewer is not seated in this Riftbound match.");
    }
    return projectManualTable(this.state, viewer.role === "player" ? viewer.actorId : null);
  }

  getReceipts(): ActionReceipt[] {
    return [...this.receipts].map(([key, r]) => ({ key, ...r }));
  }
  getUndoState(): UndoState {
    return structuredClone(this.undoState);
  }
  canUndo(actorId: string): boolean {
    const last = this.undoState.checkpoints.at(-1);
    return Boolean(last && last.actorId === actorId && !this.state.terminal);
  }
  canForward(actorId: string): boolean {
    return this.undoState.forward?.actorId === actorId && !this.state.terminal;
  }
  canUndoToTurnStart(actorId: string): boolean {
    return (
      this.canUndo(actorId) &&
      this.undoState.turnStart?.actorId === actorId &&
      this.undoState.turnStart.state.turn.number === this.state.turn.number
    );
  }

  dispatch(
    moveType: string,
    actorId: string,
    payload: Record<string, unknown>,
    context: DispatchContext,
  ): DispatchResult {
    if (!this.state.players.includes(actorId)) {
      return {
        success: false,
        error: "Actor is not seated.",
        errorCode: "unknown_actor",
        stateID: this.version,
      };
    }
    const receiptKey =
      typeof payload.actionId === "string" ? `${actorId}:${payload.actionId}` : undefined;
    const fingerprint = JSON.stringify({ moveType, payload });
    const receipt = receiptKey ? this.receipts.get(receiptKey) : undefined;
    if (receipt)
      return {
        success: false,
        error:
          receipt.fingerprint === fingerprint
            ? `Operation already accepted at revision ${receipt.stateVersion}; synchronize the table.`
            : "Action identity reused with different input",
        errorCode:
          receipt.fingerprint === fingerprint ? "already_accepted" : "invalid_move_payload",
        stateID: this.version,
      };
    if (
      this.state.standardOpening?.pending.length &&
      ["undo", "undoToTurnStart", "forward"].includes(moveType)
    )
      return { success: false, error: "Finish opening preparation first.", stateID: this.version };
    if (moveType === "forward") {
      if (!this.canForward(actorId) || !this.undoState.forward)
        return {
          success: false,
          error: "No Forward checkpoint",
          errorCode: "undo_unavailable",
          stateID: this.version,
        };
      const beforeForward = this.state;
      const series = this.state.battlefieldSeries;
      this.state = structuredClone(this.undoState.forward.state);
      restoreBattlefieldSelection(this.state, series);
      this.undoState.checkpoints = capUndoCheckpoints([
        ...this.undoState.checkpoints,
        { actorId, moveId: "forward", stateVersion: this.version, state: beforeForward },
      ]);
      delete this.undoState.forward;
      this.version++;
      manualState(this.state).branchId = `branch:${context.gameId}:${this.version}`;
      return this.result(actorId, moveType, { type: moveType }, context, Date.now());
    }
    if (moveType === "undo" || moveType === "undoToTurnStart") {
      return this.restoreUndo(actorId, context, moveType === "undo" ? "last_move" : "turn_start");
    }
    let action: RiftboundClientMatchActionV1;
    try {
      action = readAction(moveType, actorId, resolveManualPayload(this.state, payload));
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Invalid action.",
        errorCode: "invalid_move_payload",
        stateID: this.version,
      };
    }
    const before = this.state;
    let next: RiftboundClientMatchStateV1;
    try {
      if (this.state.standardOpening?.pending.length && action.type !== "end_game") {
        const ownPending = this.state.standardOpening.pending[0] === actorId;
        if (
          !ownPending ||
          action.type !== "tabletop" ||
          action.operations.length !== 1 ||
          action.operations[0]?.kind !== "mulligan"
        )
          throw new Error("Both players must confirm their opening hand before play.");
      }
      next = reduceRiftboundClientMatchStateV1(this.state, action);
      if (
        this.state.standardOpening?.pending.includes(actorId) &&
        action.type === "tabletop" &&
        action.operations[0]?.kind === "mulligan"
      ) {
        next.standardOpening = {
          pending: this.state.standardOpening.pending.filter((id) => id !== actorId),
        };
        if (!next.standardOpening.pending.length && next.turn.actorId) {
          // Leave the first beginning step available before manual play proceeds.
          manualState(next).routine = {
            id: "standard-opening",
            actorId: next.turn.actorId,
            stage: "beginning",
            draw: 1,
            channel: 2,
          };
        }
      }
      enforceBattlefieldSeries(next, this.state.battlefieldSeries);
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Illegal action.",
        errorCode: "illegal_move",
        stateID: this.version,
      };
    }
    if (next === this.state) {
      return {
        success: false,
        error: "No change was made.",
        errorCode: "illegal_move",
        stateID: this.version,
      };
    }
    if (action.type !== "tabletop" || action.operations.some((op) => op.kind !== "signal"))
      delete this.undoState.forward;
    this.state = next;
    this.version += 1;
    if (action.type === "end_game")
      this.undoState = { checkpoints: [], turnStart: null, turnStartStateVersion: null };
    else if (
      !before.standardOpening?.pending.length &&
      isMeaningfulManualAction(action, before, next)
    ) {
      const checkpoint: UndoCheckpoint = {
        actorId,
        moveId: moveType,
        stateVersion: this.version - 1,
        state: before,
      };
      this.undoState.checkpoints = capUndoCheckpoints([...this.undoState.checkpoints, checkpoint]);
      if (before.turn.number !== next.turn.number) {
        this.undoState.turnStart = {
          actorId,
          moveId: "turn_start",
          stateVersion: this.version,
          state: next,
        };
        this.undoState.turnStartStateVersion = this.version;
      }
    }
    const result = this.result(actorId, moveType, action, context, Date.now());
    if (receiptKey) {
      this.receipts.set(receiptKey, { fingerprint, stateVersion: this.version });
      if (this.receipts.size > 64) this.receipts.delete(this.receipts.keys().next().value!);
    }
    return result;
  }

  private restoreUndo(
    actorId: string,
    context: DispatchContext,
    scope: "last_move" | "turn_start",
  ): DispatchResult {
    const checkpoint =
      scope === "last_move" ? this.undoState.checkpoints.at(-1) : this.undoState.turnStart;
    const allowed =
      scope === "last_move" ? this.canUndo(actorId) : this.canUndoToTurnStart(actorId);
    if (!allowed || !checkpoint) {
      return {
        success: false,
        error: "No action is available to undo.",
        errorCode: "undo_unavailable",
        stateID: this.version,
      };
    }
    const previousStateID = this.version;
    const restoredTurnStart = checkpoint.stateVersion === this.undoState.turnStart?.stateVersion;
    this.undoState.forward = {
      actorId,
      moveId: "forward",
      stateVersion: this.version,
      state: structuredClone(this.state),
    };
    const series = this.state.battlefieldSeries;
    this.state = structuredClone(checkpoint.state);
    restoreBattlefieldSelection(this.state, series);
    // The accepted version is monotonic, including Undo/Forward. Use it so
    // journal replay restores the same branch for later helper batches.
    manualState(this.state).branchId = `branch:${context.gameId}:${this.version + 1}`;
    this.version += 1;
    if (scope === "turn_start") {
      this.undoState = {
        checkpoints: [],
        turnStart: null,
        turnStartStateVersion: this.version,
        forward: this.undoState.forward,
      };
    } else {
      this.undoState.checkpoints.pop();
      if (this.undoState.checkpoints.length === 0) {
        this.undoState.turnStart = null;
        this.undoState.turnStartStateVersion = restoredTurnStart ? this.version : null;
      }
    }
    const moveId = scope === "last_move" ? "undo" : "undoToTurnStart";
    const timestamp = Date.now();
    return {
      ...this.result(actorId, moveId, { type: moveId }, context, timestamp),
      acceptedMoveRecord: {
        gameId: context.gameId,
        stateVersion: this.version,
        turnNumber: this.state.turn.number,
        actorId,
        moveId,
        input: { args: {} },
        processedCommand: { move: moveId },
        timestamp,
        sourceAuthority: context.sourceAuthority,
        transitionType: "undo",
        newStateID: this.version,
        undoneStateID: previousStateID,
        restoredCheckpointStateID: checkpoint.stateVersion,
        ...(scope === "last_move" ? { undoneMoveId: checkpoint.moveId } : {}),
      },
    };
  }

  private result(
    actorId: string,
    moveId: string,
    processedCommand: unknown,
    context: DispatchContext,
    timestamp: number,
  ): MoveSuccess {
    return {
      success: true,
      stateID: this.version,
      state: this.state,
      patches: [],
      animations: [],
      transition: "move",
      undoable: this.canUndo(actorId),
      acceptedMoveRecord: {
        gameId: context.gameId,
        stateVersion: this.version,
        turnNumber: this.state.turn.number,
        actorId,
        moveId,
        input: { args: processedCommand },
        processedCommand,
        timestamp,
        sourceAuthority: context.sourceAuthority,
        newStateID: this.version,
      },
      engineLogRecords: [
        {
          gameId: context.gameId,
          stateVersion: this.version,
          timestamp,
          sourceAuthority: context.sourceAuthority,
          log: createCanonicalEngineMoveLog({
            moveType: moveId,
            playerId: actorId,
            timestamp,
            turnNumber: this.state.turn.number,
            messages: [createEngineLogMessage({ key: `riftbound.${moveId}` })],
          }),
        },
      ],
    };
  }
}

function string(value: unknown, name: string): string {
  if (typeof value !== "string" || !value.trim())
    throw new Error(`${name} must be a nonempty string.`);
  return value;
}
function number(value: unknown, name: string): number {
  if (typeof value !== "number" || !Number.isFinite(value))
    throw new Error(`${name} must be a finite number.`);
  return value;
}
function zone(value: unknown): RiftboundTableZone {
  if (typeof value !== "string" || !ZONES.some((candidate) => candidate === value))
    throw new Error("Unknown zone.");
  const result = ZONES.find((candidate) => candidate === value);
  if (!result) throw new Error("Unknown zone");
  return result;
}
function readAction(
  moveType: string,
  actorId: string,
  payload: Record<string, unknown>,
): RiftboundClientMatchActionV1 {
  const base = {
    actorId,
    actionId: typeof payload.actionId === "string" ? payload.actionId : crypto.randomUUID(),
    at: Date.now(),
  };
  switch (moveType) {
    case "attach_card":
      return {
        ...base,
        type: "attach_card",
        cardId: string(payload.cardId, "cardId"),
        hostId: payload.hostId === null ? null : string(payload.hostId, "hostId"),
      };
    case "hide_card":
      if (payload.battlefield !== "play" && payload.battlefield !== "battlefieldTwo")
        throw new Error("Invalid battlefield");
      return {
        ...base,
        type: "hide_card",
        cardId: string(payload.cardId, "cardId"),
        battlefield: payload.battlefield,
      };
    case "clear_markers":
      if (payload.scope !== "damage" && payload.scope !== "turn")
        throw new Error("Invalid marker cleanup scope");
      return { ...base, type: "clear_markers", scope: payload.scope };
    case "tabletop": {
      const batch = readTabletopBatch(payload);
      for (const op of batch.operations) {
        if (op.kind === "roll") op.value = secureRandom(op.sides) + 1;
        if (
          op.kind === "shuffle_pile" ||
          op.kind === "mulligan" ||
          op.kind === "recycle_trash" ||
          (op.kind === "extract" && op.recycleRemainder)
        )
          shuffleRandom(op.order);
      }
      return { ...base, ...batch };
    }
    case "set_score":
      return { ...base, type: "set_score", value: number(payload.value, "value") };
    case "start_turn":
      return { ...base, type: "start_turn" };
    case "channel_runes":
      if (payload.exhausted !== undefined && typeof payload.exhausted !== "boolean")
        throw new Error("Invalid channel readiness.");
      return {
        ...base,
        type: "channel_runes",
        count: number(payload.count, "count"),
        ...(typeof payload.exhausted === "boolean" ? { exhausted: payload.exhausted } : {}),
      };
    case "use_rune":
      if (payload.resource !== "energy" && payload.resource !== "power")
        throw new Error("Invalid rune resource.");
      return {
        ...base,
        type: "use_rune",
        cardId: string(payload.cardId, "cardId"),
        resource: payload.resource,
      };
    case "ready_runes":
    case "clear_rune_pool":
      return { ...base, type: moveType };
    case "add_rune_resources":
    case "spend_rune_resources": {
      if (!payload.power || typeof payload.power !== "object" || Array.isArray(payload.power))
        throw new Error("Invalid Power payment.");
      const power: RiftboundRunePool["power"] = {};
      for (const [key, value] of Object.entries(payload.power)) {
        const domain = RIFTBOUND_POWER_TYPES.find((candidate) => candidate === key);
        if (!domain) throw new Error("Unknown Power domain.");
        power[domain] = number(value, domain);
      }
      return {
        ...base,
        type: moveType,
        energy: number(payload.energy, "energy"),
        power,
      };
    }
    case "move_card":
      return {
        ...base,
        type: "move_card",
        cardId: string(payload.cardId, "cardId"),
        zone: zone(payload.zone),
        ...(payload.x === undefined ? {} : { x: number(payload.x, "x") }),
        ...(payload.y === undefined ? {} : { y: number(payload.y, "y") }),
        ...(payload.stackId === undefined ? {} : { stackId: string(payload.stackId, "stackId") }),
      };
    case "set_face": {
      if (payload.face !== "up" && payload.face !== "down") throw new Error("Invalid face.");
      return {
        ...base,
        type: "set_face",
        cardId: string(payload.cardId, "cardId"),
        face: payload.face,
      };
    }
    case "rotate": {
      if (
        payload.rotation !== 0 &&
        payload.rotation !== 90 &&
        payload.rotation !== 180 &&
        payload.rotation !== 270
      )
        throw new Error("Invalid rotation.");
      return {
        ...base,
        type: "rotate",
        cardId: string(payload.cardId, "cardId"),
        rotation: payload.rotation,
      };
    }
    case "set_counter":
      return {
        ...base,
        type: "set_counter",
        cardId: string(payload.cardId, "cardId"),
        counter: string(payload.counter, "counter"),
        value: number(payload.value, "value"),
      };
    case "shuffle": {
      if (!Array.isArray(payload.order) || !payload.order.every((id) => typeof id === "string"))
        throw new Error("Shuffle order must be card ids.");
      return {
        ...base,
        type: "shuffle",
        ownerId: string(payload.ownerId, "ownerId"),
        zone: zone(payload.zone),
        order: (() => {
          const order = [...payload.order];
          shuffleRandom(order);
          return order;
        })(),
      };
    }
    case "draw": {
      const count = number(payload.count, "count");
      if (!Number.isSafeInteger(count) || count < 1 || count > 100)
        throw new Error("Invalid draw count.");
      return { ...base, type: "draw", ownerId: string(payload.ownerId, "ownerId"), count };
    }
    case "publish_statement":
      return {
        ...base,
        type: "publish_statement",
        statementId: string(payload.statementId, "statementId"),
        text: string(payload.text, "text"),
        ...(payload.replyToId === undefined
          ? {}
          : { replyToId: string(payload.replyToId, "replyToId") }),
      };
    case "withdraw_statement":
      return {
        ...base,
        type: "withdraw_statement",
        statementId: string(payload.statementId, "statementId"),
      };
    case "acknowledge_statement":
      return {
        ...base,
        type: "acknowledge_statement",
        statementId: string(payload.statementId, "statementId"),
      };
    case "spotlight_statement":
      return {
        ...base,
        type: "spotlight_statement",
        ...(payload.statementId === undefined
          ? {}
          : { statementId: string(payload.statementId, "statementId") }),
      };
    case "end_game":
      return {
        ...base,
        type: "end_game",
        reason: string(payload.reason, "reason"),
        ...(payload.winnerId === undefined
          ? {}
          : { winnerId: string(payload.winnerId, "winnerId") }),
      };
    default:
      throw new Error(`Unknown Riftbound move: ${moveType}`);
  }
}

export function createRiftboundServerEngine(
  input: ServerEngineCreateInput,
  cardDefinitions: Record<string, RiftboundClientCardDefinitionV1>,
): RiftboundServerEngine {
  if (input.timeControl && input.timeControl.mode !== "none")
    throw new Error("Riftbound manual tabletop is clockless.");
  const participants: readonly ServerEngineParticipant[] = input.participants ?? [
    { actorId: input.player1Id },
    { actorId: input.player2Id },
  ];
  const [first, second, ...others] = participants;
  if (
    !first ||
    !second ||
    participants.length > 4 ||
    first.actorId !== input.player1Id ||
    second.actorId !== input.player2Id ||
    new Set(participants.map((p) => p.actorId)).size !== participants.length ||
    participants.some((p) => !p.actorId.trim() || (p.teamId !== undefined && !p.teamId.trim()))
  )
    throw new Error("Invalid server-selected Riftbound seats");
  const state = createRiftboundClientMatchStateV1(
    [first.actorId, second.actorId, ...others.map((p) => p.actorId)],
    input.cardsMaps,
    cardDefinitions,
    {
      teams: Object.fromEntries(
        participants.flatMap((p) => (p.teamId ? [[p.actorId, p.teamId]] : [])),
      ),
    },
  );
  if (
    state.players.length === 2 &&
    !(
      typeof input.seriesContext === "object" &&
      input.seriesContext !== null &&
      "kind" in input.seriesContext &&
      input.seriesContext.kind === "riftbound-standard-preparation"
    )
  ) {
    state.battlefieldSeries = readBattlefieldSeries(input.seriesContext);
    restoreBattlefieldSelection(state, state.battlefieldSeries);
  }
  initializeStandardManualOpening(state, input);
  return new RiftboundServerEngine(state);
}

export function serializeRiftboundServerEngine(
  engine: ServerGameEngine,
  cardsMaps: CardsMaps,
): EngineSnapshot {
  if (!(engine instanceof RiftboundServerEngine))
    throw new Error("Expected RiftboundServerEngine.");
  return {
    gameSlug: "riftbound",
    state: { ...structuredClone(engine.state), stateVersion: engine.getStateID() },
    historyLength: engine.getStateID(),
    cardsMaps,
    metadata: {
      stateVersion: engine.getStateID(),
      undo: engine.getUndoState(),
      receipts: engine.getReceipts(),
    },
  };
}

export function riftboundSnapshotFromClientAuthorityState(
  serializedState: string,
  storedVersion: number,
  seats: { player1Id: string; player2Id: string },
  fallbackCardsMaps?: CardsMaps,
): EngineSnapshot | null {
  if (!Number.isSafeInteger(storedVersion) || storedVersion < 0) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(serializedState) as unknown;
  } catch {
    return null;
  }
  const envelope = isRecord(parsed) ? parsed : null;
  const state = coerceRiftboundClientMatchStateV1(
    envelope && "state" in envelope ? envelope.state : parsed,
  );
  if (
    !state ||
    Object.values(state.cards).some((c) => c.cardId === "hidden" || c.id.startsWith("pile@")) ||
    state.players[0] !== seats.player1Id ||
    state.players[1] !== seats.player2Id ||
    state.players.length !== 2
  )
    return null;
  const envelopeMaps = envelope ? cardsMapsFrom(envelope.cardsMaps) : undefined;
  const cardsMaps = envelopeMaps ?? fallbackCardsMaps;
  if (!cardsMaps) return null;
  const metadata = envelope && isRecord(envelope.metadata) ? envelope.metadata : undefined;
  const undo = isUndoState(metadata?.undo)
    ? metadata.undo
    : {
        checkpoints: [],
        turnStart: null,
        turnStartStateVersion: state.turn.actorId ? storedVersion : null,
      };
  return {
    gameSlug: "riftbound",
    state: { ...state, stateVersion: storedVersion },
    historyLength: storedVersion,
    cardsMaps,
    metadata: { stateVersion: storedVersion, undo },
  };
}

export async function restoreRiftboundServerEngine(
  snapshot: EngineSnapshot,
  context: ServerEngineRestoreContext,
): Promise<ServerGameEngine> {
  const state = coerceRiftboundClientMatchStateV1(snapshot.state);
  if (snapshot.gameSlug !== "riftbound" || !state)
    throw new Error("Invalid Riftbound engine snapshot.");
  const expectedSeats = context.participants?.map((p) => p.actorId) ?? [
    context.player1Id,
    context.player2Id,
  ];
  if (
    state.players.length !== expectedSeats.length ||
    state.players.some((id, index) => id !== expectedSeats[index])
  )
    throw new Error("Riftbound snapshot seats do not match the match.");
  const metadata = isRecord(snapshot.metadata) ? snapshot.metadata : undefined;
  const metadataVersion = metadata?.stateVersion;
  const version =
    typeof metadataVersion === "number" && Number.isSafeInteger(metadataVersion)
      ? metadataVersion
      : snapshot.historyLength;
  if (!Number.isSafeInteger(version) || version < 0)
    throw new Error("Riftbound snapshot is missing its state version.");
  const { stateVersion: snapshotVersion, ...rawState } = state as RiftboundClientMatchStateV1 & {
    stateVersion?: number;
  };
  if (typeof snapshotVersion === "number" && snapshotVersion !== version)
    throw new Error("Riftbound snapshot version does not match metadata.");
  return new RiftboundServerEngine(
    structuredClone(rawState),
    version,
    isUndoState(metadata?.undo) ? metadata.undo : undefined,
    isReceiptList(metadata?.receipts) ? metadata.receipts : [],
  );
}

function cardsMapsFrom(value: unknown): CardsMaps | undefined {
  if (!isRecord(value) || !isRecord(value.cardInstances) || !isRecord(value.owners))
    return undefined;
  const cardInstances: Record<string, string> = {};
  for (const [id, cardId] of Object.entries(value.cardInstances)) {
    if (typeof cardId !== "string") return undefined;
    cardInstances[id] = cardId;
  }
  const owners: Record<string, string[]> = {};
  for (const [owner, instances] of Object.entries(value.owners)) {
    if (!Array.isArray(instances) || instances.some((id) => typeof id !== "string"))
      return undefined;
    owners[owner] = instances;
  }
  return { cardInstances, owners };
}

export { extractRiftboundCardsMaps } from "./snapshot";

function isUndoState(value: unknown): value is UndoState {
  if (!isRecord(value)) return false;
  return (
    (value.forward === undefined ||
      (isRecord(value.forward) &&
        typeof value.forward.actorId === "string" &&
        typeof value.forward.moveId === "string" &&
        typeof value.forward.stateVersion === "number" &&
        isRiftboundClientMatchStateV1(value.forward.state))) &&
    Array.isArray(value.checkpoints) &&
    value.checkpoints.every(
      (entry) =>
        isRecord(entry) &&
        typeof entry.actorId === "string" &&
        typeof entry.moveId === "string" &&
        typeof entry.stateVersion === "number" &&
        isRiftboundClientMatchStateV1(entry.state),
    ) &&
    (value.turnStart === null ||
      (isRecord(value.turnStart) &&
        typeof value.turnStart.actorId === "string" &&
        typeof value.turnStart.moveId === "string" &&
        typeof value.turnStart.stateVersion === "number" &&
        isRiftboundClientMatchStateV1(value.turnStart.state))) &&
    (value.turnStartStateVersion === null || typeof value.turnStartStateVersion === "number")
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function secureRandom(limit: number): number {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 500)
    throw new Error("Invalid random range");
  const range = 0x100000000,
    cutoff = range - (range % limit);
  let n: number;
  do {
    n = crypto.getRandomValues(new Uint32Array(1))[0]!;
  } while (n >= cutoff);
  return n % limit;
}
function shuffleRandom(ids: string[]) {
  for (let i = ids.length - 1; i > 0; i--) {
    const j = secureRandom(i + 1);
    [ids[i], ids[j]] = [ids[j]!, ids[i]!];
  }
}

function isReceiptList(value: unknown): value is ActionReceipt[] {
  return (
    Array.isArray(value) &&
    value.length <= 64 &&
    value.every(
      (r) =>
        isRecord(r) &&
        typeof r.key === "string" &&
        typeof r.fingerprint === "string" &&
        typeof r.stateVersion === "number" &&
        Number.isSafeInteger(r.stateVersion) &&
        r.stateVersion >= 0,
    )
  );
}

function restoreBattlefieldSelection(
  state: RiftboundClientMatchStateV1,
  series: RiftboundClientMatchStateV1["battlefieldSeries"],
) {
  if (!series) return;
  state.battlefieldSeries = structuredClone(series);
  for (const card of Object.values(state.cards)) {
    const definition = state.cardDefinitions[card.cardId];
    if (definition?.cardType.toLowerCase().includes("battlefield"))
      card.face = series.selectedNamesByPlayer[card.ownerId] === definition.name ? "up" : "down";
  }
}
function enforceBattlefieldSeries(
  state: RiftboundClientMatchStateV1,
  previous: RiftboundClientMatchStateV1["battlefieldSeries"],
) {
  if (!previous) return;
  const series = readBattlefieldSeries(previous);
  for (const card of Object.values(state.cards)) {
    const definition = state.cardDefinitions[card.cardId];
    if (!definition?.cardType.toLowerCase().includes("battlefield") || card.face !== "up") continue;
    const name = definition.name;
    if (series.usedNamesByPlayer[card.ownerId]?.includes(name))
      throw new Error("This battlefield was used in an earlier decisive game.");
    const selected = series.selectedNamesByPlayer[card.ownerId];
    if (selected && selected !== name)
      throw new Error("The opening battlefield is already committed.");
    series.selectedNamesByPlayer[card.ownerId] = name;
  }
  state.battlefieldSeries = series;
}
export { nextRiftboundGameContext } from "./series-context";
