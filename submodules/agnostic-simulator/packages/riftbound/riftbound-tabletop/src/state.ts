import type { CardsMaps } from "@tcg/shared/game-adapter";
import {
  MANUAL_TOKEN_DEFINITIONS,
  TABLE_ZONES,
  assertTableIntegrity,
  isManualTableState,
  applyTabletopBatch,
  invalidateChangedPiles,
  manualState,
  type RiftboundTabletopBatch,
  type ManualTableState,
  type ManualCardState,
} from "./manual.js";
import { applyRuneAction, type RiftboundRuneAction, type RiftboundRunePool } from "./runes.js";
import type {
  SimulatorActivityEntry,
  SimulatorStatement,
  SimulatorStatementAction,
} from "@tcg/simulator-contract";
import {
  appendSimulatorActivity,
  reduceSimulatorStatements,
} from "@tcg/simulator-runtime/statements";

export type RiftboundZone =
  | "base"
  | "champion"
  | "runeDeck"
  | "battlefieldTwo"
  | "deck"
  | "hand"
  | "play"
  | "discard"
  | "legend"
  | "battlefields"
  | "runes";
// Extra physical destinations do not imply rules execution.
export type RiftboundTableZone = RiftboundZone | "banished" | "chain" | "battlefieldThree";

export interface RiftboundClientCardV1 extends ManualCardState {
  id: string;
  cardId: string;
  ownerId: string;
  zone: RiftboundTableZone;
  face: "up" | "down";
  rotation: 0 | 90 | 180 | 270;
  position: { x: number; y: number };
  stackId?: string;
  /** Explicit attachment; generic stack IDs do not imply equipment. */
  attachedTo?: string;
  /** A battlefield's facedown sub-zone, distinct from a face-down unit. */
  hiddenAt?: "play" | "battlefieldTwo" | "battlefieldThree";
  /** Explicit location of a battlefield identity, independent of its owner. */
  battlefieldZone?: "play" | "battlefieldTwo" | "battlefieldThree";
  counters: Record<string, number>;
}

export interface RiftboundClientCardDefinitionV1 {
  name: string;
  cardType: string;
  domains: string[];
  tags?: string[];
  keywords?: string[];
  /** Printed might, when available in the catalog. */
  might?: number;
  energy?: number;
  power?: number;
  mightBonus?: number;
  effectText?: string;
  rulesText?: string;
  imageUrl?: string;
}

export type RiftboundStatementV1 = SimulatorStatement;

export type RiftboundActivityV1 = SimulatorActivityEntry;

/** One viewer-projected move-log entry (engine `MoveLogEntry` after per-viewer
 * projection): `text` carries the acting player's private variant only when
 * `audience` is "actor", i.e. when the receiving viewer made the move. */
export interface RiftboundClientMoveLogV1 {
  sequence: number;
  turn: number;
  playerId: string;
  action: string;
  audience: "actor" | "public";
  text: string;
  revealedCardId?: string;
  cardIds?: string[];
  amount?: number;
  location?: string;
}

export interface RiftboundClientMatchStateV1 {
  /** Registered Standard setup only; absent on unrestricted freeform tables. */
  standardOpening?: { pending: string[] };
  battlefieldSeries?: {
    usedNamesByPlayer: Record<string, string[]>;
    selectedNamesByPlayer: Record<string, string>;
  };
  schemaVersion: 1;
  runtimeProfile?: "manual-tabletop" | "automated-practice" | "automated-hosted";
  /** Engine-derived standing-effect previews; absent on unrestricted manual tables. */
  zoneMightPreviews?: {
    player: string;
    location: string;
    current: number;
    units: number;
    destinations: { location: string; attack: number; defense: number }[];
  }[];
  teams?: Record<string, string>;
  targetScore?: number;
  manual?: ManualTableState;
  /** Manually recorded points; absent in older snapshots. */
  scores?: Record<string, number>;
  /** Unspent resources, recorded by explicit tabletop rune/payment actions. */
  runePools?: Record<string, RiftboundRunePool>;
  players: [string, string, ...string[]];
  cards: Record<string, RiftboundClientCardV1>;
  cardDefinitions: Record<string, RiftboundClientCardDefinitionV1>;
  zoneOrder: Record<string, string[]>;
  statements: RiftboundStatementV1[];
  spotlightStatementId?: string;
  activity: RiftboundActivityV1[];
  /** Per-move log projected for the receiving viewer; absent on hosted/manual snapshots until those adapters ship it. */
  moveLog?: RiftboundClientMoveLogV1[];
  /** Player-declared turn marker for the manual tabletop. */
  turn: { number: number; actorId: string | null; startedAt: number | null };
  terminal?: { winnerId?: string; reason: string; endedAt: number };
}

