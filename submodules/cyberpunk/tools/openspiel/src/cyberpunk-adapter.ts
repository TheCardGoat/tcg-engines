import type { CardCatalog, DeckList, FilteredMatchView } from "@tcg/cyberpunk-engine";
import {
  ACTION_SPACE_SIZE,
  OBSERVATION_SHAPE,
  buildDecisionContext,
  canonicalAction,
  choombattlerTunedOracleStrategy,
  createMatchState,
  describeAction,
  encodeObservation,
  encodeObservationString,
  expertOracleStrategy,
  greedyStrategy,
  LocalEngine,
  policyExponentials,
  tacticalStrategy,
  validateCommand,
  validateOrdinaryActionTemperature,
} from "@tcg/cyberpunk-engine";
import { structuredCards } from "@tcg/cyberpunk-cards";
import { gunzipSync } from "node:zlib";
import { resolveAuthoredBotLabDeck, type AuthoredBotLabDeckSpec } from "@tcg/cyberpunk-utils";
import type { CardDefinition } from "@tcg/cyberpunk-types";
import {
  enumerateCandidateDecisions,
  materializeLegalActions,
  type LegalAction,
} from "@tcg/cyberpunk-engine";
import { runResolver } from "../../../packages/engine/src/automation/ai-player.ts";
import { choombattlerFastOracleStrategy } from "../../../packages/engine/src/automation/search/expert-oracle.ts";
import type {
  ActionEncodingVersion,
  BridgeCreateParams,
  BridgeInfo,
  BridgePlayer,
  BulkGameOutcome,
  BulkSeatPolicy,
  BulkSelfPlayData,
  BulkSelfPlayParams,
  BulkTrajectoryStep,
  DeckSpec,
  SuggestPolicy,
  TerminationReason,
} from "./protocol.ts";
import { MAX_ACTIONS, SERVER_VERSION } from "./defaults.ts";
import { actorOfEngine, type EnginePlayerId } from "./actor.ts";
import { assertDeckLegal, cyberpunkBridgeDeckSpecs, namedDeckList } from "./decks.ts";
import type { StepData } from "./protocol.ts";

const P1 = "p1" as EnginePlayerId;
const P2 = "p2" as EnginePlayerId;

type LegalEntry = LegalAction & {
  /** Built on demand — building it for every candidate on every state was a
   * top cost of the legal op. */
  desc?: string;
};

interface Session {
  engine: LocalEngine;
  seed: string;
  maxSteps: number;
  steps: number;
  forcedEnd: boolean;
  /** Player conceded by the harness because no prompt was actionable. */
  forcedConcede: BridgePlayer | null;
  legal: LegalEntry[];
  legalFor: BridgePlayer | null;
  legalEncodingVersion: ActionEncodingVersion;
  /** Filtered view + tensor per seat, keyed to one stateID; recomputed when
   * the state advances. getFilteredView with ability hints is expensive and
   * the obs op used to rebuild it on every call. */
  viewCache: Map<BridgePlayer, { stateID: number; view: FilteredMatchView; tensor?: number[] }>;
}

export interface CyberpunkAdapterOptions {
  actionSpaceSize?: number;
  maxActions?: number;
}

/** Catalog keyed by slug and id over the full structured card pool. */
export function createBridgeCatalog(): CardCatalog {
  const map = new Map<string, CardDefinition>();
  for (const card of structuredCards) {
    map.set(card.slug, card as unknown as CardDefinition);
    map.set(card.id, card as unknown as CardDefinition);
  }
  return {
    get(slug) {
      return map.get(slug);
    },
    *entries() {
      yield* map.entries();
    },
    get size() {
      return map.size;
    },
  };
}

/** The decided starting player, or the pending chooser if the pregame
 * decision is still open (it surfaces as the game's first legal action). */
function firstPlayerOf(state: ReturnType<LocalEngine["getState"]>): BridgePlayer | null {
  const pending = state.G.turnMetadata.pendingChoice;
  if (pending?.type === "chooseFirstPlayer") return pending.chooserId as BridgePlayer;
  if (state.G.players.p1?.firstPlayer) return "p1";
  if (state.G.players.p2?.firstPlayer) return "p2";
  return null;
}

/** Deterministic rng callback derived from a seed string (mulberry32). */
function sessionRng(seed: string): () => number {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index++) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  let state = hash >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Resolve a deck spec into a slug DeckList:
 * - string: a named deck id or exact title (a bridge list or an authored
 *   bot-lab deck; `src/decks.ts`),
 * - DeckList-shaped object: used as-is,
 * - authored spec ({legends, mainDeck record}): resolved via the catalog.
 */
export function resolveDeck(spec: DeckSpec | undefined, fallback: DeckList): DeckList {
  if (spec === undefined) return fallback;
  if (typeof spec === "string") return namedDeckList(spec, fallback.playerId);
  const record = spec as Record<string, unknown>;
  if (Array.isArray(record.legends) && Array.isArray(record.mainDeck)) {
    const asList = record as unknown as DeckList;
    return { ...asList, playerId: fallback.playerId, playerName: `Player ${fallback.playerId}` };
  }
  if (Array.isArray(record.legends) && record.mainDeck && typeof record.mainDeck === "object") {
    const authored = resolveAuthoredBotLabDeck(record as unknown as AuthoredBotLabDeckSpec);
    return {
      playerId: fallback.playerId,
      playerName: `Player ${fallback.playerId}`,
      legends: authored.legends.map((card) => card.slug),
      mainDeck: authored.mainDeck.map((card) => card.slug),
    };
  }
  throw new Error("Deck spec must be a bridge deck id, a slug DeckList, or an authored spec");
}

