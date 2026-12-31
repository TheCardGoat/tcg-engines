/**
 * Wire contract between the headless engine server and the Python OpenSpiel
 * bridge. One JSON object per line over stdin/stdout with strict
 * request/response alternation. The Python side mirrors these types.
 *
 * Mirrors the Riftbound bridge protocol (submodules/riftbound/tools/openspiel)
 * so one client design drives both games; game-specific fields are the deck
 * spec shapes and the forcedConcede outcome.
 */

export type BridgePlayer = "p1" | "p2";

/** v1 keeps legacy checkpoint slots; v2 gives gig dice stable semantic keys. */
import type { ActionEncodingVersion } from "@tcg/cyberpunk-engine";
export type { ActionEncodingVersion };

/** Separate game results from harness truncation or recovery. */
export type TerminationReason = "natural" | "max_steps" | "forced_concede";

/**
 * A deck may be:
 * - a named id/title from `src/decks.ts`,
 * - a resolved DeckList ({playerId, playerName, legends[], mainDeck[]} of slugs),
 * - an authored spec ({legends: string[3], mainDeck: Record<name, count>}).
 */
export type DeckSpec = string | Record<string, unknown>;

export interface BridgeCreateParams {
  /** [player one, player two]; player two defaults to a mirror of player one. */
  decks?: [DeckSpec, DeckSpec?];
  seed?: number | string;
  /** Player who chooses who starts; omitted picks a random chooser. */
  firstPlayerChooser?: BridgePlayer;
  /** Engine commands after which an unfinished game is drawn (returns 0). */
  maxSteps?: number;
  /** Skip deck validation (bulk self-play validates pairings once). */
  validate?: boolean;
}

export interface LegalActionEntry {
  /** Integer action id within the configured action space. */
  slot: number;
  /** Stable cross-state encoding of the move semantics. */
  canonical: string;
  /** Human-readable description. Omitted unless explicitly requested —
   * building it for every candidate on every state dominated the legal op. */
  desc?: string;
}

export interface BridgeInfo {
  numPlayers: 2;
  observationShape: number[];
  actionSpaceSize: number;
  maxActions: number;
  server: string;
  defaultDecks: string[];
}

export type SuggestPolicy =
  | "first"
  | "random"
  | "greedy"
  | "expert"
  | "oracle"
  | "oracle-choombattler"
  | "oracle-fast";

/** Seat policy for bulk self-play. `linear:<id>` references weights uploaded
 * via `loadPolicy`, so trained-policy self-play runs entirely server-side.
 * `{ linear: id }` seats cover both the plain linear scorer and the
 * one-hidden-layer MLP scorer (chosen at upload time via `hidden`). */
export type BulkSeatPolicy =
  | "random"
  | "greedy"
  | "expert"
  | "oracle"
  | "oracle-choombattler"
  | "oracle-fast"
  | { linear: string; mulliganTemperature?: number }
  | {
      /** Policy-guided shallow search: score legal moves with the trained
       * policy, then play out the top candidates with greedy on engine forks
       * and keep the candidate with the best resulting position. */
      search: { linear: string; topM?: number; playoutSteps?: number };
    };

export interface BulkTrajectoryStep {
  /** Acting seat index (0 = p1, 1 = p2). */
  p: 0 | 1;
  /** Encoding used by the acting policy; absent in legacy saved records. */
  actionEncodingVersion?: ActionEncodingVersion;
  /** Chosen action slot. */
  a: number;
  /** Legal slots at the decision. */
  l: number[];
  /** Quantized observation tensor (uint8, base64) when enabled. */
  o?: string;
}

export interface BulkGameOutcome {
  /** Terminal returns [p1, p2]. */
  r: [number, number];
  /** Engine commands played. */
  steps: number;
  /** Turn number reached. */
  turns: number;
  /** Why this game ended. Only natural results measure completed gameplay. */
  terminationReason: TerminationReason;
  /** Seat conceded by the harness after a missing/invalid action path. */
  forcedConcede: BridgePlayer | null;
  /** Per-step trajectory when requested. */
  trajectory?: BulkTrajectoryStep[];
}

