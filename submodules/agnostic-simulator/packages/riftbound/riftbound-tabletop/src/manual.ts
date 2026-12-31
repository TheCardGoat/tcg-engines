import { tokenArtwork } from "./token-art.js";
import type {
  RiftboundClientCardV1,
  RiftboundClientMatchStateV1,
  RiftboundTableZone,
} from "./state.js";
import {
  basicRuneDomain,
  applyRuneAction,
  RIFTBOUND_POWER_TYPES,
  type RiftboundRunePool,
} from "./runes.js";

/** Durable human declarations. No card text, legal-target or victory evaluator lives here. */
export interface ManualCardState {
  controllerId?: string;
  locationId?: string;
  attachedTo?: string;
  sourceId?: string;
  token?: boolean;
  legendChoice?: string;
  mightOverride?: number;
  buff?: number;
  labels?: { text: string; count?: number }[];
  revealedTo?: string[];
  animationOverride?: { cardType?: string; might?: number };
}
export interface ChainEntry {
  id: string;
  actorId: string;
  sourceId?: string;
  physicalCardId?: string;
  text: string;
  repeat: number;
  flow: boolean;
  approvals: string[];
  destination: RiftboundTableZone;
  placement?: "top" | "bottom";
}
export interface Inspection {
  id: string;
  actorId: string;
  ownerId: string;
  zone: "deck" | "runeDeck";
  cards: string[];
  pileRevision: number;
  edge: "top" | "bottom";
  revealed: string[];
}
export interface ManualTableState {
  revision: number;
  branchId: string;
  pileRevisions: Record<string, number>;
  inspections: Record<string, Inspection>;
  recycled: Record<string, string[]>;
  chain: ChainEntry[];
  arrows: { id: string; actorId: string; source: string; target: string }[];
  fields: Record<string, { controllerId?: string; brush?: string }>;
  focus?: {
    id: string;
    field: string;
    actorId: string;
    holderId: string;
    passed: string[];
    optional: string[];
    stage: "open" | "response";
    resume?: { holderId: string; stage: "open" | "response" };
  };
  routine?: {
    id: string;
    actorId: string;
    stage: "beginning" | "complete";
    draw: number;
    channel: number;
  };
  extraTurns: string[];
  extraTurnSources?: Record<string, string>;
  extraTurnResume?: string;
  pendingTurn?: { id: string; from: string; to: string; observedTurn: number };
  preferences: Record<
    string,
    { stopAtBeginning: boolean; skipDraw: boolean; confirmHold: boolean; showXp: boolean }
  >;
  signals?: {
    id: string;
    actorId: string;
    kind: "ping" | "emote";
    x: number;
    y: number;
    label: string;
    expiresAt: number;
  }[];
  lastRoll?: { id?: string; actorId: string; sides: number; value: number };
}
export interface SourceRef {
  id: string;
  zone: RiftboundTableZone;
  locationId: string;
}
export type ManualOperation =
  | { kind: "mulligan"; cardIds: string[]; order: string[] }
  | { kind: "choose_legend"; cardId: string; name: string | null }
  | { kind: "end_turn"; id: string; observedTurn: number }
  | { kind: "signal"; id: string; signal: "ping" | "emote"; x: number; y: number; label: string }
  | {
      kind: "move";
      sources: SourceRef[];
      zone: RiftboundTableZone;
      locationId: string;
      placement: "top" | "bottom";
      ready: boolean;
      hidden: boolean;
      keepAnnotations: boolean;
      attachments?: "carry" | "detach";
      linkSourceId?: string;
      x?: number;
      y?: number;
    }
  | { kind: "control"; cardId: string; controllerId: string }
  | { kind: "attach"; cardId: string; targetId?: string }
  | {
      kind: "annotate";
      cardId: string;
      might: number | null;
      buff: number;
      damage: number;
      labels: { text: string; count?: number }[];
    }
  | { kind: "source_link"; cardId: string; sourceId?: string; unitMight?: number | null }
  | {
      kind: "token";
      id: string;
      cardId: string;
      sourceId?: string;
      zone: RiftboundTableZone;
      locationId: string;
      ready?: boolean;
    }
  | { kind: "duplicate"; cardId: string; id: string }
  | { kind: "reveal"; cardIds: string[]; audience: string[] }
  | {
      kind: "inspect";
      id: string;
      zone: "deck" | "runeDeck";
      edge: "top" | "bottom";
      count: number;
    }
  | { kind: "close_inspection"; id: string }
  | {
      kind: "extract";
      inspectionId: string;
      cardIds: string[];
      zone: "hand" | "discard" | "deck" | "banished" | "base" | "play";
      placement?: "top" | "bottom";
      ready?: boolean;
      recycleRemainder: boolean;
      order: string[];
    }
  | { kind: "shuffle_pile"; zone: "deck" | "runeDeck"; order: string[]; unrecycledOnly: boolean }
  | { kind: "recycle_trash"; order: string[] }
  | { kind: "chain_add"; id: string; sourceId?: string; physicalCardId?: string; text: string }
  | {
      kind: "chain_edit";
      id: string;
      repeat: number;
      flow: boolean;
      destination: RiftboundTableZone;
      placement?: "top" | "bottom";
    }
  | { kind: "chain_approve"; id: string; approved: boolean }
  | { kind: "chain_resolve"; id: string }
  | {
      kind: "arrow";
      id: string;
      source?: string;
      target?: string;
      clearSource?: string;
      clearAll?: boolean;
    }
  | { kind: "field"; field: string; controllerId?: string; brush?: string }
  | {
      kind: "focus";
      id: string;
      field: string;
      command: "open" | "pass" | "optional" | "dismiss" | "conquer";
      score: number;
      draw: number;
    }
  | { kind: "score"; playerId: string; value: number }
  | {
      kind: "routine";
      id: string;
      command: "start" | "continue";
      draw: number;
      channel: number;
      holdPoints: number;
      clearBuffs: boolean;
      readyBoard?: boolean;
      clearPool?: boolean;
    }
  | { kind: "extra_turn"; playerId: string; enabled: boolean; sourceId?: string }
  | {
      kind: "preferences";
      stopAtBeginning: boolean;
      skipDraw: boolean;
      confirmHold: boolean;
      showXp: boolean;
    }
  | {
      kind: "payment";
      energy: number;
      power: RiftboundRunePool["power"];
      exhaust: string[];
      recycle: string[];
      declaredEnergy: number;
      declaredPower: RiftboundRunePool["power"];
      note: string;
    }
  | { kind: "roll"; sides: number; value: number };