export interface RiftboundClientSnapshotV1 {
  state: RiftboundClientMatchStateV1 | null;
  cardsMaps?: CardsMaps;
}

interface ActionBase {
  actorId: string;
  actionId: string;
  at: number;
}

export type RiftboundClientMatchActionV1 =
  | (ActionBase & RiftboundTabletopBatch)
  | (ActionBase & RiftboundRuneAction)
  | (ActionBase & { type: "attach_card"; cardId: string; hostId: string | null })
  | (ActionBase & { type: "hide_card"; cardId: string; battlefield: "play" | "battlefieldTwo" })
  | (ActionBase & { type: "clear_markers"; scope: "damage" | "turn" })
  | (ActionBase & { type: "start_turn" })
  | (ActionBase & { type: "set_score"; value: number })
  | (ActionBase & {
      type: "move_card";
      cardId: string;
      zone: RiftboundTableZone;
      x?: number;
      y?: number;
      stackId?: string;
    })
  | (ActionBase & { type: "set_face"; cardId: string; face: "up" | "down" })
  | (ActionBase & { type: "rotate"; cardId: string; rotation: 0 | 90 | 180 | 270 })
  | (ActionBase & { type: "set_counter"; cardId: string; counter: string; value: number })
  | (ActionBase & { type: "shuffle"; ownerId: string; zone: RiftboundTableZone; order: string[] })
  | (ActionBase & { type: "draw"; ownerId: string; count: number })
  | SimulatorStatementAction
  | (ActionBase & { type: "end_game"; winnerId?: string; reason: string });

export type RiftboundClientMatchActionInputV1 = {
  [Type in RiftboundClientMatchActionV1["type"]]: Omit<
    Extract<RiftboundClientMatchActionV1, { type: Type }>,
    keyof ActionBase
  >;
}[RiftboundClientMatchActionV1["type"]];

export function createRiftboundClientMatchStateV1(
  players: [string, string, ...string[]],
  cardsMaps: CardsMaps,
  cardDefinitions: Record<string, RiftboundClientCardDefinitionV1>,
  options: { teams?: Record<string, string>; targetScore?: number } = {},
): RiftboundClientMatchStateV1 {
  const cards: Record<string, RiftboundClientCardV1> = {};
  const zoneOrder: Record<string, string[]> = {};
  for (const playerId of players) {
    for (const instanceId of cardsMaps.owners[playerId] ?? []) {
      const cardId = cardsMaps.cardInstances[instanceId];
      if (!cardId) continue;
      const zone = initialZone(cardDefinitions[cardId]);
      cards[instanceId] = {
        id: instanceId,
        cardId,
        ownerId: playerId,
        zone,
        face: zone === "deck" || zone === "runeDeck" ? "down" : "up",
        rotation: 0,
        position: { x: 0, y: 0 },
        counters: {},
      };
      zoneList(zoneOrder, playerId, zone).push(instanceId);
    }
  }
  return {
    schemaVersion: 1,
    runtimeProfile: "manual-tabletop",
    teams: options.teams,
    targetScore: options.targetScore ?? 8,
    players,
    cards,
    cardDefinitions: { ...MANUAL_TOKEN_DEFINITIONS, ...cardDefinitions },
    zoneOrder,
    statements: [],
    activity: [],
    turn: { number: 0, actorId: null, startedAt: null },
  };
}