export interface BulkSelfPlayParams {
  decks?: [DeckSpec, DeckSpec?];
  /** Pairings cycled per game; defaults to [decks] repeated. */
  pairings?: [DeckSpec, DeckSpec][];
  games: number;
  seed?: number | string;
  maxSteps?: number;
  /** Policies per seat. Defaults to random vs random. */
  seatPolicies?: [BulkSeatPolicy, BulkSeatPolicy];
  /** Record per-step trajectories (legal slots + chosen action). */
  trajectories?: boolean;
  /** Include quantized observations in trajectories (default true). */
  trajectoryObs?: boolean;
}

export interface BulkSelfPlayData {
  outcomes: BulkGameOutcome[];
  summary: {
    games: number;
    p1Wins: number;
    p2Wins: number;
    draws: number;
    avgSteps: number;
    avgTurns: number;
    terminationCounts: Record<TerminationReason, number>;
  };
}

export type BridgeRequest =
  | { op: "info" }
  | { op: "ping" }
  | { op: "create"; session: string; params?: BridgeCreateParams }
  | { op: "clone"; session: string; newSession: string }
  | { op: "drop"; session: string }
  | { op: "actor"; session: string }
  | { op: "legal"; session: string; player?: BridgePlayer }
  | { op: "apply"; session: string; slot: number }
  | { op: "obs"; session: string; player: BridgePlayer }
  | { op: "view"; session: string; player?: BridgePlayer }
  | { op: "suggest"; session: string; policy: SuggestPolicy; player?: BridgePlayer }
  /** apply + next legal + returns + observation tensors in one round trip. */
  | {
      op: "step";
      session: string;
      slot: number;
      obs?: "both" | "actor" | "none";
    }
  | { op: "actionDesc"; session: string; slot: number }
  | { op: "bulkSelfPlay"; params: BulkSelfPlayParams }
  | {
      op: "loadPolicy";
      weights: string;
      obsSize: number;
      hidden?: number;
      encoding?: "base64" | "gzip+base64";
      actionEncodingVersion?: ActionEncodingVersion;
      /** Applies only to ordinary main-phase action prompts; default 1. */
      ordinaryActionTemperature?: number;
    };

export type BridgeResult<T> = ({ ok: true } & T) | { ok: false; error: string };

export interface CreateData {
  seed: string;
  firstPlayer: BridgePlayer | null;
  actor: BridgePlayer | null;
  terminal: boolean;
  turn: number;
}

export interface CloneData {
  session: string;
}
export interface DropData {
  dropped: boolean;
}
export interface ActorData {
  actor: BridgePlayer | null;
  terminal: boolean;
  turn: number;
}
export interface LegalData {
  actor: BridgePlayer | null;
  terminal: boolean;
  legal: LegalActionEntry[];
}
export interface ApplyData {
  terminal: boolean;
  /** Null while the game is still live. */
  terminationReason: TerminationReason | null;
  forcedEnd: boolean;
  /** Set when the engine had no acting player and the harness conceded for it. */
  forcedConcede: BridgePlayer | null;
  actor: BridgePlayer | null;
  turn: number;
  rewards: [number, number];
  returns: [number, number];
}
export interface ObsData {
  player: BridgePlayer;
  shape: number[];
  tensor: number[];
  string: string;
}
export interface ViewData {
  view: unknown;
}
export interface SuggestData extends LegalActionEntry {
  policy: SuggestPolicy;
  /** Set when the requested policy could not produce a legal slot. */
  fallback?: string;
}
export interface InfoData extends BridgeInfo {}
export interface PingData {
  version: string;
}
export interface StepData extends ApplyData {
  /** Legal slots (+ canonical) for the next actor; empty when terminal. */
  legal: { slot: number; canonical: string }[];
  /** Observation tensors; both seats by default, actor only on request. */
  obs?: { p1?: number[]; p2?: number[]; actor?: BridgePlayer };
}
export interface ActionDescData {
  desc: string;
}
export interface LoadPolicyData {
  policyId: string;
}

export type BridgeResponse =
  | BridgeResult<CreateData>
  | BridgeResult<CloneData>
  | BridgeResult<DropData>
  | BridgeResult<ActorData>
  | BridgeResult<LegalData>
  | BridgeResult<ApplyData>
  | BridgeResult<ObsData>
  | BridgeResult<ViewData>
  | BridgeResult<SuggestData>
  | BridgeResult<InfoData>
  | BridgeResult<PingData>
  | BridgeResult<StepData>
  | BridgeResult<ActionDescData>
  | BridgeResult<LoadPolicyData>
  | BridgeResult<BulkSelfPlayData>
  | { ok: false; error: string };