export interface RiftboundTabletopBatch {
  type: "tabletop";
  expectedRevision: number;
  branchId: string;
  operations: ManualOperation[];
  declaration?: string;
}
export const TABLE_ZONES: readonly RiftboundTableZone[] = [
  "base",
  "champion",
  "runeDeck",
  "battlefieldTwo",
  "deck",
  "hand",
  "play",
  "discard",
  "legend",
  "battlefields",
  "runes",
  "banished",
  "chain",
  "battlefieldThree",
];
export function manualState(state: RiftboundClientMatchStateV1): ManualTableState {
  return (state.manual ??= {
    revision: 0,
    branchId: "initial",
    pileRevisions: {},
    inspections: {},
    recycled: {},
    chain: [],
    arrows: [],
    fields: {},
    extraTurns: [],
    preferences: {},
  });
}
export function manualRevision(state: RiftboundClientMatchStateV1) {
  return state.manual?.revision ?? 0;
}
export function manualBranch(state: RiftboundClientMatchStateV1) {
  return state.manual?.branchId ?? "initial";
}
export function cardLocation(card: RiftboundClientCardV1) {
  return card.locationId ?? card.ownerId;
}
export function cardController(card: RiftboundClientCardV1) {
  return card.controllerId ?? card.ownerId;
}
const pileKey = (owner: string, zone: string) => `${owner}:${zone}`;
function list(state: RiftboundClientMatchStateV1, owner: string, zone: RiftboundTableZone) {
  return (state.zoneOrder[pileKey(owner, zone)] ??= []);
}
function seated(state: RiftboundClientMatchStateV1, player: string) {
  if (!state.players.includes(player)) throw new Error("Unknown seat");
}
function card(state: RiftboundClientMatchStateV1, id: string) {
  const c = state.cards[id];
  if (!c) throw new Error("Unknown card");
  return c;
}
function controlled(state: RiftboundClientMatchStateV1, id: string, actor: string) {
  const c = card(state, id);
  if (cardController(c) !== actor) throw new Error("Card is not controlled by actor");
  return c;
}
function amount(n: number, min = 0, max = 999) {
  if (!Number.isSafeInteger(n) || n < min || n > max) throw new Error("Amount out of range");
}
function unique(ids: string[]) {
  if (new Set(ids).size !== ids.length) throw new Error("Duplicate card ids");
}
function permutation(actual: string[], order: string[]) {
  unique(order);
  if (actual.length !== order.length || order.some((id) => !actual.includes(id)))
    throw new Error("Order must be an exact permutation");
}
function invalidate(state: RiftboundClientMatchStateV1, owner: string, zone: RiftboundTableZone) {
  if (zone !== "deck" && zone !== "runeDeck") return;
  const m = manualState(state),
    key = pileKey(owner, zone);
  m.pileRevisions[key] = (m.pileRevisions[key] ?? 0) + 1;
  for (const id of state.zoneOrder[key] ?? []) {
    const c = state.cards[id];
    if (c) c.revealedTo = [];
  }
  for (const [id, peek] of Object.entries(m.inspections))
    if (peek.ownerId === owner && peek.zone === zone) delete m.inspections[id];
}
function detach(state: RiftboundClientMatchStateV1, c: RiftboundClientCardV1) {
  const zone = list(state, cardLocation(c), c.zone),
    index = zone.indexOf(c.id);
  if (index < 0) throw new Error("Card is missing from its source");
  zone.splice(index, 1);
  invalidate(state, cardLocation(c), c.zone);
  for (const ids of Object.values(manualState(state).recycled)) {
    const i = ids.indexOf(c.id);
    if (i >= 0) ids.splice(i, 1);
  }
}
function relocate(
  state: RiftboundClientMatchStateV1,
  c: RiftboundClientCardV1,
  zone: RiftboundTableZone,
  location: string,
  top = true,
) {
  seated(state, location);
  if (!TABLE_ZONES.includes(zone)) throw new Error("Unknown destination");
  detach(state, c);
  if (c.zone === "chain" && zone !== "chain") {
    const m = manualState(state);
    m.chain = m.chain.filter((e) => e.physicalCardId !== c.id);
    if (!m.chain.length && m.focus?.resume) {
      m.focus.holderId = m.focus.resume.holderId;
      m.focus.stage = m.focus.resume.stage;
      delete m.focus.resume;
    }
  }
  c.zone = zone;
  c.locationId = location;
  if (["hand", "deck", "runeDeck", "discard", "banished"].includes(zone)) {
    if (location !== c.ownerId)
      throw new Error("Private and off-board destinations belong to the original owner");
    c.controllerId = c.ownerId;
    delete c.attachedTo;
    for (const child of Object.values(state.cards))
      if (child.attachedTo === c.id) delete child.attachedTo;
  }
  if (c.token && ["hand", "deck", "runeDeck", "discard", "banished"].includes(zone)) {
    delete state.cards[c.id];
    return;
  }
  const target = list(state, location, zone);
  if (top) target.push(c.id);
  else target.unshift(c.id);
  invalidate(state, location, zone);
}
function visible(state: RiftboundClientMatchStateV1, c: RiftboundClientCardV1, actor: string) {
  return (
    (c.ownerId === actor && c.zone !== "deck" && c.zone !== "runeDeck") ||
    c.revealedTo?.includes(actor) ||
    Object.values(state.manual?.inspections ?? {}).some(
      (i) => i.actorId === actor && i.cards.includes(c.id),
    ) ||
    (!["deck", "runeDeck", "hand"].includes(c.zone) && c.face === "up")
  );
}
export function applyTabletopBatch(
  state: RiftboundClientMatchStateV1,
  action: RiftboundTabletopBatch & { actorId: string; at: number },
): string {
  const m = manualState(state);
  if (action.expectedRevision !== m.revision || action.branchId !== m.branchId)
    throw new Error("Table changed; refresh the action");
  if (!action.operations.length || action.operations.length > 128)
    throw new Error("Invalid batch size");
  for (const operation of action.operations)
    applyOperation(state, action.actorId, operation, action.at);
  if (action.operations.some((op) => op.kind !== "signal")) m.revision++;
  assertTableIntegrity(state);
  return (
    action.declaration?.slice(0, 200) ||
    action.operations.map((op) => op.kind.replaceAll("_", " ")).join(", ")
  );
}
function applyOperation(
  state: RiftboundClientMatchStateV1,
  actor: string,
  op: ManualOperation,
  at: number,
): void {
  const m = manualState(state);
  switch (op.kind) {
    case "mulligan": {
      // Core Rules 117: set aside, draw replacements, then recycle the selected cards.
      // The player decides when to use this helper; it never advances the turn.
      unique(op.cardIds);
      amount(op.cardIds.length, 0, 2);
      permutation(op.cardIds, op.order);
      const selected = op.cardIds.map((id) => {
        const c = controlled(state, id, actor);
        if (c.ownerId !== actor || c.zone !== "hand" || c.token)
          throw new Error("Choose cards from your own hand");
        return c;
      });
      // Leave selected cards out of the deck until replacement draws are complete.
      if (list(state, actor, "deck").length < selected.length)
        throw new Error("Not enough cards for this helper; resolve the exception manually");
      draw(state, actor, selected.length);
      for (const id of op.order) {
        const c = card(state, id);
        relocate(state, c, "deck", actor, false);
        c.face = "down";
        c.revealedTo = [];
        c.counters = {};
      }
      m.recycled[pileKey(actor, "deck")] = [...op.order]
        .reverse()
        .concat(m.recycled[pileKey(actor, "deck")] ?? []);
      break;
    }
    case "choose_legend": {
      if (op.name === null) {
        delete controlled(state, op.cardId, actor).legendChoice;
        break;
      }
      if (!op.name.trim() || op.name.length > 80) throw new Error("Invalid declared legend name");
      controlled(state, op.cardId, actor).legendChoice = op.name.trim();
      break;
    }
    case "end_turn": {
      if (
        state.turn.actorId !== actor ||
        state.turn.number !== op.observedTurn ||
        m.pendingTurn ||
        m.routine?.stage === "beginning"
      )
        throw new Error("Turn declaration changed");
      const normalNext = state.players[(state.players.indexOf(actor) + 1) % state.players.length]!;
      if (m.extraTurns.length && !m.extraTurnResume) m.extraTurnResume = normalNext;
      m.pendingTurn = {
        id: op.id,
        from: actor,
        to: m.extraTurns[0] ?? m.extraTurnResume ?? normalNext,
        observedTurn: op.observedTurn,
      };
      break;
    }
    case "signal": {
      if (
        ![op.x, op.y].every((n) => Number.isFinite(n) && n >= 0 && n <= 1) ||
        op.label.length > 12
      )
        throw new Error("Invalid table signal");
      m.signals = [
        ...(m.signals ?? []).filter((s) => s.expiresAt > at).slice(-19),
        {
          id: op.id,
          actorId: actor,
          kind: op.signal,
          x: op.x,
          y: op.y,
          label: op.label,
          expiresAt: at + 1800,
        },
      ];
      break;
    }
    case "move": {
      seated(state, op.locationId);
      if (op.linkSourceId && !visible(state, card(state, op.linkSourceId), actor))
        throw new Error("Concealed source link");
      unique(op.sources.map((s) => s.id));
      const cards = op.sources.map((s) => {
        const c = controlled(state, s.id, actor);
        if (c.zone !== s.zone || cardLocation(c) !== s.locationId) throw new Error("Stale source");
        return c;
      });
      const carrying = new Set(cards.map((c) => c.id));
      if (op.attachments === "detach") {
        for (const c of Object.values(state.cards))
          if (c.attachedTo && carrying.has(c.attachedTo)) delete c.attachedTo;
      } else {
        for (let i = 0; i < cards.length; i++)
          for (const child of Object.values(state.cards))
            if (child.attachedTo === cards[i]!.id && !carrying.has(child.id)) {
              controlled(state, child.id, actor);
              carrying.add(child.id);
              cards.push(child);
            }
      }
      for (const c of cards) {
        if (c.attachedTo && !carrying.has(c.attachedTo)) delete c.attachedTo;
        relocate(
          state,
          c,
          op.zone,
          ["hand", "deck", "runeDeck", "discard", "banished"].includes(op.zone)
            ? c.ownerId
            : op.locationId,
          op.placement === "top",
        );
        c.rotation = op.ready ? 0 : 90;
        c.face = op.hidden || ["deck", "runeDeck"].includes(op.zone) ? "down" : "up";
        c.position = { x: op.x ?? 0, y: op.y ?? 0 };
        if (!op.keepAnnotations) {
          c.counters = {};
          delete c.stackId;
          delete c.mightOverride;
          delete c.buff;
          delete c.labels;
          delete c.animationOverride;
          delete c.legendChoice;
          delete c.sourceId;
        }
        if (op.linkSourceId) c.sourceId = op.linkSourceId;
        if (op.zone === "chain" && !m.chain.some((e) => e.physicalCardId === c.id)) {
          if (m.focus && !m.chain.length) {
            m.focus.resume = { holderId: m.focus.holderId, stage: m.focus.stage };
            m.focus.stage = "response";
          }
          m.chain.push({
            id: `physical:${m.branchId}:${m.revision}:${c.id}`,
            actorId: actor,
            sourceId: c.id,
            physicalCardId: c.id,
            text: op.hidden
              ? "Hidden physical card"
              : (state.cardDefinitions[c.cardId]?.name ?? "Physical card"),
            repeat: 1,
            flow: false,
            approvals: [],
            destination: "discard",
          });
        }
        if (["hand", "deck", "runeDeck"].includes(op.zone)) c.revealedTo = [];
      }
      break;
    }
    case "control": {
      const c = controlled(state, op.cardId, actor);
      seated(state, op.controllerId);
      if (["deck", "runeDeck", "hand"].includes(c.zone))
        throw new Error("Move card to the board before giving control");
      if (["base", "runes", "legend"].includes(c.zone)) relocate(state, c, c.zone, op.controllerId);
      c.controllerId = op.controllerId;
      break;
    }
    case "attach": {
      const c = controlled(state, op.cardId, actor);
      if (!op.targetId) {
        delete c.attachedTo;
        break;
      }
      const target = controlled(state, op.targetId, actor);
      let parent: RiftboundClientCardV1 | undefined = target;
      const seen = new Set<string>([c.id]);
      while (parent) {
        if (seen.has(parent.id)) throw new Error("Cyclic attachment");
        seen.add(parent.id);
        parent = parent.attachedTo ? card(state, parent.attachedTo) : undefined;
      }
      if (["deck", "runeDeck", "hand", "discard", "banished"].includes(target.zone))
        throw new Error("Attachment target must be on the board");
      relocate(state, c, target.zone, cardLocation(target));
      c.attachedTo = target.id;
      break;
    }
    case "annotate": {
      const c = controlled(state, op.cardId, actor);
      if (op.might !== null) amount(op.might, 0, 999);
      amount(op.buff, -999);
      amount(op.damage, 0);
      if (op.labels.length > 3) throw new Error("Choose a label to replace");
      for (const label of op.labels) {
        if (!label.text.trim() || label.text.length > 24) throw new Error("Invalid label");
        if (label.count !== undefined) amount(label.count, 1, 99);
      }
      c.mightOverride = op.might ?? undefined;
      if (op.buff) c.buff = op.buff;
      else delete c.buff;
      if (op.damage) c.counters.damage = op.damage;
      else delete c.counters.damage;
      c.labels = op.labels;
      break;
    }
    case "source_link": {
      const c = controlled(state, op.cardId, actor);
      if (op.sourceId) card(state, op.sourceId);
      c.sourceId = op.sourceId;
      if (op.unitMight === null) delete c.animationOverride;
      else if (op.unitMight !== undefined) {
        amount(op.unitMight);
        c.animationOverride = { cardType: "unit", might: op.unitMight };
      }
      break;
    }
    case "token": {
      if (state.cards[op.id]) throw new Error("Duplicate instance id");
      if (!state.cardDefinitions[op.cardId]) throw new Error("Unknown token definition");
      seated(state, op.locationId);
      if (!["base", "play", "battlefieldTwo", "battlefieldThree"].includes(op.zone))
        throw new Error("Tokens enter a board zone");
      if (op.sourceId) card(state, op.sourceId);
      const c: RiftboundClientCardV1 = {
        id: op.id,
        cardId: op.cardId,
        ownerId: actor,
        controllerId: actor,
        locationId: op.locationId,
        zone: op.zone,
        face: "up",
        rotation: op.ready === false ? 90 : 0,
        position: { x: 0, y: 0 },
        counters: {},
        token: true,
        sourceId: op.sourceId,
      };
      state.cards[c.id] = c;
      list(state, op.locationId, op.zone).push(c.id);
      break;
    }
    case "duplicate": {
      const source = controlled(state, op.cardId, actor);
      if (state.cards[op.id] || !visible(state, source, actor))
        throw new Error("Cannot duplicate card");
      const copy = structuredClone(source);
      copy.id = op.id;
      copy.token = true;
      copy.ownerId = actor;
      copy.controllerId = actor;
      if (["deck", "runeDeck", "discard", "banished"].includes(copy.zone)) {
        copy.zone = "base";
        copy.locationId = actor;
        copy.face = "up";
      }
      delete copy.attachedTo;
      state.cards[op.id] = copy;
      list(state, cardLocation(copy), copy.zone).push(copy.id);
      if (copy.zone === "chain")
        m.chain.push({
          id: `copy:${m.branchId}:${m.revision}:${copy.id}`,
          actorId: actor,
          sourceId: source.id,
          physicalCardId: copy.id,
          text:
            copy.face === "down"
              ? "Hidden physical copy"
              : (state.cardDefinitions[copy.cardId]?.name ?? "Physical copy"),
          repeat: 1,
          flow: false,
          approvals: [],
          destination: "discard",
        });
      break;
    }
    case "reveal": {
      unique(op.cardIds);
      for (const recipient of op.audience) seated(state, recipient);
      for (const id of op.cardIds) {
        const c = controlled(state, id, actor);
        if (
          ["deck", "runeDeck"].includes(c.zone) &&
          !Object.values(m.inspections).some((i) => i.actorId === actor && i.cards.includes(id))
        )
          throw new Error("Inspect the pile before revealing its cards");
        c.revealedTo = [...new Set(op.audience)];
        for (const peek of Object.values(m.inspections))
          if (peek.cards.includes(id))
            peek.revealed = op.audience.some((seat) => seat !== actor)
              ? [...new Set([...peek.revealed, id])]
              : peek.revealed.filter((known) => known !== id);
      }
      break;
    }
    case "inspect": {
      amount(op.count, 1, 100);
      if (m.inspections[op.id]) throw new Error("Inspection id already exists");
      const cards = list(state, actor, op.zone);
      for (const [id, previous] of Object.entries(m.inspections))
        if (previous.actorId === actor && previous.zone === op.zone) delete m.inspections[id];
      m.inspections[op.id] = {
        id: op.id,
        actorId: actor,
        ownerId: actor,
        zone: op.zone,
        cards: op.edge === "top" ? cards.slice(-op.count).reverse() : cards.slice(0, op.count),
        edge: op.edge,
        pileRevision: m.pileRevisions[pileKey(actor, op.zone)] ?? 0,
        revealed: [],
      };
      break;
    }
    case "close_inspection": {
      if (m.inspections[op.id]?.actorId !== actor) throw new Error("Unknown inspection");
      delete m.inspections[op.id];
      break;
    }
    case "extract": {
      const peek = m.inspections[op.inspectionId];
      if (
        !peek ||
        peek.actorId !== actor ||
        peek.pileRevision !== (m.pileRevisions[pileKey(actor, peek.zone)] ?? 0)
      )
        throw new Error("Inspection expired");
      unique(op.cardIds);
      if (op.cardIds.some((id) => !peek.cards.includes(id)))
        throw new Error("Card is outside inspection");
      const remainder = peek.cards.filter((id) => !op.cardIds.includes(id));
      if (op.recycleRemainder) permutation(remainder, op.order);
      for (const id of op.cardIds) {
        const c = controlled(state, id, actor);
        relocate(state, c, op.zone, c.ownerId, op.placement !== "bottom");
        c.face = op.zone === "deck" ? "down" : "up";
        if (op.zone === "base" || op.zone === "play") {
          const ready =
            op.ready ?? state.cardDefinitions[c.cardId]?.cardType.toLowerCase().includes("gear");
          c.rotation = ready ? 0 : 90;
        }
      }
      if (op.zone === "deck" && op.placement === "bottom")
        m.recycled[pileKey(actor, "deck")] = [...op.cardIds]
          .reverse()
          .concat(m.recycled[pileKey(actor, "deck")] ?? []);
      if (op.recycleRemainder) {
        for (const id of op.order) {
          const c = controlled(state, id, actor);
          relocate(state, c, peek.zone, actor, false);
          c.face = "down";
        }
        m.recycled[pileKey(actor, peek.zone)] = [...op.order]
          .reverse()
          .concat(m.recycled[pileKey(actor, peek.zone)] ?? []);
      }
      delete m.inspections[op.inspectionId];
      break;
    }
    case "shuffle_pile": {
      const key = pileKey(actor, op.zone),
        current = list(state, actor, op.zone),
        recycled = op.unrecycledOnly ? (m.recycled[key] ?? []) : [];
      const upper = current.filter((id) => !recycled.includes(id));
      permutation(upper, op.order);
      state.zoneOrder[key] = [...current.filter((id) => recycled.includes(id)), ...op.order];
      if (!op.unrecycledOnly) m.recycled[key] = [];
      invalidate(state, actor, op.zone);
      break;
    }
    case "recycle_trash": {
      const trash = [...list(state, actor, "discard")];
      permutation(trash, op.order);
      for (const id of op.order) {
        const c = controlled(state, id, actor);
        relocate(state, c, "deck", c.ownerId, false);
        c.face = "down";
        c.revealedTo = [];
      }
      break;
    }
    case "chain_add": {
      if (m.chain.some((e) => e.id === op.id)) throw new Error("Duplicate chain id");
      if (op.sourceId && !visible(state, card(state, op.sourceId), actor))
        throw new Error("Source is concealed");
      if (op.physicalCardId) {
        if (m.chain.some((e) => e.physicalCardId === op.physicalCardId))
          throw new Error("Physical card already has a chain entry");
        const c = controlled(state, op.physicalCardId, actor);
        relocate(state, c, "chain", actor);
        c.face = "up";
      }
      if (!op.text.trim() || op.text.length > 200) throw new Error("Invalid effect description");
      if (m.focus) {
        if (!m.chain.length) m.focus.resume = { holderId: m.focus.holderId, stage: m.focus.stage };
        m.focus.holderId = actor;
        m.focus.stage = "response";
        m.focus.passed = [];
      }
      m.chain.push({
        id: op.id,
        actorId: actor,
        sourceId: op.sourceId,
        physicalCardId: op.physicalCardId,
        text: op.text,
        repeat: 1,
        flow: false,
        approvals: [],
        destination: "discard",
      });
      break;
    }
    case "chain_edit": {
      const entry = m.chain.find((e) => e.id === op.id);
      if (!entry || entry.actorId !== actor) throw new Error("Unknown own chain entry");
      amount(op.repeat, 1, 99);
      entry.repeat = op.repeat;
      entry.flow = op.flow;
      entry.destination = op.destination;
      entry.placement = op.placement;
      entry.approvals = [];
      break;
    }
    case "chain_approve": {
      const entry = m.chain.find((e) => e.id === op.id);
      if (!entry) throw new Error("Unknown chain entry");
      entry.approvals = entry.approvals.filter((id) => id !== actor);
      if (op.approved) entry.approvals.push(actor);
      break;
    }
    case "chain_resolve": {
      const entry = m.chain.at(-1);
      if (!entry || entry.id !== op.id) throw new Error("Chain top changed");
      if (entry.actorId !== actor || !state.players.every((id) => entry.approvals.includes(id)))
        throw new Error("Entry needs its author and all approvals");
      m.chain.pop();
      if (m.chain.at(-1)) m.chain.at(-1)!.approvals = [];
      if (entry.physicalCardId) {
        const c = card(state, entry.physicalCardId);
        if (c.zone !== "chain") throw new Error("Physical spell moved");
        relocate(state, c, entry.destination, c.ownerId, entry.placement !== "bottom");
        c.face = ["deck", "runeDeck"].includes(c.zone) ? "down" : "up";
      }
      m.arrows = m.arrows.filter((a) => a.source !== entry.id);
      if (!m.chain.length && m.focus?.resume) {
        m.focus.holderId = m.focus.resume.holderId;
        m.focus.stage = m.focus.resume.stage;
        delete m.focus.resume;
      }
      break;
    }
    case "arrow": {
      m.arrows = m.arrows.filter(
        (a) =>
          !(
            a.actorId === actor &&
            (op.clearAll || (op.clearSource && a.source === op.clearSource) || a.id === op.id)
          ),
      );
      if (op.source && op.target) {
        const known = (id: string) =>
          m.chain.some((e) => e.id === id) ||
          ["play", "battlefieldTwo", "battlefieldThree", "base", "legend"].includes(id) ||
          (state.cards[id] && visible(state, state.cards[id], actor));
        if (!known(op.source) || !known(op.target))
          throw new Error("Concealed or unknown arrow endpoint");
        m.arrows.push({ id: op.id, actorId: actor, source: op.source, target: op.target });
      }
      break;
    }
    case "field": {
      if (!["play", "battlefieldTwo", "battlefieldThree"].includes(op.field))
        throw new Error("Unknown battlefield");
      if (op.controllerId) seated(state, op.controllerId);
      if (op.brush && op.brush.length > 24) throw new Error("Brush too long");
      m.fields[op.field] = { controllerId: op.controllerId, brush: op.brush };
      break;
    }
    case "focus": {
      amount(op.score, 0, 99);
      amount(op.draw, 0, 100);
      if (!["play", "battlefieldTwo", "battlefieldThree"].includes(op.field))
        throw new Error("Unknown battlefield");
      if (op.command === "open") {
        if (m.focus) throw new Error("Finish the current focus declaration");
        m.focus = {
          id: op.id,
          field: op.field,
          actorId: actor,
          holderId: actor,
          passed: [],
          optional: [],
          stage: "open",
        };
        break;
      }
      const focus = m.focus;
      if (!focus || focus.id !== op.id || focus.field !== op.field)
        throw new Error("Focus declaration changed");
      if (op.command === "dismiss") {
        if (focus.actorId !== actor) throw new Error("Only initiator can dismiss");
        delete m.focus;
      } else if (op.command === "optional") {
        focus.optional = focus.optional.includes(actor)
          ? focus.optional.filter((id) => id !== actor)
          : [...focus.optional, actor];
      } else if (op.command === "pass") {
        if (focus.holderId !== actor) throw new Error("Focus is held by another player");
        focus.passed = [...new Set([...focus.passed, actor])];
        const next = state.players
          .slice(state.players.indexOf(actor) + 1)
          .concat(state.players.slice(0, state.players.indexOf(actor) + 1));
        focus.holderId =
          next.find((id) => id === focus.actorId || !focus.optional.includes(id)) ?? focus.actorId;
        focus.stage = "response";
      } else {
        if (focus.actorId !== actor || m.chain.length)
          throw new Error("Resolve the chain, then the initiator confirms the declaration");
        m.fields[op.field] = { ...m.fields[op.field], controllerId: actor };
        state.scores = { ...state.scores, [actor]: (state.scores?.[actor] ?? 0) + op.score };
        draw(state, actor, op.draw);
        delete m.focus;
      }
      break;
    }
    case "score": {
      seated(state, op.playerId);
      if (op.playerId !== actor) throw new Error("Only own score can be changed");
      amount(op.value, 0, 99);
      state.scores = { ...state.scores, [op.playerId]: op.value };
      break;
    }
    case "routine": {
      amount(op.draw, 0, 100);
      amount(op.channel, 0, 100);
      amount(op.holdPoints, 0, 99);
      if (op.command === "start") {
        if (m.routine?.id === op.id) throw new Error("Routine identity was already used");
        if (m.routine?.stage === "beginning")
          throw new Error("Continue the pending beginning step");
        const queued = m.extraTurns[0],
          currentIndex = state.players.indexOf(state.turn.actorId ?? actor);
        const nextActor =
          m.pendingTurn?.to ??
          queued ??
          m.extraTurnResume ??
          (state.turn.actorId ? state.players[(currentIndex + 1) % state.players.length] : actor);
        if (actor !== nextActor) throw new Error("Next player starts their declared turn");
        const consumedExtra = queued === actor;
        if (consumedExtra) {
          m.extraTurns.shift();
          if (m.extraTurnSources) delete m.extraTurnSources[actor];
        } else if (m.extraTurnResume === actor) delete m.extraTurnResume;
        delete m.pendingTurn;
        state.turn = { number: state.turn.number + 1, actorId: actor, startedAt: at };
        for (const c of Object.values(state.cards))
          if (
            cardController(c) === actor &&
            ["base", "play", "battlefieldTwo", "battlefieldThree", "runes", "legend"].includes(
              c.zone,
            )
          ) {
            if (op.readyBoard !== false) c.rotation = 0;
            if (op.clearBuffs) {
              delete c.buff;
              c.counters.damage = 0;
            }
          }
        if (op.clearPool !== false) applyRuneAction(state, actor, { type: "clear_rune_pool" });
        m.routine = {
          id: op.id,
          actorId: actor,
          stage: "beginning",
          draw: m.preferences[actor]?.skipDraw ? 0 : op.draw,
          channel: op.channel,
        };
        if (m.preferences[actor]?.stopAtBeginning) break;
      } else if (
        !m.routine ||
        m.routine.id !== op.id ||
        m.routine.actorId !== actor ||
        m.routine.stage !== "beginning"
      )
        throw new Error("Beginning step changed or already continued");
      if (!m.routine) throw new Error("No beginning step");
      if (m.routine.channel) {
        applyRuneAction(state, actor, {
          type: "channel_runes",
          count: m.routine.channel,
          exhausted: false,
        });
        invalidate(state, actor, "runeDeck");
      }
      draw(state, actor, m.routine.draw);
      m.routine.stage = "complete";
      state.scores = { ...state.scores, [actor]: (state.scores?.[actor] ?? 0) + op.holdPoints };
      break;
    }
    case "extra_turn": {
      seated(state, op.playerId);
      if (op.playerId !== actor) throw new Error("Declare your own extra turn");
      m.extraTurns = m.extraTurns.filter((id) => id !== actor);
      if (m.extraTurnSources) delete m.extraTurnSources[actor];
      if (op.sourceId && !m.chain.some((e) => e.id === op.sourceId))
        throw new Error("Extra-turn source entry changed");
      if (op.enabled && op.sourceId) (m.extraTurnSources ??= {})[actor] = op.sourceId;
      if (op.enabled) m.extraTurns.push(actor);
      break;
    }
    case "preferences": {
      m.preferences[actor] = {
        stopAtBeginning: op.stopAtBeginning,
        skipDraw: op.skipDraw,
        confirmHold: op.confirmHold,
        showXp: op.showXp,
      };
      break;
    }
    case "payment": {
      amount(op.energy);
      amount(op.declaredEnergy);
      unique(op.exhaust);
      unique(op.recycle);
      // The user explicitly selects every source. No inferred printed discounts or special abilities.
      for (const id of op.exhaust)
        applyRuneAction(state, actor, { type: "use_rune", cardId: id, resource: "energy" });
      for (const id of op.recycle) {
        const ownerId = card(state, id).ownerId;
        applyRuneAction(state, actor, { type: "use_rune", cardId: id, resource: "power" });
        invalidate(state, ownerId, "runeDeck");
      }
      if (op.declaredEnergy || Object.values(op.declaredPower).some(Boolean)) {
        if (!op.note.trim()) throw new Error("Describe the declared special source");
        applyRuneAction(state, actor, {
          type: "add_rune_resources",
          energy: op.declaredEnergy,
          power: op.declaredPower,
        });
      }
      applyRuneAction(state, actor, {
        type: "spend_rune_resources",
        energy: op.energy,
        power: op.power,
      });
      break;
    }
    case "roll": {
      if (![2, 4, 6, 8, 10, 12, 20].includes(op.sides)) throw new Error("Unsupported die");
      amount(op.value, 1, op.sides);
      m.lastRoll = {
        id: `${m.branchId}:${m.revision}`,
        actorId: actor,
        sides: op.sides,
        value: op.value,
      };
      break;
    }
  }
}
function draw(state: RiftboundClientMatchStateV1, actor: string, count: number) {
  for (let i = 0; i < count; i++) {
    const id = list(state, actor, "deck").at(-1);
    if (!id) break;
    const c = card(state, id);
    relocate(state, c, "hand", actor);
    c.face = "up";
    c.revealedTo = [];
  }
}
/** Structural invariants only. A rules-illegal but consensual table is valid. */
export function assertTableIntegrity(state: RiftboundClientMatchStateV1) {
  if (state.targetScore !== undefined) amount(state.targetScore, 1, 99);
  for (const [seat, team] of Object.entries(state.teams ?? {}))
    if (!state.players.includes(seat) || !team.trim()) throw new Error("Invalid team declaration");
  if (new Set(state.players).size !== state.players.length) throw new Error("Duplicate seats");
  for (const [seat, score] of Object.entries(state.scores ?? {})) {
    seated(state, seat);
    amount(score, 0, 99);
  }
  const physical = (state.manual?.chain ?? []).flatMap((e) =>
    e.physicalCardId ? [e.physicalCardId] : [],
  );
  if (
    new Set(physical).size !== physical.length ||
    physical.some((id) => state.cards[id]?.zone !== "chain")
  )
    throw new Error("Invalid physical chain conservation");
  const seen = new Set<string>();
  for (const [key, ids] of Object.entries(state.zoneOrder))
    for (const id of ids) {
      const c = state.cards[id];
      if (!c || seen.has(id) || key !== pileKey(cardLocation(c), c.zone))
        throw new Error("Invalid card conservation");
      seen.add(id);
    }
  for (const c of Object.values(state.cards)) {
    if (
      !seen.has(c.id) ||
      !state.players.includes(c.ownerId) ||
      !state.players.includes(cardController(c))
    )
      throw new Error("Invalid card identity");
    if (c.zone === "chain" && !physical.includes(c.id))
      throw new Error("Missing physical chain entry");
    if (c.token && (c.zone === "deck" || c.zone === "runeDeck"))
      throw new Error("Token cannot enter a registered pile");
    if (!Number.isFinite(c.position.x) || !Number.isFinite(c.position.y))
      throw new Error("Nonfinite position");
    for (const n of Object.values(c.counters)) amount(n, -999);
    if (!state.players.includes(cardLocation(c))) throw new Error("Unknown card location");
    if (c.mightOverride !== undefined) amount(c.mightOverride);
    if (c.buff !== undefined) amount(c.buff, -999);
    if (c.revealedTo?.some((id) => !state.players.includes(id)))
      throw new Error("Unknown reveal audience");
    const ancestry = new Set([c.id]);
    let parent = c.attachedTo;
    while (parent) {
      if (ancestry.has(parent) || !state.cards[parent]) throw new Error("Invalid attachment graph");
      ancestry.add(parent);
      parent = state.cards[parent]!.attachedTo;
    }
  }
}

