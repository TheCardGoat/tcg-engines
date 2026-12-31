import { isPlayableGameSlug, type PlayableGameSlug } from "./games.js";
import type { EventName, InboxEnvelope, PayloadOf } from "./inbox.js";
import type { RealtimeViewerScope } from "./viewer-scope.js";

export interface BuildEnvelopeArgs<E extends EventName> {
  type: E;
  payload: PayloadOf<E>;
  gameSlug: PlayableGameSlug;
  correlationId: string;
  socketId: string;
  userId: string | null;
  authed: boolean;
  viewerScope?: RealtimeViewerScope;
  /** Optional W3C tracecontext carrier injected by the gateway. */
  traceparent?: string;
  tracestate?: string;
}

export function buildEnvelope<E extends EventName>(args: BuildEnvelopeArgs<E>): InboxEnvelope<E> {
  return {
    v: 1,
    type: args.type,
    gameSlug: args.gameSlug,
    correlationId: args.correlationId,
    socketId: args.socketId,
    userId: args.userId,
    authed: args.authed,
    ...(args.viewerScope ? { viewerScope: args.viewerScope } : {}),
    ts: Date.now(),
    payload: args.payload,
    ...(args.traceparent ? { traceparent: args.traceparent } : {}),
    ...(args.tracestate ? { tracestate: args.tracestate } : {}),
  };
}

/** Encode a command for the match worker channel. */
export function serializeEnvelope(env: InboxEnvelope): Record<string, string> {
  const fields: Record<string, string> = {
    v: String(env.v),
    type: env.type,
    gameSlug: env.gameSlug,
    correlationId: env.correlationId,
    socketId: env.socketId,
    userId: env.userId ?? "-",
    authed: env.authed ? "1" : "0",
    ts: String(env.ts),
    payload: JSON.stringify(env.payload),
  };
  if (env.viewerScope) fields.viewerScope = JSON.stringify(env.viewerScope);
  if (env.traceparent) fields.traceparent = env.traceparent;
  if (env.tracestate) fields.tracestate = env.tracestate;
  return fields;
}

/** Reject malformed commands, unsupported versions and unknown namespaces. */
export function parseEnvelope(fields: Record<string, string | undefined>): InboxEnvelope | null {
  const v = fields.v;
  const type = fields.type;
  const gameSlugRaw = fields.gameSlug;
  const correlationId = fields.correlationId;
  const socketId = fields.socketId;
  const userIdRaw = fields.userId;
  const authedRaw = fields.authed;
  const tsRaw = fields.ts;
  const payloadRaw = fields.payload;
  if (
    v !== "1" ||
    typeof type !== "string" ||
    typeof correlationId !== "string" ||
    typeof socketId !== "string" ||
    typeof authedRaw !== "string" ||
    typeof tsRaw !== "string" ||
    typeof payloadRaw !== "string" ||
    !isPlayableGameSlug(gameSlugRaw)
  ) {
    return null;
  }
  let payload: unknown;
  try {
    payload = JSON.parse(payloadRaw);
  } catch {
    return null;
  }
  const ts = Number(tsRaw);
  if (!Number.isFinite(ts)) return null;
  const traceparent = fields.traceparent;
  const tracestate = fields.tracestate;
  let viewerScope: RealtimeViewerScope | undefined;
  if (fields.viewerScope) {
    try {
      const parsedScope = JSON.parse(fields.viewerScope) as RealtimeViewerScope;
      if (
        !parsedScope ||
        typeof parsedScope !== "object" ||
        typeof parsedScope.matchId !== "string" ||
        typeof parsedScope.gameId !== "string" ||
        (parsedScope.role !== "player" && parsedScope.role !== "spectator") ||
        typeof parsedScope.expiresAt !== "number"
      ) {
        return null;
      }
      viewerScope = parsedScope;
    } catch {
      return null;
    }
  }
  return {
    v: 1,
    type: type as EventName,
    gameSlug: gameSlugRaw,
    correlationId,
    socketId,
    userId: userIdRaw && userIdRaw !== "-" ? userIdRaw : null,
    authed: authedRaw === "1",
    ts,
    payload: payload as PayloadOf<EventName>,
    ...(viewerScope ? { viewerScope } : {}),
    ...(traceparent ? { traceparent } : {}),
    ...(tracestate ? { tracestate } : {}),
  };
}
