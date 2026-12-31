/**
 * Wire contract between the headless engine server and the Python OpenSpiel
 * bridge. One JSON object per line over stdin/stdout with strict
 * request/response alternation. The Python side mirrors these types.
 */

export type BridgePlayer = "p1" | "p2";

/** Tournament deck name or an inline DeckList JSON object. */
export type DeckSpec = string | object;

export interface BridgeCreateParams {
  /** [player one, player two]; player two defaults to a mirror of player one. */
  decks?: [DeckSpec, DeckSpec?];
  seed?: number;
  firstPlayer?: BridgePlayer;
  battlefields?: [string, string];
  format?: "standard";
  /** Relaxed deck sizes (createTestGame) for fast test scenarios. */
  test?: boolean;
}

export interface LegalActionEntry {
  /** Integer action id within the configured action space. */
  slot: number;
  /** Stable cross-state encoding of the move semantics. */
  canonical: string;
  /** Human-readable description (also used for action_to_string). */
  desc: string;
}

export interface BridgeInfo {
  numPlayers: 2;
  observationShape: number[];
  actionSpaceSize: number;
  maxActions: number;
  server: string;
  defaultDecks: string[];
}

export type SuggestPolicy = "first" | "random" | "expert";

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
  | { op: "suggest"; session: string; policy: SuggestPolicy; player?: BridgePlayer };

export interface CreateData {
  session: string;
  seed: number;
  firstPlayer: BridgePlayer;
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
  forcedEnd: boolean;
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

export type BridgeResponse =
  | BridgeOk<"create", CreateData>
  | BridgeOk<"clone", CloneData>
  | BridgeOk<"drop", DropData>
  | BridgeOk<"actor", ActorData>
  | BridgeOk<"legal", LegalData>
  | BridgeOk<"apply", ApplyData>
  | BridgeOk<"obs", ObsData>
  | BridgeOk<"view", ViewData>
  | BridgeOk<"suggest", SuggestData>
  | BridgeOk<"info", InfoData>
  | BridgeOk<"ping", PingData>
  | BridgeFailure;

/** Every success response echoes the request op so clients can discriminate. */
export type BridgeOk<Op extends string, T> = { ok: true; op: Op } & T;
export interface BridgeFailure {
  ok: false;
  op?: string;
  error: string;
}