// Strict wire decoding keeps malformed payloads out of the reducer without type assertions.
function record(v: unknown): Record<string, unknown> {
  if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error("Expected object");
  return Object.fromEntries(Object.entries(v));
}
function str(v: unknown): string {
  if (typeof v !== "string" || !v.trim() || v.length > 500)
    throw new Error("Expected bounded string");
  return v;
}
function num(v: unknown): number {
  if (typeof v !== "number" || !Number.isFinite(v)) throw new Error("Expected finite number");
  return v;
}
function bool(v: unknown): boolean {
  if (typeof v !== "boolean") throw new Error("Expected boolean");
  return v;
}
function arr(v: unknown): unknown[] {
  if (!Array.isArray(v) || v.length > 500) throw new Error("Expected bounded array");
  return v;
}
function strings(v: unknown): string[] {
  return arr(v).map(str);
}
function optionalString(v: unknown) {
  return v === undefined ? undefined : str(v);
}
function zone(v: unknown): RiftboundTableZone {
  const result = TABLE_ZONES.find((z) => z === v);
  if (!result) throw new Error("Unknown zone");
  return result;
}
function pile(v: unknown): "deck" | "runeDeck" {
  if (v !== "deck" && v !== "runeDeck") throw new Error("Expected pile");
  return v;
}
function power(v: unknown): RiftboundRunePool["power"] {
  const result: RiftboundRunePool["power"] = {};
  for (const [key, n] of Object.entries(record(v))) {
    const domain = RIFTBOUND_POWER_TYPES.find((d) => d === key);
    if (!domain) throw new Error("Unknown domain");
    result[domain] = num(n);
  }
  return result;
}
export function readManualOperation(value: unknown): ManualOperation {
  const p = record(value);
  switch (p.kind) {
    case "mulligan":
      return { kind: "mulligan", cardIds: strings(p.cardIds), order: strings(p.order) };
    case "choose_legend":
      return {
        kind: "choose_legend",
        cardId: str(p.cardId),
        name: p.name === null ? null : str(p.name),
      };
    case "end_turn":
      return { kind: "end_turn", id: str(p.id), observedTurn: num(p.observedTurn) };
    case "signal": {
      if (p.signal !== "ping" && p.signal !== "emote") throw new Error("Unknown signal");
      return {
        kind: "signal",
        id: str(p.id),
        signal: p.signal,
        x: num(p.x),
        y: num(p.y),
        label: typeof p.label === "string" ? p.label : "",
      };
    }
    case "move": {
      const placement = p.placement;
      if (p.attachments !== undefined && p.attachments !== "carry" && p.attachments !== "detach")
        throw new Error("Unknown attachment disposition");
      if (placement !== "top" && placement !== "bottom") throw new Error("Invalid placement");
      return {
        kind: "move",
        sources: arr(p.sources).map((v) => {
          const s = record(v);
          return { id: str(s.id), zone: zone(s.zone), locationId: str(s.locationId) };
        }),
        zone: zone(p.zone),
        locationId: str(p.locationId),
        placement,
        ready: bool(p.ready),
        hidden: bool(p.hidden),
        keepAnnotations: bool(p.keepAnnotations),
        linkSourceId: optionalString(p.linkSourceId),
        ...(p.attachments === "carry" || p.attachments === "detach"
          ? { attachments: p.attachments }
          : {}),
        ...(p.x === undefined ? {} : { x: num(p.x) }),
        ...(p.y === undefined ? {} : { y: num(p.y) }),
      };
    }
    case "control":
      return { kind: "control", cardId: str(p.cardId), controllerId: str(p.controllerId) };
    case "attach":
      return { kind: "attach", cardId: str(p.cardId), targetId: optionalString(p.targetId) };
    case "source_link":
      return {
        kind: "source_link",
        cardId: str(p.cardId),
        sourceId: optionalString(p.sourceId),
        ...(p.unitMight === undefined
          ? {}
          : { unitMight: p.unitMight === null ? null : num(p.unitMight) }),
      };
    case "annotate":
      return {
        kind: "annotate",
        cardId: str(p.cardId),
        might: p.might === null ? null : num(p.might),
        buff: num(p.buff),
        damage: num(p.damage),
        labels: arr(p.labels).map((v) => {
          const l = record(v);
          return { text: str(l.text), ...(l.count === undefined ? {} : { count: num(l.count) }) };
        }),
      };
    case "token":
      return {
        kind: "token",
        id: str(p.id),
        cardId: str(p.cardId),
        sourceId: optionalString(p.sourceId),
        zone: zone(p.zone),
        locationId: str(p.locationId),
        ready: p.ready === undefined ? undefined : bool(p.ready),
      };
    case "duplicate":
      return { kind: "duplicate", cardId: str(p.cardId), id: str(p.id) };
    case "reveal":
      return { kind: "reveal", cardIds: strings(p.cardIds), audience: strings(p.audience) };
    case "inspect": {
      if (p.edge !== "top" && p.edge !== "bottom") throw new Error("Unknown edge");
      return {
        kind: "inspect",
        id: str(p.id),
        zone: pile(p.zone),
        edge: p.edge,
        count: num(p.count),
      };
    }
    case "close_inspection":
      return { kind: "close_inspection", id: str(p.id) };
    case "extract": {
      if (p.placement !== undefined && p.placement !== "top" && p.placement !== "bottom")
        throw new Error("Unknown extraction placement");
      if (
        p.zone !== "hand" &&
        p.zone !== "deck" &&
        p.zone !== "discard" &&
        p.zone !== "banished" &&
        p.zone !== "base" &&
        p.zone !== "play"
      )
        throw new Error("Unknown extraction destination");
      return {
        kind: "extract",
        inspectionId: str(p.inspectionId),
        ...(p.placement === "top" || p.placement === "bottom" ? { placement: p.placement } : {}),
        ...(p.ready === undefined ? {} : { ready: bool(p.ready) }),
        cardIds: strings(p.cardIds),
        zone: p.zone,
        recycleRemainder: bool(p.recycleRemainder),
        order: strings(p.order),
      };
    }
    case "shuffle_pile":
      return {
        kind: "shuffle_pile",
        zone: pile(p.zone),
        order: strings(p.order),
        unrecycledOnly: bool(p.unrecycledOnly),
      };
    case "recycle_trash":
      return { kind: "recycle_trash", order: strings(p.order) };
    case "chain_add":
      return {
        kind: "chain_add",
        id: str(p.id),
        sourceId: optionalString(p.sourceId),
        physicalCardId: optionalString(p.physicalCardId),
        text: str(p.text),
      };
    case "chain_edit":
      if (p.placement !== undefined && p.placement !== "top" && p.placement !== "bottom")
        throw new Error("Unknown placement");
      return {
        kind: "chain_edit",
        id: str(p.id),
        repeat: num(p.repeat),
        flow: bool(p.flow),
        destination: zone(p.destination),
        placement: p.placement,
      };
    case "chain_approve":
      return { kind: "chain_approve", id: str(p.id), approved: bool(p.approved) };
    case "chain_resolve":
      return { kind: "chain_resolve", id: str(p.id) };
    case "arrow":
      return {
        kind: "arrow",
        id: str(p.id),
        source: optionalString(p.source),
        target: optionalString(p.target),
        clearSource: optionalString(p.clearSource),
        ...(p.clearAll === undefined ? {} : { clearAll: bool(p.clearAll) }),
      };
    case "field":
      return {
        kind: "field",
        field: str(p.field),
        controllerId: optionalString(p.controllerId),
        brush: optionalString(p.brush),
      };
    case "focus": {
      const command = p.command;
      if (
        command !== "open" &&
        command !== "pass" &&
        command !== "optional" &&
        command !== "dismiss" &&
        command !== "conquer"
      )
        throw new Error("Unknown focus command");
      return {
        kind: "focus",
        id: str(p.id),
        field: str(p.field),
        command,
        score: num(p.score),
        draw: num(p.draw),
      };
    }
    case "score":
      return { kind: "score", playerId: str(p.playerId), value: num(p.value) };
    case "routine": {
      if (p.command !== "start" && p.command !== "continue")
        throw new Error("Unknown routine step");
      return {
        kind: "routine",
        id: str(p.id),
        command: p.command,
        draw: num(p.draw),
        channel: num(p.channel),
        holdPoints: num(p.holdPoints),
        clearBuffs: bool(p.clearBuffs),
        readyBoard: p.readyBoard === undefined ? undefined : bool(p.readyBoard),
        clearPool: p.clearPool === undefined ? undefined : bool(p.clearPool),
      };
    }
    case "extra_turn":
      return {
        kind: "extra_turn",
        playerId: str(p.playerId),
        enabled: bool(p.enabled),
        sourceId: optionalString(p.sourceId),
      };
    case "preferences":
      return {
        kind: "preferences",
        stopAtBeginning: bool(p.stopAtBeginning),
        skipDraw: bool(p.skipDraw),
        confirmHold: bool(p.confirmHold),
        showXp: bool(p.showXp),
      };
    case "payment":
      return {
        kind: "payment",
        energy: num(p.energy),
        power: power(p.power),
        exhaust: strings(p.exhaust),
        recycle: strings(p.recycle),
        declaredEnergy: num(p.declaredEnergy),
        declaredPower: power(p.declaredPower),
        note: typeof p.note === "string" ? p.note.slice(0, 200) : "",
      };
    case "roll":
      return { kind: "roll", sides: num(p.sides), value: num(p.value) };
    default:
      throw new Error("Unknown tabletop operation");
  }
}
export function readTabletopBatch(payload: Record<string, unknown>): RiftboundTabletopBatch {
  return {
    type: "tabletop",
    expectedRevision: num(payload.expectedRevision),
    branchId: str(payload.branchId),
    operations: arr(payload.operations).map(readManualOperation),
    declaration: optionalString(payload.declaration),
  };
}