/**
 * OpenSpiel bridge adapter for the Cyberpunk engine. Owns headless sessions of
 * `LocalEngine` and exposes them over the JSON-line protocol: legal command
 * enumeration (moves + pending-choice variants), command application, viewer-
 * filtered observation tensors, and strategy suggestions for benchmarking.
 */
export function cyberpunkAdapter(options: CyberpunkAdapterOptions = {}) {
  const actionSpaceSize = options.actionSpaceSize ?? ACTION_SPACE_SIZE;
  const maxActions = options.maxActions ?? MAX_ACTIONS;
  const catalog = createBridgeCatalog();
  const defaultDeck = namedDeckList(cyberpunkBridgeDeckSpecs[0].id, "p1");
  const sessions = new Map<string, Session>();

  const info = (): BridgeInfo => ({
    numPlayers: 2,
    observationShape: OBSERVATION_SHAPE,
    actionSpaceSize,
    maxActions,
    server: SERVER_VERSION,
    defaultDecks: cyberpunkBridgeDeckSpecs.map((deck) => deck.id),
  });

  const create = (session: string, params: BridgeCreateParams = {}) => {
    const deckOne = resolveDeck(params.decks?.[0], { ...defaultDeck, playerId: "p1" });
    const deckTwo = resolveDeck(params.decks?.[1] ?? params.decks?.[0], {
      ...defaultDeck,
      playerId: "p2",
    });
    const decks: [DeckList, DeckList] = [deckOne, deckTwo];
    // Bulk self-play validates each pairing once up front instead of per game.
    if (params.validate !== false) {
      for (const deck of decks) assertDeckLegal(deck, catalog);
    }
    const seed = params.seed === undefined ? "openspiel" : String(params.seed);
    const matchState = createMatchState({
      players: [
        { id: P1, name: "Player 1" },
        { id: P2, name: "Player 2" },
      ],
      catalog,
      deckLists: decks,
      seed,
      ...(params.firstPlayerChooser ? { firstPlayerChooserId: params.firstPlayerChooser } : {}),
    });
    const created: Session = {
      engine: new LocalEngine(matchState),
      seed,
      maxSteps: params.maxSteps ?? maxActions,
      steps: 0,
      forcedEnd: false,
      forcedConcede: null,
      legal: [],
      legalFor: null,
      legalEncodingVersion: 1,
      viewCache: new Map(),
    };
    sessions.set(session, created);
    return {
      seed: created.seed,
      firstPlayer: firstPlayerOf(matchState),
      actor: actorOf(created),
      terminal: terminal(created),
      turn: matchState.G.turnMetadata.turnNumber,
    };
  };

  const get = (session: string): Session => {
    const found = sessions.get(session);
    if (!found) throw new Error(`Unknown session: ${session}`);
    return found;
  };

  const drop = (session: string): void => {
    sessions.delete(session);
  };

  const clone = (from: string, to: string): void => {
    const source = get(from);
    const copy: Session = {
      ...source,
      engine: source.engine.fork(),
      legal: [],
      legalFor: null,
      legalEncodingVersion: 1,
      viewCache: new Map(),
    };
    sessions.set(to, copy);
  };

  const terminal = (session: Session): boolean =>
    cachedView(session, P1).view.gameEnded || session.forcedEnd || !!session.forcedConcede;

  const terminationReasonOf = (session: Session): TerminationReason | null => {
    // A harness concession also sets the engine's gameEnded flag, so the
    // recovery flags must take precedence over a normal engine finish.
    if (session.forcedConcede) return "forced_concede";
    if (session.forcedEnd) return "max_steps";
    return cachedView(session, P1).view.gameEnded ? "natural" : null;
  };

  const returnsOf = (session: Session): [number, number] => {
    const view = cachedView(session, P1).view;
    if (view.gameEnded && view.winnerId) {
      return view.winnerId === "p1" ? [1, -1] : [-1, 1];
    }
    if (session.forcedConcede) {
      return session.forcedConcede === "p1" ? [-1, 1] : [1, -1];
    }
    return [0, 0];
  };

  /** Filtered view for one seat, memoized per stateID. tensor is computed
   * lazily so terminal()/actorOf() probes stay cheap. */
  const cachedView = (
    session: Session,
    player: BridgePlayer | EnginePlayerId,
  ): { stateID: number; view: FilteredMatchView; tensor?: number[] } => {
    const key = player as BridgePlayer;
    const stateID = session.engine.getState().ctx.stateID;
    const hit = session.viewCache.get(key);
    if (hit && hit.stateID === stateID) return hit;
    const entry = { stateID, view: session.engine.getFilteredView(player as EnginePlayerId) };
    session.viewCache.set(key, entry);
    return entry;
  };

  const cachedTensor = (session: Session, player: BridgePlayer): number[] => {
    const cached = cachedView(session, player);
    if (!cached.tensor) cached.tensor = encodeObservation(cached.view, player);
    return cached.tensor;
  };

  /** Actor exactly like the in-house harness: effective active player, or the
   * rival seat when that player holds the actionable prompt. */
  const actorOf = (session: Session): BridgePlayer | null => {
    if (terminal(session)) return null;
    return actorOfEngine(session.engine);
  };

  /** Concede for a player (wedge handling); deterministic loss, never a hang.
   * Mirrors the automation harness's stuck/illegal handling. */
  const concedeFor = (session: Session, player: BridgePlayer): void => {
    if (terminal(session)) return;
    const result = session.engine.processCommand(
      {
        commandID: `bridge-concede:${session.steps}`,
        move: "concede",
        input: { args: {} },
      },
      player as EnginePlayerId,
    );
    if (result.success) session.forcedConcede = player;
  };

  /**
   * Concede for the effective active player when no seat holds an actionable
   * prompt (the engine wedged); deterministic loss for that side.
   */
  const concedeStuck = (session: Session): boolean => {
    if (terminal(session)) return false;
    if (actorOfEngine(session.engine)) return false;
    const conceder = (session.engine.getEffectiveActivePlayerId() as string | undefined) ?? "p1";
    concedeFor(session, conceder as BridgePlayer);
    return true;
  };

  /** Atomic adjustGig effect targets: a gig-die pick and its value form ONE
   * decision that only `resolveAdjustGig` can express (the engine rejects
   * `resolveEffectTarget` for these prompts outright). Enumerated from the
   * actor's own view so hidden information never crosses the boundary. */
  const materializeLegal = (
    session: Session,
    actionEncodingVersion: ActionEncodingVersion = 1,
  ): LegalEntry[] => {
    const actor = actorOf(session);
    if (!actor) return (session.legal = []);
    if (
      session.legal.length &&
      session.legalFor === actor &&
      session.legalEncodingVersion === actionEncodingVersion
    )
      return session.legal;
    const entries = materializeLegalActions(
      {
        state: session.engine.getState(),
        actor: actor as EnginePlayerId,
        prompt: session.engine.getPrompt(actor as EnginePlayerId),
        view: session.engine.getFilteredView(actor as EnginePlayerId),
        context: (purpose) =>
          buildDecisionContext(
            session.engine,
            actor as EnginePlayerId,
            sessionRng(`${session.seed}:${actor}:${purpose}`),
          ),
      },
      actionEncodingVersion,
      actionSpaceSize,
    );
    if (!entries.length) {
      // A live prompt that yields zero engine-validated commands is just as
      // wedged as a missing prompt: deterministic loss for the actor.
      concedeFor(session, actor);
    }
    session.legal = entries;
    session.legalFor = actor;
    session.legalEncodingVersion = actionEncodingVersion;
    return entries;
  };

  const legal = (session: string, player?: BridgePlayer): { slot: number; canonical: string }[] => {
    const found = get(session);
    if (player && player !== actorOf(found)) return [];
    return materializeLegal(found).map(({ slot, canonical }) => ({ slot, canonical }));
  };

  /** Human description for one legal slot, built on demand. */
  const actionDesc = (session: string, slot: number): { desc: string } => {
    const found = get(session);
    const actor = actorOf(found);
    if (!actor) throw new Error("No acting player");
    const entries = materializeLegal(found);
    const entry = entries.find((candidate) => candidate.slot === slot);
    if (!entry) throw new Error(`Illegal action ${slot} for ${actor}`);
    entry.desc ??= describeAction(found.engine.getState(), entry.move, entry.args, actor);
    return { desc: entry.desc };
  };

  const apply = (
    session: string,
    slot: number,
    actionEncodingVersion: ActionEncodingVersion = 1,
  ) => {
    const found = get(session);
    if (terminal(found)) throw new Error("Game is already finished");
    const actor = actorOf(found);
    if (!actor) throw new Error("No acting player");
    const entries = materializeLegal(found, actionEncodingVersion);
    const entry = entries.find((candidate) => candidate.slot === slot);
    if (!entry)
      throw new Error(
        `Illegal action ${slot} for ${actor}; legal slots: ${entries
          .map((candidate) => candidate.slot)
          .sort((a, b) => a - b)
          .join(",")}`,
      );
    const result = found.engine.processCommand(
      {
        commandID: `bridge-apply:${found.steps}`,
        move: entry.move,
        ...(entry.args ? { input: { args: entry.args } } : {}),
      },
      actor as EnginePlayerId,
    );
    if (!result.success)
      throw new Error(`Engine rejected action ${slot}: ${result.error} (${result.errorCode})`);
    if (entry.harnessConcession) found.forcedConcede = actor;
    return finishApply(found);
  };

  /** Shared post-success bookkeeping for apply() and the bulk fast path. */
  const finishApply = (found: Session) => {
    found.legal = [];
    found.legalFor = null;
    found.steps += 1;
    concedeStuck(found);
    if (!terminal(found) && found.steps >= found.maxSteps) found.forcedEnd = true;
    const returns = returnsOf(found);
    return {
      terminal: terminal(found),
      terminationReason: terminationReasonOf(found),
      forcedEnd: found.forcedEnd,
      forcedConcede: found.forcedConcede,
      actor: actorOf(found),
      turn: found.engine.getState().G.turnMetadata.turnNumber,
      rewards: returns,
      returns,
    };
  };

  /**
   * Random-rollout fast path: probe enumerated candidates in random order and
   * apply the first one the engine validates. Skips full legal
   * materialization (validation of every candidate, canonical hashing, slot
   * assignment, observation caching) — roughly halves random-game cost.
   */
  const applyRandomFast = (session: Session, rng: () => number) => {
    const actor = actorOf(session);
    if (!actor) return null;
    const state = session.engine.getState();
    const decisions = enumerateCandidateDecisions({
      state: session.engine.getState(),
      actor: actor as EnginePlayerId,
      prompt: session.engine.getPrompt(actor as EnginePlayerId),
      view: session.engine.getFilteredView(actor as EnginePlayerId),
      context: (purpose) =>
        buildDecisionContext(
          session.engine,
          actor as EnginePlayerId,
          sessionRng(`${session.seed}:${actor}:${purpose}`),
        ),
    });
    if (!decisions.length) {
      concedeFor(session, actor);
      return finishApply(session);
    }
    const order = decisions.map((_, index) => index);
    for (let index = order.length - 1; index > 0; index--) {
      const swap = Math.floor(rng() * (index + 1));
      [order[index], order[swap]] = [order[swap]!, order[index]!];
    }
    for (const candidateIndex of order) {
      const decision = decisions[candidateIndex]!;
      const probe = validateCommand(
        state,
        {
          commandID: `bridge-fast:${session.steps}`,
          move: decision.move,
          ...(decision.args ? { input: { args: decision.args } } : {}),
        },
        actor as EnginePlayerId,
      );
      if (!probe.valid) continue;
      const result = session.engine.processCommand(
        {
          commandID: `bridge-fast-apply:${session.steps}`,
          move: decision.move,
          ...(decision.args ? { input: { args: decision.args } } : {}),
        },
        actor as EnginePlayerId,
      );
      if (result.success) return finishApply(session);
    }
    // Nothing validated: deterministic loss for the actor.
    concedeFor(session, actor);
    return finishApply(session);
  };

  const observation = (session: string, player: BridgePlayer) => {
    const found = get(session);
    const cached = cachedView(found, player);
    return {
      player,
      shape: OBSERVATION_SHAPE,
      tensor: cachedTensor(found, player),
      string: encodeObservationString(cached.view, player),
    };
  };

  /** One decision in one round trip: apply, then ship the next legal set,
   * returns, and observation tensors for both seats. */
  const step = (session: string, slot: number, obs: "both" | "actor" | "none" = "both") => {
    const applied = apply(session, slot);
    const found = get(session);
    const nextActor = applied.terminal ? null : applied.actor;
    const legalNow =
      applied.terminal || !nextActor
        ? []
        : materializeLegal(found).map(({ slot: legalSlot, canonical }) => ({
            slot: legalSlot,
            canonical,
          }));
    let tensors: StepData["obs"];
    if (obs === "both") {
      tensors = { p1: cachedTensor(found, "p1"), p2: cachedTensor(found, "p2") };
    } else if (obs === "actor" && nextActor) {
      tensors = { [nextActor]: cachedTensor(found, nextActor), actor: nextActor };
    }
    return { ...applied, legal: legalNow, ...(tensors ? { obs: tensors } : {}) };
  };

  const view = (session: string, player?: BridgePlayer) => {
    const found = get(session);
    const who = (player ?? actorOf(found) ?? "p1") as EnginePlayerId;
    return { view: found.engine.getFilteredView(who) };
  };

  const suggest = (session: string, policy: SuggestPolicy, player?: BridgePlayer) => {
    const found = get(session);
    const actor = player ?? actorOf(found);
    if (!actor) throw new Error("No acting player");
    if (player && player !== actorOf(found)) throw new Error(`${player} is not the acting player`);
    const entries = materializeLegal(found);
    if (!entries.length) throw new Error("No legal actions (finished game?)");
    const describe = (entry: LegalEntry): string => {
      entry.desc ??= describeAction(found.engine.getState(), entry.move, entry.args, actor);
      return entry.desc;
    };
    if (policy === "first" || policy === "random") {
      const index = policy === "first" ? 0 : Math.floor(Math.random() * entries.length);
      const entry = entries[index]!;
      return { policy, slot: entry.slot, canonical: entry.canonical, desc: describe(entry) };
    }
    const strategy =
      policy === "expert"
        ? tacticalStrategy
        : policy === "oracle"
          ? expertOracleStrategy
          : policy === "oracle-choombattler"
            ? choombattlerTunedOracleStrategy
            : policy === "oracle-fast"
              ? choombattlerFastOracleStrategy
              : greedyStrategy;
    const prompt = found.engine.getPrompt(actor as EnginePlayerId);
    // The oracle search is deep; a pathological state must never kill the
    // server — fall back to the first legal slot instead.
    let decision: ReturnType<typeof strategy.decideAction>;
    try {
      decision = prompt.choice
        ? runResolver(
            prompt.choice,
            strategy,
            buildDecisionContext(
              found.engine,
              actor as EnginePlayerId,
              sessionRng(`${found.seed}:${actor}:${policy}`),
            ),
          )
        : strategy.decideAction(
            buildDecisionContext(
              found.engine,
              actor as EnginePlayerId,
              sessionRng(`${found.seed}:${actor}:${policy}`),
            ),
          );
    } catch (error) {
      const fallback = entries[0]!;
      return {
        policy,
        slot: fallback.slot,
        canonical: fallback.canonical,
        desc: fallback.desc,
        fallback: `strategy threw: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
    if (decision.kind !== "command") {
      const fallback = entries[0]!;
      return {
        policy,
        slot: fallback.slot,
        canonical: fallback.canonical,
        desc: describe(fallback),
        fallback: decision.reason,
      };
    }
    const state = found.engine.getState();
    const canonical = canonicalAction(state, decision.move, decision.args);
    const entry =
      entries.find((candidate) => candidate.canonical === canonical) ??
      entries.find(
        (candidate) =>
          candidate.move === decision.move &&
          JSON.stringify(candidate.args ?? {}) === JSON.stringify(decision.args ?? {}),
      );
    if (!entry) {
      const fallback = entries[0]!;
      return {
        policy,
        slot: fallback.slot,
        canonical: fallback.canonical,
        desc: describe(fallback),
        fallback: `strategy move not in legal suggestions (${canonical})`,
      };
    }
    return { policy, slot: entry.slot, canonical: entry.canonical, desc: describe(entry) };
  };

  // ── Server-side bulk self-play ────────────────────────────────────────
  // The loop runs inside the process (no pipe per decision): one request
  // plays a whole batch of complete games and ships back outcomes and,
  // optionally, compact per-step trajectories. This is what makes
  // million-game campaigns feasible.

  interface TrainedPolicy {
    actionEncodingVersion: ActionEncodingVersion;
    ordinaryActionTemperature: number;
    obsSize: number;
    /** 0 = linear (weights rows are per-slot); >0 = one hidden relu layer. */
    hidden: number;
    /** linear: [slots × obsSize]; MLP: the flat array holds w1 then w2. */
    weights: Float32Array;
    /** MLP only: output rows [slots × hidden]. */
    w2?: Float32Array;
  }
  const policies = new Map<string, TrainedPolicy>();
  let policyCounter = 0;

  const loadPolicy = (
    weights: string,
    obsSize: number,
    hidden = 0,
    encoding: "base64" | "gzip+base64" = "base64",
    actionEncodingVersion: ActionEncodingVersion = 1,
    ordinaryActionTemperature = 1,
  ): { policyId: string } => {
    if (actionEncodingVersion !== 1 && actionEncodingVersion !== 2) {
      throw new Error(`Unsupported action encoding version: ${String(actionEncodingVersion)}`);
    }
    validateOrdinaryActionTemperature(ordinaryActionTemperature, obsSize);
    const compressed = Buffer.from(weights, "base64");
    const bytes = encoding === "gzip+base64" ? gunzipSync(compressed) : compressed;
    const id = `pol${policyCounter++}`;
    if (hidden <= 0) {
      const rows = Math.floor(bytes.byteLength / 4 / obsSize);
      if (bytes.byteLength !== rows * obsSize * 4) {
        throw new Error(`Policy weights must be a float32 array of ${obsSize}-row multiples`);
      }
      policies.set(id, {
        actionEncodingVersion,
        ordinaryActionTemperature,
        obsSize,
        hidden: 0,
        weights: new Float32Array(bytes.buffer, bytes.byteOffset, rows * obsSize),
      });
      return { policyId: id };
    }
    // MLP layout: w1 [hidden × obsSize] followed by w2 [slots × hidden].
    const w1Floats = hidden * obsSize;
    const slots = actionSpaceSize;
    const required = (w1Floats + slots * hidden) * 4;
    if (bytes.byteLength !== required) {
      throw new Error(
        `MLP weights must be ${required} bytes (w1 ${hidden}x${obsSize} + w2 ${slots}x${hidden})`,
      );
    }
    const floats = new Float32Array(bytes.buffer, bytes.byteOffset, required / 4);
    policies.set(id, {
      actionEncodingVersion,
      ordinaryActionTemperature,
      obsSize,
      hidden,
      weights: floats.subarray(0, w1Floats),
      w2: floats.subarray(w1Floats),
    });
    return { policyId: id };
  };

  const quantizeObs = (tensor: number[]): string => {
    const bytes = new Uint8Array(tensor.length);
    for (let index = 0; index < tensor.length; index++) {
      const value = tensor[index]!;
      bytes[index] = value <= 0 ? 0 : value >= 1 ? 255 : Math.round(value * 255);
    }
    return Buffer.from(bytes).toString("base64");
  };

  const pickSeatAction = (
    policy: BulkSeatPolicy,
    sessionName: string,
    session: Session,
    actor: BridgePlayer,
    entries: LegalEntry[],
    rng: () => number,
  ): number => {
    if (policy === "random") {
      return entries[Math.floor(rng() * entries.length)]!.slot;
    }
    if (typeof policy === "string") {
      // greedy / expert / oracle / oracle-choombattler all resolve through the
      // suggest path, which already owns their strategy instances and
      // per-decision fallbacks.
      return suggest(sessionName, policy, actor).slot;
    }
    if ("search" in policy) {
      return searchSeatAction(policy.search, sessionName, session, actor, entries);
    }
    const trained = policies.get(policy.linear);
    if (!trained) throw new Error(`Unknown policy id: ${policy.linear}`);
    const tensor = cachedTensor(session, actor);
    const scores = new Float64Array(entries.length);
    let max = -Infinity;
    if (trained.w2) {
      // One hidden relu layer: h = relu(w1 · x), scores = w2 · h.
      const { hidden, w1, w2 } = {
        hidden: trained.hidden,
        w1: trained.weights,
        w2: trained.w2,
      };
      const h = new Float64Array(hidden);
      for (let unit = 0; unit < hidden; unit++) {
        let sum = 0;
        const offset = unit * trained.obsSize;
        for (let feature = 0; feature < trained.obsSize; feature++) {
          sum += w1[offset + feature]! * tensor[feature]!;
        }
        h[unit] = sum > 0 ? sum : 0;
      }
      for (let index = 0; index < entries.length; index++) {
        const row = entries[index]!.slot * hidden;
        let dot = 0;
        for (let unit = 0; unit < hidden; unit++) {
          dot += w2[row + unit]! * h[unit]!;
        }
        scores[index] = dot;
        if (dot > max) max = dot;
      }
    } else {
      for (let index = 0; index < entries.length; index++) {
        const row = entries[index]!.slot * trained.obsSize;
        let dot = 0;
        for (let feature = 0; feature < trained.obsSize; feature++) {
          dot += trained.weights[row + feature]! * tensor[feature]!;
        }
        scores[index] = dot;
        if (dot > max) max = dot;
      }
    }
    const mulliganTemperature = policy.mulliganTemperature ?? 1;
    if (!Number.isFinite(mulliganTemperature) || mulliganTemperature < 1) {
      throw new Error("mulliganTemperature must be a finite number at least 1");
    }
    if (
      mulliganTemperature !== 1 &&
      entries.some((entry) => entry.canonical === "mulligan") &&
      entries.some((entry) => entry.canonical === "keepHand")
    ) {
      for (let index = 0; index < scores.length; index++) {
        scores[index] = scores[index]! / mulliganTemperature;
      }
      max /= mulliganTemperature;
    }
    const total = policyExponentials(scores, max, tensor, trained.ordinaryActionTemperature);
    let threshold = rng() * total;
    for (let index = 0; index < entries.length; index++) {
      threshold -= scores[index]!;
      if (threshold <= 0) return entries[index]!.slot;
    }
    return entries[entries.length - 1]!.slot;
  };

  const rngForSearch = (session: Session): (() => number) => {
    const state = { value: 0x9e3779b9 ^ session.steps };
    return () => {
      state.value = (Math.imul(state.value, 1664525) + 1013904223) >>> 0;
      return state.value / 0x100000000;
    };
  };

  /** Policy-guided shallow search: rank legal moves with the trained policy,
   * fork the engine for each of the top candidates, finish the playout with
   * greedy moves for both seats, and keep the candidate whose resulting
   * position scores best for the actor. */
  const searchSeatAction = (
    request: {
      linear: string;
      topM?: number;
      playoutSteps?: number;
      /** Own playout moves come from the trained policy instead of greedy;
       * the rival seat still plays greedy. */
      selfPlayout?: boolean;
    },
    sessionName: string,
    session: Session,
    actor: BridgePlayer,
    entries: LegalEntry[],
  ): number => {
    const trained = policies.get(request.linear);
    if (!trained) throw new Error(`Unknown policy id: ${request.linear}`);
    const tensor = cachedTensor(session, actor);
    const raw = new Float64Array(entries.length);
    let max = -Infinity;
    for (let index = 0; index < entries.length; index++) {
      let dot = 0;
      if (trained.w2) {
        const hidden = trained.hidden;
        const row = entries[index]!.slot * hidden;
        for (let unit = 0; unit < hidden; unit++) {
          let sum = 0;
          const offset = unit * trained.obsSize;
          for (let feature = 0; feature < trained.obsSize; feature++) {
            sum += trained.weights[offset + feature]! * tensor[feature]!;
          }
          const h = sum > 0 ? sum : 0;
          dot += trained.w2[row + unit]! * h;
        }
      } else {
        const row = entries[index]!.slot * trained.obsSize;
        for (let feature = 0; feature < trained.obsSize; feature++) {
          dot += trained.weights[row + feature]! * tensor[feature]!;
        }
      }
      raw[index] = dot;
      if (dot > max) max = dot;
    }
    const topM = Math.max(1, Math.min(request.topM ?? 4, entries.length));
    const playoutSteps = Math.max(1, request.playoutSteps ?? 6);
    const order = Array.from({ length: entries.length }, (_, index) => index).sort(
      (left, right) => raw[right]! - raw[left]!,
    );
    const rivalSeat: BridgePlayer = actor === "p1" ? "p2" : "p1";
    let bestSlot = entries[order[0]]!.slot;
    let bestValue = -Infinity;
    for (let rank = 0; rank < topM; rank++) {
      const candidate = entries[order[rank]]!;
      const fork = session.engine.fork();
      const forkSession: Session = {
        engine: fork,
        seed: `${session.seed}:hybrid`,
        maxSteps: session.maxSteps,
        steps: 0,
        forcedEnd: false,
        forcedConcede: null,
        legal: [],
        legalFor: null,
        legalEncodingVersion: 1,
        viewCache: new Map(),
      };
      const forkName = `hybrid:${sessionName}:${session.steps}:${rank}`;
      sessions.set(forkName, forkSession);
      const applied = fork.processCommand(
        {
          commandID: `hybrid-move:${forkName}`,
          move: candidate.move,
          ...(candidate.args ? { input: { args: candidate.args } } : {}),
        },
        actor as EnginePlayerId,
      );
      let value = -Infinity;
      if (applied.success) {
        for (let step = 0; step < playoutSteps; step++) {
          const view = fork.getFilteredView(P1);
          if (view.gameEnded) break;
          const playoutActor = actorOfEngine(fork);
          if (!playoutActor) break;
          const playoutEntries = materializeLegal(forkSession);
          if (!playoutEntries.length) break;
          let chosen: LegalEntry | undefined;
          if (request.selfPlayout && playoutActor === actor) {
            // Own continuations follow the trained policy (sampled, same as
            // bulk generation); the rival seat models greedy.
            const slot = pickSeatAction(
              { linear: request.linear },
              forkName,
              forkSession,
              playoutActor as BridgePlayer,
              playoutEntries,
              rngForSearch(session),
            );
            chosen = playoutEntries.find((entry) => entry.slot === slot);
          } else {
            const greedy = suggest(forkName, "greedy", playoutActor as BridgePlayer);
            chosen = playoutEntries.find((entry) => entry.slot === greedy.slot);
          }
          if (!chosen) break;
          const stepResult = fork.processCommand(
            {
              commandID: `hybrid-playout:${forkName}:${step}`,
              move: chosen.move,
              ...(chosen.args ? { input: { args: chosen.args } } : {}),
            },
            playoutActor as EnginePlayerId,
          );
          if (!stepResult.success) break;
        }
        const finalView = fork.getFilteredView(actor as EnginePlayerId);
        if (finalView.gameEnded && finalView.winnerId) {
          value = finalView.winnerId === actor ? 1 : -1;
        } else {
          const own = fork.getFilteredView(actor as EnginePlayerId).players[actor]?.streetCred ?? 0;
          const rival =
            fork.getFilteredView(actor as EnginePlayerId).players[rivalSeat]?.streetCred ?? 0;
          value = (own - rival) / 20;
        }
      }
      sessions.delete(forkName);
      // Strictly better only: earlier candidates win ties by policy score.
      if (value > bestValue) {
        bestValue = value;
        bestSlot = candidate.slot;
      }
    }
    return bestSlot;
  };

  const actionEncodingFor = (policy: BulkSeatPolicy): ActionEncodingVersion => {
    if (typeof policy === "string") return 1;
    const policyId = "search" in policy ? policy.search.linear : policy.linear;
    const trained = policies.get(policyId);
    if (!trained) throw new Error(`Unknown policy id: ${policyId}`);
    if ("search" in policy && trained.actionEncodingVersion !== 1) {
      throw new Error("Policy-guided search supports only action encoding version 1");
    }
    return trained.actionEncodingVersion;
  };

  const bulkSelfPlay = (
    params: BulkSelfPlayParams,
  ): {
    outcomes: BulkGameOutcome[];
    summary: BulkSelfPlayData["summary"];
  } => {
    const games = Math.max(1, Math.floor(params.games));
    const defaultPairing: [DeckSpec, DeckSpec] = [
      params.decks?.[0] ?? cyberpunkBridgeDeckSpecs[0].id,
      params.decks?.[1] ?? params.decks?.[0] ?? cyberpunkBridgeDeckSpecs[1].id,
    ];
    const pairings: [DeckSpec, DeckSpec][] =
      params.pairings && params.pairings.length ? params.pairings : [defaultPairing];
    const seatPolicies: [BulkSeatPolicy, BulkSeatPolicy] = params.seatPolicies ?? [
      "random",
      "random",
    ];
    const seatEncodings = seatPolicies.map(actionEncodingFor);
    const seedBase = params.seed === undefined ? "bulk" : String(params.seed);
    // Validate every distinct pairing once, then skip per-game validation.
    for (const pairing of pairings) {
      assertDeckLegal(resolveDeck(pairing[0], { ...defaultDeck, playerId: "p1" }), catalog);
      assertDeckLegal(
        resolveDeck(pairing[1] ?? pairing[0], { ...defaultDeck, playerId: "p2" }),
        catalog,
      );
    }
    const outcomes: BulkGameOutcome[] = [];
    let p1Wins = 0;
    let p2Wins = 0;
    let draws = 0;
    let totalSteps = 0;
    let totalTurns = 0;
    const terminationCounts: Record<TerminationReason, number> = {
      natural: 0,
      max_steps: 0,
      forced_concede: 0,
    };
    const finishOutcome = (
      sessionName: string,
      outcome: Omit<BulkGameOutcome, "terminationReason" | "forcedConcede">,
    ): BulkGameOutcome => {
      const session = get(sessionName);
      if (!terminal(session)) {
        if (session.steps >= session.maxSteps) session.forcedEnd = true;
        else concedeStuck(session);
      }
      const terminationReason = terminationReasonOf(session);
      if (terminationReason === null) {
        throw new Error("Bulk game stopped without a terminal result or harness recovery");
      }
      terminationCounts[terminationReason] += 1;
      return {
        ...outcome,
        r: returnsOf(session),
        terminationReason,
        forcedConcede: session.forcedConcede,
      };
    };
    const allRandom =
      !params.trajectories && seatPolicies[0] === "random" && seatPolicies[1] === "random";
    for (let gameIndex = 0; gameIndex < games; gameIndex++) {
      const pairing = pairings[gameIndex % pairings.length]!;
      const sessionName = "bulk";
      create(sessionName, {
        decks: pairing,
        seed: `${seedBase}:${gameIndex}`,
        maxSteps: params.maxSteps,
        validate: false,
      });
      const rng = sessionRng(`${seedBase}:${gameIndex}:policy`);
      const outcome: Omit<BulkGameOutcome, "terminationReason" | "forcedConcede"> = {
        r: [0, 0],
        steps: 0,
        turns: 0,
      };
      const trajectory: BulkTrajectoryStep[] | null = params.trajectories ? [] : null;
      const stepCap = get(sessionName).maxSteps;
      if (allRandom) {
        // Probe-until-valid fast path: no legal materialization at all.
        for (let stepIndex = 0; stepIndex < stepCap; stepIndex++) {
          const session = get(sessionName);
          const applied = applyRandomFast(session, rng);
          if (!applied) break;
          outcome.steps += 1;
          outcome.turns = applied.turn;
          if (applied.terminal) {
            outcome.r = applied.returns;
            break;
          }
        }
        const finished = finishOutcome(sessionName, outcome);
        if (finished.r[0] > 0) p1Wins += 1;
        else if (finished.r[0] < 0) p2Wins += 1;
        else draws += 1;
        totalSteps += outcome.steps;
        totalTurns += outcome.turns;
        outcomes.push(finished);
        drop(sessionName);
        continue;
      }
      for (let stepIndex = 0; stepIndex < stepCap; stepIndex++) {
        const session = get(sessionName);
        const actor = actorOf(session);
        if (!actor) break;
        const actionEncodingVersion = seatEncodings[actor === "p1" ? 0 : 1]!;
        const entries = materializeLegal(session, actionEncodingVersion);
        if (!entries.length) break;
        const turn = session.engine.getState().G.turnMetadata.turnNumber;
        if (trajectory) {
          trajectory.push({
            p: actor === "p1" ? 0 : 1,
            actionEncodingVersion,
            a: 0,
            l: entries.map((entry) => entry.slot),
            ...(params.trajectoryObs !== false
              ? { o: quantizeObs(cachedTensor(session, actor)) }
              : {}),
          });
        }
        const slot = pickSeatAction(
          seatPolicies[actor === "p1" ? 0 : 1]!,
          sessionName,
          session,
          actor,
          entries,
          rng,
        );
        if (trajectory) trajectory[trajectory.length - 1]!.a = slot;
        const applied = apply(sessionName, slot, actionEncodingVersion);
        outcome.steps += 1;
        outcome.turns = turn;
        if (applied.terminal) {
          outcome.r = applied.returns;
          break;
        }
      }
      if (trajectory) outcome.trajectory = trajectory;
      const finished = finishOutcome(sessionName, outcome);
      if (finished.r[0] > 0) p1Wins += 1;
      else if (finished.r[0] < 0) p2Wins += 1;
      else draws += 1;
      totalSteps += outcome.steps;
      totalTurns += outcome.turns;
      outcomes.push(finished);
      drop(sessionName);
    }
    return {
      outcomes,
      summary: {
        games,
        p1Wins,
        p2Wins,
        draws,
        avgSteps: games ? totalSteps / games : 0,
        avgTurns: games ? totalTurns / games : 0,
        terminationCounts,
      },
    };
  };

  return {
    info,
    create,
    clone,
    drop,
    actor: (session: string) => {
      const found = get(session);
      return {
        actor: actorOf(found),
        terminal: terminal(found),
        turn: found.engine.getState().G.turnMetadata.turnNumber,
      };
    },
    legal,
    apply,
    step,
    actionDesc,
    loadPolicy,
    bulkSelfPlay,
    observation,
    view,
    suggest,
    /** Test/inspection hook: direct filtered-view access. */
    peekView: (session: string, player: BridgePlayer = "p1"): FilteredMatchView =>
      get(session).engine.getFilteredView((player ?? P1) as EnginePlayerId),
    /** Test/inspection hook: raw engine state for diagnostics. */
    peekState: (session: string) => get(session).engine.getState(),
  };
}

export type CyberpunkBridgeAdapter = ReturnType<typeof cyberpunkAdapter>;