export function reduceRiftboundClientMatchStateV1(
  state: RiftboundClientMatchStateV1,
  action: RiftboundClientMatchActionV1,
): RiftboundClientMatchStateV1 {
  if (state.runtimeProfile !== undefined && state.runtimeProfile !== "manual-tabletop")
    throw new Error("Only manual tabletop states accept tabletop commands");
  if (!state.players.includes(action.actorId)) throw new Error("Actor must be seated");
  if (state.terminal && action.type !== "end_game") return state;
  switch (action.type) {
    case "publish_statement":
    case "withdraw_statement":
    case "acknowledge_statement":
    case "spotlight_statement":
      return reduceSimulatorStatements(state, action);
  }

  // The catalog is immutable. Avoid copying all display definitions on every gesture.
  const next = {
    ...structuredClone({ ...state, cardDefinitions: {} }),
    cardDefinitions: state.cardDefinitions,
  };
  let summary = action.type.replaceAll("_", " ");
  switch (action.type) {
    case "tabletop":
      summary = applyTabletopBatch(next, action);
      break;
    case "set_score":
      if (!Number.isSafeInteger(action.value) || action.value < 0 || action.value > 99)
        throw new Error("Score must be an integer from 0 to 99");
      next.scores = { ...next.scores, [action.actorId]: action.value };
      summary = `set points to ${action.value}`;
      break;
    case "clear_markers":
      for (const card of Object.values(next.cards)) {
        if (card.ownerId !== action.actorId) continue;
        delete card.counters.damage;
        if (action.scope === "turn") delete card.counters.might_turn;
      }
      summary =
        action.scope === "damage" ? "cleared marked damage" : "cleared damage and turn-long might";
      break;
    case "hide_card": {
      const card = requireOwnedCard(next, action.cardId, action.actorId);
      if (!["hand", "champion"].includes(card.zone))
        throw new Error("Hide cards from hand or champion zone");
      removeFromZone(next, card);
      card.zone = action.battlefield;
      card.hiddenAt = action.battlefield;
      card.face = "down";
      card.attachedTo = undefined;
      card.counters = {};
      zoneList(next.zoneOrder, card.ownerId, card.zone).push(card.id);
      summary = "hid a card at a battlefield";
      break;
    }
    case "attach_card": {
      const card = requireOwnedCard(next, action.cardId, action.actorId);
      if (!action.hostId) {
        card.attachedTo = undefined;
        break;
      }
      const host = requireCard(next, action.hostId);
      if (
        card.id === host.id ||
        card.face !== "up" ||
        host.face !== "up" ||
        !next.cardDefinitions[card.cardId]?.cardType.toLowerCase().endsWith("gear") ||
        !next.cardDefinitions[host.cardId]?.cardType.toLowerCase().endsWith("unit") ||
        !["base", "play", "battlefieldTwo"].includes(host.zone) ||
        !["base", "play", "battlefieldTwo"].includes(card.zone)
      )
        throw new Error("Attach a public gear to a public unit on the board");
      removeFromZone(next, card);
      card.zone = host.zone;
      card.attachedTo = host.id;
      zoneList(next.zoneOrder, card.ownerId, card.zone).push(card.id);
      summary = "attached gear to a unit";
      break;
    }
    case "start_turn":
      next.turn = { number: next.turn.number + 1, actorId: action.actorId, startedAt: action.at };
      summary = "started a turn";
      break;
    case "move_card": {
      const card = requireCard(next, action.cardId);
      if ((card.controllerId ?? card.ownerId) !== action.actorId)
        throw new Error("Card is not controlled by actor");
      const wasHidden = !!card.hiddenAt;
      if (wasHidden) {
        card.face = "up";
        card.hiddenAt = undefined;
      }
      if (card.attachedTo) throw new Error("Detach gear before moving it separately");
      const children = Object.values(next.cards).filter((gear) => gear.attachedTo === card.id);
      for (const gear of children) {
        if (["base", "play", "battlefieldTwo"].includes(action.zone)) {
          removeFromZone(next, gear);
          gear.zone = action.zone;
          zoneList(next.zoneOrder, gear.ownerId, gear.zone).push(gear.id);
        } else gear.attachedTo = undefined;
      }
      if (!["base", "play", "battlefieldTwo"].includes(action.zone)) {
        card.counters = {};
        card.hiddenAt = undefined;
      }
      removeFromZone(next, card);
      card.zone = action.zone;
      card.position = { x: action.x ?? 0, y: action.y ?? 0 };
      card.stackId = action.stackId;
      zoneList(next.zoneOrder, card.ownerId, card.zone).push(card.id);
      summary = wasHidden
        ? `revealed ${next.cardDefinitions[card.cardId]?.name ?? "a hidden card"} and moved it to ${action.zone}`
        : `moved a card to ${action.zone}`;
      break;
    }
    case "set_face": {
      const card = requireOwnedCard(next, action.cardId, action.actorId);
      card.face = action.face;
      if (action.face === "up") card.hiddenAt = undefined;
      break;
    }
    case "rotate":
      requireOwnedCard(next, action.cardId, action.actorId).rotation = action.rotation;
      break;
    case "set_counter": {
      const card = requireOwnedCard(next, action.cardId, action.actorId);
      if (
        !action.counter.trim() ||
        action.counter.length > 32 ||
        !Number.isSafeInteger(action.value)
      )
        throw new Error("Counters need a name and an integer value");
      if (["buff", "damage", "empowered"].includes(action.counter) && action.value < 0)
        throw new Error("This marker cannot be negative");
      if (action.counter === "buff" && action.value > 1)
        throw new Error("A unit normally has at most one Buff");
      if (!Number.isSafeInteger(action.value) || Math.abs(action.value) > 999)
        throw new Error("Invalid counter");
      if (action.counter === "buff") card.buff = action.value;
      if (action.value === 0) delete card.counters[action.counter];
      else card.counters[action.counter] = action.value;
      break;
    }
    case "shuffle": {
      requireOwner(action.actorId, action.ownerId);
      const current = zoneList(next.zoneOrder, action.ownerId, action.zone);
      if (
        current.length !== action.order.length ||
        new Set(action.order).size !== current.length ||
        action.order.some((id) => !current.includes(id))
      ) {
        throw new Error("Shuffle order must contain exactly the cards in the zone");
      }
      next.zoneOrder[zoneKey(action.ownerId, action.zone)] = [...action.order];
      break;
    }
    case "draw": {
      requireOwner(action.actorId, action.ownerId);
      if (!Number.isSafeInteger(action.count) || action.count < 1 || action.count > 100)
        throw new Error("Invalid draw count");
      let drawn = 0;
      for (let count = 0; count < action.count; count += 1) {
        const id = zoneList(next.zoneOrder, action.ownerId, "deck").at(-1);
        if (!id) break;
        const card = requireCard(next, id);
        removeFromZone(next, card);
        card.zone = "hand";
        card.face = "up";
        zoneList(next.zoneOrder, action.ownerId, "hand").push(id);
        drawn++;
      }
      summary = `drew ${drawn} card${drawn === 1 ? "" : "s"}`;
      break;
    }
    case "channel_runes":
    case "use_rune":
    case "ready_runes":
    case "spend_rune_resources":
    case "add_rune_resources":
    case "clear_rune_pool":
      summary = applyRuneAction(next, action.actorId, action);
      break;
    case "end_game":
      if (action.winnerId && !next.players.includes(action.winnerId))
        throw new Error("Winner must be seated");
      next.terminal ??= {
        winnerId: action.winnerId,
        reason: action.reason.slice(0, 200),
        endedAt: action.at,
      };
      break;
  }
  if (action.type !== "tabletop") {
    invalidateChangedPiles(state, next);
    manualState(next).revision++;
  }
  if (action.type === "tabletop" && action.operations.every((op) => op.kind === "signal"))
    return next;
  return appendSimulatorActivity(next, {
    id: action.actionId,
    actorId: action.actorId,
    at: action.at,
    summary,
  });
}