export function invalidateChangedPiles(
  before: RiftboundClientMatchStateV1,
  after: RiftboundClientMatchStateV1,
) {
  for (const owner of after.players)
    for (const zone of ["deck", "runeDeck"] as const) {
      const key = pileKey(owner, zone);
      if (
        JSON.stringify(before.zoneOrder[key] ?? []) !== JSON.stringify(after.zoneOrder[key] ?? [])
      )
        invalidate(after, owner, zone);
    }
}
/** Pile handles change with private order and branch, rather than exposing canonical bindings. */
function pileHandles(state: RiftboundClientMatchStateV1) {
  const canonicalToHandle = new Map<string, string>();
  for (const owner of state.players)
    for (const zone of ["deck", "runeDeck"] as const) {
      const key = pileKey(owner, zone),
        revision = state.manual?.pileRevisions[key] ?? 0;
      (state.zoneOrder[key] ?? []).forEach((id, index) =>
        canonicalToHandle.set(
          id,
          `pile@${manualBranch(state)}:${revision}:${encodeURIComponent(owner)}:${zone}:${index}`,
        ),
      );
    }
  return canonicalToHandle;
}
export function resolveManualCardHandle(state: RiftboundClientMatchStateV1, id: string): string {
  if (!id.startsWith("pile@")) return id;
  for (const [canonical, handle] of pileHandles(state)) if (handle === id) return canonical;
  throw new Error("Private pile handle expired");
}
/** Only identity-bearing fields are translated. Player prose is never interpreted as an id. */
export function resolveManualPayload(
  state: RiftboundClientMatchStateV1,
  payload: Record<string, unknown>,
): Record<string, unknown> {
  const ids = new Set([
    "id",
    "cardId",
    "sourceId",
    "physicalCardId",
    "targetId",
    "clearSource",
    "source",
    "target",
    "linkSourceId",
  ]);
  const lists = new Set(["order", "cardIds", "exhaust", "recycle"]);
  const visit = (value: unknown, key: string): unknown => {
    if (typeof value === "string" && ids.has(key)) return resolveManualCardHandle(state, value);
    if (Array.isArray(value))
      return value.map((v) =>
        lists.has(key) && typeof v === "string" ? resolveManualCardHandle(state, v) : visit(v, ""),
      );
    if (value && typeof value === "object")
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, visit(v, k)]));
    return value;
  };
  return Object.fromEntries(Object.entries(payload).map(([k, v]) => [k, visit(v, k)]));
}
/** Projection is shared by practice and hosted transport. Canonical shuffled order stays private. */
export function projectManualTable(
  state: RiftboundClientMatchStateV1,
  viewerId: string | null,
): RiftboundClientMatchStateV1 {
  const projected = structuredClone(state),
    definitions = new Set<string>(),
    concealedIds = new Set<string>();
  const authorized = new Set(
    Object.values(state.manual?.inspections ?? {})
      .filter((i) => i.actorId === viewerId)
      .flatMap((i) => i.cards),
  );
  const handles = pileHandles(state),
    alias = (id: string) => handles.get(id) ?? id;
  for (const c of Object.values(projected.cards)) {
    const grant = viewerId !== null && (c.revealedTo?.includes(viewerId) || authorized.has(c.id));
    const concealed =
      !grant &&
      (["deck", "runeDeck"].includes(c.zone) ||
        (c.ownerId !== viewerId && (c.zone === "hand" || c.face === "down")));
    if (concealed) {
      concealedIds.add(c.id);
      c.cardId = "hidden";
      c.counters = {};
      delete c.labels;
      delete c.mightOverride;
      delete c.buff;
      delete c.sourceId;
      delete c.animationOverride;
      delete c.legendChoice;
    } else definitions.add(c.cardId);
    c.revealedTo = c.revealedTo?.filter((id) => id === viewerId);
  }
  for (const c of Object.values(projected.cards)) {
    if (c.sourceId) c.sourceId = concealedIds.has(c.sourceId) ? undefined : alias(c.sourceId);
    if (c.attachedTo)
      c.attachedTo = concealedIds.has(c.attachedTo) ? undefined : alias(c.attachedTo);
    c.id = alias(c.id);
  }
  projected.cards = Object.fromEntries(Object.values(projected.cards).map((c) => [c.id, c]));
  projected.zoneOrder = Object.fromEntries(
    Object.entries(projected.zoneOrder).map(([key, ids]) => [key, ids.map(alias)]),
  );
  // The common token catalog is public and must remain available before a token
  // exists, including for optimistic application of a confirmed helper.
  projected.cardDefinitions = {
    ...MANUAL_TOKEN_DEFINITIONS,
    ...Object.fromEntries(
      Object.entries(projected.cardDefinitions)
        .filter(([id]) => definitions.has(id))
        .map(([id, definition]) => {
          const imageUrl = MANUAL_TOKEN_DEFINITIONS[id]?.imageUrl;
          return [id, imageUrl ? { ...definition, imageUrl } : definition];
        }),
    ),
  };
  if (projected.manual) {
    projected.manual.inspections = Object.fromEntries(
      Object.entries(projected.manual.inspections)
        .filter(([, i]) => i.actorId === viewerId)
        .map(([id, i]) => [
          id,
          { ...i, cards: i.cards.map(alias), revealed: i.revealed.map(alias) },
        ]),
    );
    projected.manual.recycled = Object.fromEntries(
      Object.entries(projected.manual.recycled).map(([key, ids]) => [key, ids.map(alias)]),
    );
    projected.manual.chain = projected.manual.chain.map((e) => ({
      ...e,
      sourceId: e.sourceId && !concealedIds.has(e.sourceId) ? alias(e.sourceId) : undefined,
      physicalCardId: e.physicalCardId ? alias(e.physicalCardId) : undefined,
    }));
    projected.manual.arrows = projected.manual.arrows
      .filter((a) => !concealedIds.has(a.source) && !concealedIds.has(a.target))
      .map((a) => ({ ...a, source: alias(a.source), target: alias(a.target) }));
  }
  return projected;
}

