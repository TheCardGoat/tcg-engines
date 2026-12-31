import { createInterface } from "node:readline";
import { BRIDGE_PROTOCOL_VERSION } from "./defaults.ts";
import type { BridgeRequest, BridgeResponse, BridgePlayer } from "./protocol.ts";

/**
 * Game-agnostic JSON-line server loop. Reads requests from an input stream,
 * dispatches to the adapter, writes one response line per request. Strict
 * request/response alternation keeps the protocol trivially implementable on
 * the client side (no framing beyond newline-delimited JSON). Mirrors the
 * Riftbound bridge server.
 */

export interface GameAdapter {
  info(): {
    numPlayers: 2;
    observationShape: number[];
    actionSpaceSize: number;
    maxActions: number;
    server: string;
    defaultDecks: string[];
  };
  create(
    session: string,
    params: import("./protocol.ts").BridgeCreateParams | undefined,
  ): import("./protocol.ts").CreateData;
  clone(from: string, to: string): void;
  drop(session: string): void;
  actor(session: string): { actor: BridgePlayer | null; terminal: boolean; turn: number };
  legal(session: string, player?: BridgePlayer): import("./protocol.ts").LegalActionEntry[];
  apply(session: string, slot: number): import("./protocol.ts").ApplyData;
  step(
    session: string,
    slot: number,
    obs?: "both" | "actor" | "none",
  ): import("./protocol.ts").StepData;
  actionDesc(session: string, slot: number): import("./protocol.ts").ActionDescData;
  loadPolicy(
    weights: string,
    obsSize: number,
    hidden?: number,
    encoding?: "base64" | "gzip+base64",
    actionEncodingVersion?: import("./protocol.ts").ActionEncodingVersion,
    ordinaryActionTemperature?: number,
  ): import("./protocol.ts").LoadPolicyData;
  bulkSelfPlay(
    params: import("./protocol.ts").BulkSelfPlayParams,
  ): import("./protocol.ts").BulkSelfPlayData;
  observation(
    session: string,
    player: BridgePlayer,
  ): { player: BridgePlayer; shape: number[]; tensor: number[]; string: string };
  view(session: string, player?: BridgePlayer): { view: unknown };
  suggest(
    session: string,
    policy: import("./protocol.ts").SuggestPolicy,
    player?: BridgePlayer,
  ): import("./protocol.ts").SuggestData;
}

const MAX_SESSIONS = 4096;

export async function serve(
  adapter: GameAdapter,
  input: NodeJS.ReadableStream,
  output: NodeJS.WritableStream,
  options: { sessions?: Map<string, unknown> } = {},
): Promise<void> {
  const sessions = options.sessions ?? new Map();
  const write = (response: BridgeResponse) => {
    output.write(`${JSON.stringify(response)}\n`);
  };
  const lines = createInterface({ input: input as NodeJS.ReadableStream });
  for await (const line of lines) {
    if (!line.trim()) continue;
    let request: BridgeRequest;
    try {
      request = JSON.parse(line) as BridgeRequest;
    } catch (error) {
      write({ ok: false, error: `Unparseable request: ${(error as Error).message}` });
      continue;
    }
    try {
      write(dispatch(adapter, sessions, request));
    } catch (error) {
      write({ ok: false, error: (error as Error).message });
    }
  }
}

function evictOldestIfNeeded(sessions: Map<string, unknown>): void {
  while (sessions.size >= MAX_SESSIONS) {
    const oldest = sessions.keys().next().value;
    if (oldest === undefined) return;
    sessions.delete(oldest);
  }
}

function dispatch(
  adapter: GameAdapter,
  sessions: Map<string, unknown>,
  request: BridgeRequest,
): BridgeResponse {
  switch (request.op) {
    case "ping":
      return { ok: true, version: String(BRIDGE_PROTOCOL_VERSION) };
    case "info": {
      const data = adapter.info();
      return { ok: true, ...data };
    }
    case "create": {
      evictOldestIfNeeded(sessions);
      const data = adapter.create(request.session, request.params);
      return { ok: true, session: request.session, ...data };
    }
    case "clone": {
      adapter.clone(request.session, request.newSession);
      return { ok: true, session: request.newSession };
    }
    case "drop":
      adapter.drop(request.session);
      return { ok: true, dropped: true };
    case "actor":
      return { ok: true, ...adapter.actor(request.session) };
    case "legal": {
      const actor = adapter.actor(request.session);
      return { ok: true, ...actor, legal: adapter.legal(request.session, request.player) };
    }
    case "apply":
      return { ok: true, ...adapter.apply(request.session, request.slot) };
    case "obs":
      return { ok: true, ...adapter.observation(request.session, request.player) };
    case "view":
      return { ok: true, ...adapter.view(request.session, request.player) };
    case "suggest":
      return { ok: true, ...adapter.suggest(request.session, request.policy, request.player) };
    case "step":
      return { ok: true, ...adapter.step(request.session, request.slot, request.obs) };
    case "actionDesc":
      return { ok: true, ...adapter.actionDesc(request.session, request.slot) };
    case "loadPolicy":
      return {
        ok: true,
        ...adapter.loadPolicy(
          request.weights,
          request.obsSize,
          request.hidden,
          request.encoding,
          request.actionEncodingVersion,
          request.ordinaryActionTemperature,
        ),
      };
    case "bulkSelfPlay":
      return { ok: true, ...adapter.bulkSelfPlay(request.params) };
    default: {
      const exhaustive: never = request;
      return {
        ok: false,
        error: `Unsupported op: ${JSON.stringify((exhaustive as BridgeRequest).op)}`,
      };
    }
  }
}

/** Process entry point: serve the adapter over stdin/stdout. */
export async function main(adapter: GameAdapter): Promise<void> {
  const output = process.stdout;
  process.on("SIGTERM", () => process.exit(0));
  try {
    await serve(adapter, process.stdin, output);
  } catch (error) {
    process.stderr.write(`bridge server failed: ${(error as Error).message}\n`);
    process.exitCode = 1;
  }
}