export function isRiftboundClientMatchStateV1(
  value: unknown,
): value is RiftboundClientMatchStateV1 {
  if (!isLegacyRiftboundState(value)) return false;
  if (
    value.standardOpening !== undefined &&
    (!isRecord(value.standardOpening) ||
      !Array.isArray(value.standardOpening.pending) ||
      new Set(value.standardOpening.pending).size !== value.standardOpening.pending.length ||
      value.standardOpening.pending.some(
        (id) => typeof id !== "string" || !value.players.includes(id),
      ))
  )
    return false;
  try {
    assertTableIntegrity({ ...value, turn: { number: 0, actorId: null, startedAt: null } });
  } catch {
    return false;
  }
  const candidate: LegacyRiftboundState & { turn?: unknown } = value;
  if (!isRecord(candidate.turn)) return false;
  const turn = candidate.turn;
  return (
    Number.isSafeInteger(turn.number) &&
    Number(turn.number) >= 0 &&
    (turn.actorId === null ||
      (typeof turn.actorId === "string" && value.players.includes(turn.actorId))) &&
    (turn.startedAt === null ||
      (typeof turn.startedAt === "number" && Number.isFinite(turn.startedAt)))
  );
}

type LegacyRiftboundState = Omit<RiftboundClientMatchStateV1, "turn">;

