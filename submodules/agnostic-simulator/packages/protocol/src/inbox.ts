import type { PlayableGameSlug } from "./games.js";
import type { ClientToServerEvents } from "./events.js";

/** Validated client commands forwarded to the local game dispatcher. */
export type EventName = Exclude<
  keyof ClientToServerEvents,
  "subscribe_matchmaking_dashboard" | "unsubscribe_matchmaking_dashboard"
>;
export type PayloadOf<E extends EventName> = Parameters<ClientToServerEvents[E]>[0];

export interface InboxEnvelopeBase {
  /** Envelope schema version. Bump when changing field shape. */
  v: 1;
  /** The game namespace this envelope is bound to. */
  gameSlug: PlayableGameSlug;
  /** Client-supplied (or gateway-generated) correlation id (ULID-ish). */
  correlationId: string;
  /** Socket.io socket id, used for unicast `:response` replies. */
  socketId: string;
  /** Authenticated user id, or null for anonymous connections. */
  userId: string | null;
  /** True when the gateway middleware verified ticket / JWT / session. */
  authed: boolean;
  /** Verified match/game/role binding, when the connection used scoped access. */
  viewerScope?: import("./viewer-scope.js").RealtimeViewerScope;
  /** Wall-clock ms timestamp at gateway ingress (telemetry only). */
  ts: number;
  /** Optional trace context forwarded to match workers. */
  traceparent?: string;
  /** Optional W3C `tracestate` accompanying `traceparent`. */
  tracestate?: string;
}

export type InboxEnvelope<E extends EventName = EventName> = InboxEnvelopeBase & {
  type: E;
  payload: PayloadOf<E>;
};
