import { CardsMapsSchema, ReplayPlaybackV1Schema } from "@tcg/game-page-contract";
import { z } from "zod";

const legacyMove = z.object({
  stateVersion: z.number(),
  turnNumber: z.number(),
  actorId: z.string(),
  timestamp: z.number(),
  moveId: z.string(),
  input: z.unknown().optional(),
});
const legacy = z.object({
  version: z.literal(2),
  gameType: z.literal("lorcana"),
  gameId: z.string(),
  matchId: z.string(),
  seed: z.string(),
  playerIds: z.tuple([z.string(), z.string()]),
  cardsMaps: CardsMapsSchema.optional(),
  initialState: z.string(),
  steps: z.array(
    z.object({
      acceptedMove: legacyMove.nullable(),
      reversal: z.unknown().optional(),
      patches: z.array(z.record(z.string(), z.unknown())),
      logs: z.array(z.unknown()),
    }),
  ),
  metadata: z.object({
    totalMoves: z.number(),
    totalTurns: z.number(),
    createdAt: z.string(),
    completedAt: z.string(),
    durationMs: z.number().optional(),
    winnerId: z.string().optional(),
    endReason: z.string().optional(),
    matchType: z.string().optional(),
    players: z
      .array(
        z.object({
          id: z.string(),
          displayName: z.string().nullish(),
          username: z.string().nullish(),
        }),
      )
      .optional(),
  }),
  chatMessages: z.unknown().optional(),
});

function object(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value))
    : {};
}

function pointer(path: unknown) {
  if (!Array.isArray(path) || !path.every((p) => typeof p === "string" || Number.isInteger(p)))
    return path;
  return path.map((p) => "/" + String(p).replaceAll("~", "~0").replaceAll("/", "~1")).join("");
}

function normalizePatch(patch: Record<string, unknown>) {
  const path = pointer(patch.path);
  // Classic JSON drops undefined values written by the engine. JSON objects
  // omit those keys, while array elements with undefined values become null.
  if ((patch.op === "add" || patch.op === "replace") && !("value" in patch)) {
    if (Array.isArray(patch.path) && typeof patch.path.at(-1) === "number") {
      return { ...patch, path, value: null };
    }
    return { op: "remove", path };
  }
  return { ...patch, path, ...("from" in patch ? { from: pointer(patch.from) } : {}) };
}

/** Read the format written by the classic Lorcana ZIP exporter and browser store. */
export function parseBrowserReplay(value: unknown) {
  const canonical = ReplayPlaybackV1Schema.safeParse(value);
  if (canonical.success) return canonical;
  const parsed = legacy.safeParse(value);
  if (!parsed.success) return canonical;
  const old = parsed.data;
  let snapshot: Record<string, unknown>;
  try {
    snapshot = object(JSON.parse(old.initialState));
  } catch {
    return canonical;
  }
  const embedded = object(object(snapshot.state).engineSnapshot);
  const state = object(embedded.state ?? snapshot.state ?? snapshot);
  const maps = CardsMapsSchema.safeParse(old.cardsMaps ?? embedded.cardsMaps ?? snapshot.cardsMaps);
  if (!maps.success || !state.G || !state.ctx) return canonical;
  const { players, ...metadata } = old.metadata;
  return ReplayPlaybackV1Schema.safeParse({
    schemaVersion: 1,
    trust: "player_authored_unverified",
    publishedAt: metadata.completedAt,
    resources: { cardsMaps: maps.data },
    chatMessages: old.chatMessages,
    replay: {
      version: 3,
      gameType: old.gameType,
      gameId: old.gameId,
      matchId: old.matchId,
      seed: old.seed,
      participants: old.playerIds.map((id, i) => {
        const p = players?.find((p) => p.id === id);
        return {
          id,
          seat: i + 1,
          displayName: p?.displayName || p?.username || "Player " + (i + 1),
        };
      }),
      initialState: state,
      checkpoints: [],
      metadata,
      steps: old.steps.map(({ acceptedMove, reversal, patches, logs }) => {
        const action = acceptedMove
          ? (() => {
              const { input, ...move } = acceptedMove;
              return { acceptedMove: { ...move, payload: input } };
            })()
          : { acceptedMove: null, reversal };
        return {
          ...action,
          patches: patches.map(normalizePatch),
          logs: logs.map((data) => ({ tag: "engine_log", data })),
        };
      }),
    },
  });
}