function isLegacyRiftboundState(value: unknown): value is LegacyRiftboundState {
  if (!isRecord(value)) return false;
  return (
    value.schemaVersion === 1 &&
    Array.isArray(value.players) &&
    value.players.length >= 2 &&
    (value.runtimeProfile === undefined || value.runtimeProfile === "manual-tabletop") &&
    value.players.every((id) => typeof id === "string") &&
    isRecord(value.cards) &&
    Object.entries(value.cards).every(
      ([id, c]) =>
        isRecord(c) &&
        c.id === id &&
        typeof c.cardId === "string" &&
        typeof c.ownerId === "string" &&
        TABLE_ZONES.some((z) => z === c.zone) &&
        (c.face === "up" || c.face === "down") &&
        [0, 90, 180, 270].some((n) => n === c.rotation) &&
        isRecord(c.position) &&
        typeof c.position.x === "number" &&
        Number.isFinite(c.position.x) &&
        typeof c.position.y === "number" &&
        Number.isFinite(c.position.y) &&
        isRecord(c.counters) &&
        Object.values(c.counters).every(
          (n) => typeof n === "number" && Number.isSafeInteger(n) && Math.abs(n) <= 999,
        ) &&
        (c.legendChoice === undefined ||
          (typeof c.legendChoice === "string" && c.legendChoice.length <= 80)) &&
        (c.controllerId === undefined || typeof c.controllerId === "string") &&
        (c.locationId === undefined || typeof c.locationId === "string") &&
        (c.attachedTo === undefined || typeof c.attachedTo === "string") &&
        (c.revealedTo === undefined ||
          (Array.isArray(c.revealedTo) && c.revealedTo.every((x) => typeof x === "string"))) &&
        (c.labels === undefined ||
          (Array.isArray(c.labels) &&
            c.labels.length <= 3 &&
            c.labels.every(
              (l) => isRecord(l) && typeof l.text === "string" && l.text.length <= 24,
            ))),
    ) &&
    (value.manual === undefined || isManualTableState(value.manual)) &&
    (value.targetScore === undefined ||
      (typeof value.targetScore === "number" &&
        Number.isSafeInteger(value.targetScore) &&
        value.targetScore >= 1 &&
        value.targetScore <= 99)) &&
    (value.teams === undefined ||
      (isRecord(value.teams) &&
        Object.values(value.teams).every(
          (t) => typeof t === "string" && t.length > 0 && t.length <= 50,
        ))) &&
    (value.scores === undefined ||
      (isRecord(value.scores) &&
        Object.values(value.scores).every(
          (n) => typeof n === "number" && Number.isSafeInteger(n) && n >= 0 && n <= 99,
        ))) &&
    isRecord(value.cardDefinitions) &&
    Object.values(value.cardDefinitions).every(
      (d) =>
        isRecord(d) &&
        typeof d.name === "string" &&
        typeof d.cardType === "string" &&
        Array.isArray(d.domains) &&
        d.domains.every((x) => typeof x === "string") &&
        (d.might === undefined || (typeof d.might === "number" && Number.isFinite(d.might))) &&
        (d.imageUrl === undefined || typeof d.imageUrl === "string"),
    ) &&
    isRecord(value.zoneOrder) &&
    Object.values(value.zoneOrder).every(
      (ids) => Array.isArray(ids) && ids.every((id) => typeof id === "string"),
    ) &&
    Array.isArray(value.statements) &&
    Array.isArray(value.activity)
  );
}