/** Calculator for a player-declared cost. Does not play cards or evaluate their text. */
export function planManualPayment(
  state: RiftboundClientMatchStateV1,
  actor: string,
  energy: number,
  requested: RiftboundRunePool["power"],
): Extract<ManualOperation, { kind: "payment" }> {
  amount(energy);
  const pool = state.runePools?.[actor] ?? { energy: 0, power: {} };
  const runes = Object.values(state.cards).filter(
    (c) =>
      cardController(c) === actor &&
      c.zone === "runes" &&
      c.face === "up" &&
      basicRuneDomain(state.cardDefinitions[c.cardId]),
  );
  const remaining = { ...pool.power },
    payment: RiftboundRunePool["power"] = {},
    recycle: string[] = [];
  for (const domain of RIFTBOUND_POWER_TYPES) {
    const count = requested[domain] ?? 0;
    amount(count);
    for (let i = 0; i < count; i++) {
      const floating =
        domain === "Universal"
          ? RIFTBOUND_POWER_TYPES.find((d) => (remaining[d] ?? 0) > 0)
          : (remaining[domain] ?? 0) > 0
            ? domain
            : (remaining.Universal ?? 0) > 0
              ? "Universal"
              : undefined;
      if (floating) {
        remaining[floating] = (remaining[floating] ?? 0) - 1;
        payment[floating] = (payment[floating] ?? 0) + 1;
        continue;
      }
      const rune = runes.find(
        (c) =>
          !recycle.includes(c.id) &&
          (domain === "Universal" || basicRuneDomain(state.cardDefinitions[c.cardId]) === domain),
      );
      if (!rune) throw new Error(`Not enough declared ${domain} Power`);
      recycle.push(rune.id);
      const produced = basicRuneDomain(state.cardDefinitions[rune.cardId]);
      if (produced) payment[produced] = (payment[produced] ?? 0) + 1;
    }
  }
  const ready = runes
    .filter((c) => c.rotation % 180 === 0)
    .sort((a, b) => Number(recycle.includes(b.id)) - Number(recycle.includes(a.id)));
  const needed = Math.max(0, energy - pool.energy);
  if (ready.length < needed) throw new Error("Not enough declared Energy");
  return {
    kind: "payment",
    energy,
    power: payment,
    exhaust: ready.slice(0, needed).map((c) => c.id),
    recycle,
    declaredEnergy: 0,
    declaredPower: {},
    note: "",
  };
}
export const MANUAL_TOKEN_DEFINITIONS = Object.fromEntries(
  [
    "Gold",
    "Recruit",
    "Mech",
    "Sand Soldier",
    "Sprite",
    "Bird",
    "Reflection",
    "Shadow Clone",
    "Tentacle",
  ].map((name) => [
    `manual-token-${name.toLowerCase().replaceAll(" ", "-")}`,
    {
      name,
      // VEN-T04 is a printed 1-Might token unit. Retain its unit type so
      // battlefield totals and unit-only controls include a created Recruit.
      cardType: name === "Recruit" ? "Token Unit" : "Token",
      ...(name === "Recruit" ? { might: 1, tags: ["Recruit"] } : {}),
      domains: [] as string[],
      imageUrl: tokenArtwork(name),
    },
  ]),
);

/** Validate restored manual metadata before a private checkpoint or viewer projection uses it. */
export function isManualTableState(value: unknown): value is ManualTableState {
  try {
    const m = record(value);
    amount(num(m.revision), 0, Number.MAX_SAFE_INTEGER);
    str(m.branchId);
    for (const n of Object.values(record(m.pileRevisions)))
      amount(num(n), 0, Number.MAX_SAFE_INTEGER);
    for (const v of Object.values(record(m.inspections))) {
      const i = record(v);
      str(i.id);
      str(i.actorId);
      str(i.ownerId);
      pile(i.zone);
      strings(i.cards);
      strings(i.revealed);
      amount(num(i.pileRevision), 0, Number.MAX_SAFE_INTEGER);
      if (i.edge !== "top" && i.edge !== "bottom") return false;
    }
    for (const v of Object.values(record(m.recycled))) strings(v);
    for (const v of arr(m.chain)) {
      const e = record(v);
      str(e.id);
      str(e.actorId);
      optionalString(e.sourceId);
      optionalString(e.physicalCardId);
      str(e.text);
      amount(num(e.repeat), 1, 99);
      bool(e.flow);
      strings(e.approvals);
      zone(e.destination);
      if (e.placement !== undefined && e.placement !== "top" && e.placement !== "bottom")
        return false;
    }
    for (const v of arr(m.arrows)) {
      const a = record(v);
      str(a.id);
      str(a.actorId);
      str(a.source);
      str(a.target);
    }
    for (const v of Object.values(record(m.fields))) {
      const f = record(v);
      optionalString(f.controllerId);
      optionalString(f.brush);
    }
    if (m.focus !== undefined) {
      const f = record(m.focus);
      str(f.id);
      str(f.field);
      str(f.actorId);
      str(f.holderId);
      strings(f.passed);
      strings(f.optional);
      if (f.resume !== undefined) {
        const resume = record(f.resume);
        str(resume.holderId);
        if (resume.stage !== "open" && resume.stage !== "response") return false;
      }
      if (f.stage !== "open" && f.stage !== "response") return false;
    }
    if (m.routine !== undefined) {
      const r = record(m.routine);
      str(r.id);
      str(r.actorId);
      if (r.stage !== "beginning" && r.stage !== "complete") return false;
      amount(num(r.draw), 0, 100);
      amount(num(r.channel), 0, 100);
    }
    strings(m.extraTurns);
    if (m.extraTurnSources !== undefined)
      for (const id of Object.values(record(m.extraTurnSources))) str(id);
    optionalString(m.extraTurnResume);
    if (m.pendingTurn !== undefined) {
      const p = record(m.pendingTurn);
      str(p.id);
      str(p.from);
      str(p.to);
      amount(num(p.observedTurn), 0, Number.MAX_SAFE_INTEGER);
    }
    for (const v of Object.values(record(m.preferences))) {
      const p = record(v);
      bool(p.stopAtBeginning);
      bool(p.skipDraw);
      bool(p.confirmHold);
      bool(p.showXp);
    }
    if (m.lastRoll !== undefined) {
      const r = record(m.lastRoll);
      str(r.actorId);
      const sides = num(r.sides);
      if (![2, 4, 6, 8, 10, 12, 20].includes(sides)) return false;
      amount(num(r.value), 1, sides);
      optionalString(r.id);
    }
    if (m.signals !== undefined)
      for (const v of arr(m.signals)) {
        const s = record(v);
        str(s.id);
        str(s.actorId);
        if (s.kind !== "ping" && s.kind !== "emote") return false;
        num(s.x);
        num(s.y);
        num(s.expiresAt);
        if (typeof s.label !== "string" || s.label.length > 12) return false;
      }
    return true;
  } catch {
    return false;
  }
}