/** Accept a current tabletop snapshot or a pre-turn client snapshot. */
export function coerceRiftboundClientMatchStateV1(
  value: unknown,
): RiftboundClientMatchStateV1 | null {
  return readRiftboundState(value);
}

function readRiftboundState(value: unknown): RiftboundClientMatchStateV1 | null {
  if (isRiftboundClientMatchStateV1(value)) return { ...value, runtimeProfile: "manual-tabletop" };
  if (
    isRecord(value) &&
    value.runtimeProfile !== undefined &&
    value.runtimeProfile !== "manual-tabletop"
  )
    return null;
  if (isLegacyRiftboundState(value)) {
    if ("turn" in value) return null;
    const upgraded: RiftboundClientMatchStateV1 = {
      ...value,
      runtimeProfile: "manual-tabletop",
      turn: { number: 0, actorId: null, startedAt: null },
    };
    try {
      assertTableIntegrity(upgraded);
      return upgraded;
    } catch {
      return null;
    }
  }
  return null;
}

export function parseRiftboundClientSnapshotV1(value: unknown): RiftboundClientSnapshotV1 | null {
  let decoded = value;
  if (typeof decoded === "string") {
    try {
      decoded = JSON.parse(decoded) as unknown;
    } catch {
      return null;
    }
  }
  const directState = readRiftboundState(decoded);
  if (directState) return { state: directState };
  if (!decoded || typeof decoded !== "object" || Array.isArray(decoded)) return null;

  const envelope = decoded as { state?: unknown; cardsMaps?: unknown };
  let nestedState = envelope.state;
  if (typeof nestedState === "string") {
    try {
      nestedState = JSON.parse(nestedState) as unknown;
    } catch {
      nestedState = null;
    }
  }
  const state = readRiftboundState(nestedState);
  const cardsMaps = isCardsMaps(envelope.cardsMaps) ? envelope.cardsMaps : undefined;
  return state || cardsMaps ? { state, ...(cardsMaps ? { cardsMaps } : {}) } : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCardsMaps(value: unknown): value is CardsMaps {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as { cardInstances?: unknown; owners?: unknown };
  return Boolean(
    candidate.cardInstances &&
    typeof candidate.cardInstances === "object" &&
    !Array.isArray(candidate.cardInstances) &&
    candidate.owners &&
    typeof candidate.owners === "object" &&
    !Array.isArray(candidate.owners),
  );
}

function initialZone(definition: RiftboundClientCardDefinitionV1 | undefined): RiftboundZone {
  const type = definition?.cardType.toLocaleLowerCase() ?? "";
  if (type.includes("legend")) return "legend";
  if (type.includes("battlefield")) return "battlefields";
  if (type.includes("rune")) return "runeDeck";
  return "deck";
}

function zoneKey(ownerId: string, zone: RiftboundTableZone): string {
  return `${ownerId}:${zone}`;
}

function zoneList(
  order: Record<string, string[]>,
  ownerId: string,
  zone: RiftboundTableZone,
): string[] {
  return (order[zoneKey(ownerId, zone)] ??= []);
}

function requireCard(state: RiftboundClientMatchStateV1, id: string): RiftboundClientCardV1 {
  const card = state.cards[id];
  if (!card) throw new Error(`Unknown card instance: ${id}`);
  return card;
}

function requireOwnedCard(
  state: RiftboundClientMatchStateV1,
  id: string,
  actorId: string,
): RiftboundClientCardV1 {
  const card = requireCard(state, id);
  requireOwner(actorId, card.controllerId ?? card.ownerId);
  return card;
}

function requireOwner(actorId: string, ownerId: string): void {
  if (actorId !== ownerId) {
    throw new Error("Players can only change their own cards and zones");
  }
}

function removeFromZone(state: RiftboundClientMatchStateV1, card: RiftboundClientCardV1): void {
  const list = zoneList(state.zoneOrder, card.locationId ?? card.ownerId, card.zone);
  const index = list.indexOf(card.id);
  if (index >= 0) list.splice(index, 1);
}