export function isMeaningfulManualAction(
  action: import("./state.js").RiftboundClientMatchActionV1,
  before: RiftboundClientMatchStateV1,
  after: RiftboundClientMatchStateV1,
): boolean {
  if (action.type === "tabletop")
    return action.operations.some((op) => {
      if (
        [
          "signal",
          "annotate",
          "arrow",
          "chain_approve",
          "preferences",
          "roll",
          "close_inspection",
        ].includes(op.kind)
      )
        return false;
      if (op.kind === "move" && !["deck", "runeDeck"].includes(op.zone))
        return op.sources.some(
          (s) =>
            before.cards[s.id]?.zone !== after.cards[s.id]?.zone ||
            cardLocation(before.cards[s.id]!) !== cardLocation(after.cards[s.id]!),
        );
      return true;
    });
  return ![
    "set_counter",
    "publish_statement",
    "withdraw_statement",
    "acknowledge_statement",
    "spotlight_statement",
  ].includes(action.type);
}

export function sameTableSide(
  state: RiftboundClientMatchStateV1,
  player: string,
  viewer: string,
): boolean {
  return (
    player === viewer || (!!state.teams?.[viewer] && state.teams[player] === state.teams[viewer])
  );
}
export function tableTeamScore(state: RiftboundClientMatchStateV1, player: string): number {
  const team = state.teams?.[player];
  return team
    ? state.players
        .filter((id) => state.teams?.[id] === team)
        .reduce((n, id) => n + (state.scores?.[id] ?? 0), 0)
    : (state.scores?.[player] ?? 0);
}

export function applyLegacyManualMove(
  state: RiftboundClientMatchStateV1,
  actor: string,
  id: string,
  zone: RiftboundTableZone,
  x?: number,
  y?: number,
  stackId?: string,
) {
  const c = controlled(state, id, actor);
  const rotation = c.rotation;
  applyOperation(
    state,
    actor,
    {
      kind: "move",
      sources: [{ id, zone: c.zone, locationId: cardLocation(c) }],
      zone,
      locationId: cardLocation(c),
      placement: "top",
      ready: c.rotation % 180 === 0,
      hidden: c.face === "down",
      keepAnnotations: true,
      x,
      y,
    },
    0,
  );
  if (state.cards[id]) {
    state.cards[id]!.stackId = stackId;
    state.cards[id]!.rotation = rotation;
  }
  assertTableIntegrity(state);
}
