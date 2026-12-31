import type { GameAdapter, ServerGameAdapter } from "./types.js";
import {
  parseRuntimeExecutionProfile,
  sameRuntimeExecutionProfile,
  type RuntimeExecutionProfile,
} from "./execution-profile.js";

const adapters = new Map<string, GameAdapter>();
const profileAdapters = new Map<string, GameAdapter>();

function profileKey(slug: string, profile: RuntimeExecutionProfile): string {
  const parsed = parseRuntimeExecutionProfile(profile);
  return `${slug}/${parsed.id}/${parsed.version}`;
}

/** Register an additional execution mode without changing existing games' default. */
export function registerGameAdapterProfile(adapter: GameAdapter): void {
  if (!adapter.executionProfile)
    throw new Error("An execution-profile adapter must declare its profile");
  const key = profileKey(adapter.slug, adapter.executionProfile);
  const previous = profileAdapters.get(key);
  if (
    previous &&
    !sameRuntimeExecutionProfile(previous.executionProfile, adapter.executionProfile)
  ) {
    throw new Error(`Cannot change authority of registered execution profile "${key}"`);
  }
  profileAdapters.set(key, adapter);
}

/**
 * Register a {@link GameAdapter}. Idempotent — calling twice with the same
 * slug overwrites the prior registration. Apps register their adapters at
 * startup before any match/queue traffic flows.
 */
export function registerGameAdapter(adapter: GameAdapter): void {
  if (adapter.executionProfile) {
    throw new Error("Use registerGameAdapterProfile for an explicit execution profile");
  }
  adapters.set(adapter.slug, adapter);
}

/**
 * Look up an adapter by slug. Throws when no adapter is registered for the
 * slug — call sites should rely on the `requireGameCapability` middleware to
 * 404 unknown games before reaching service code.
 */
export function getGameAdapter(slug: string, profile?: RuntimeExecutionProfile): GameAdapter {
  if (profile !== undefined) {
    const key = profileKey(slug, profile);
    const adapter = profileAdapters.get(key);
    if (!adapter || !sameRuntimeExecutionProfile(adapter.executionProfile, profile)) {
      throw new Error(
        `No GameAdapter registered for execution profile "${key}" with requested authority`,
      );
    }
    return adapter;
  }
  const adapter = adapters.get(slug);
  if (!adapter) {
    throw new Error(
      `No GameAdapter registered for slug "${slug}". Did the host app forget to call registerGameAdapter on startup?`,
    );
  }
  return adapter;
}

export function hasGameAdapter(slug: string): boolean {
  return adapters.has(slug);
}

/** Read the game-owned bot pacing policy from the registered adapter. */
export function getBotTurnScheduling(
  slug: string,
  profile?: RuntimeExecutionProfile,
): GameAdapter["botTurnScheduling"] {
  return getGameAdapter(slug, profile).botTurnScheduling;
}

export function listGameAdapters(): GameAdapter[] {
  return [...adapters.values()];
}

/**
 * Look up an adapter by slug and assert it implements the server-engine
 * methods. Throws when the adapter is missing or doesn't support hosting
 * authoritative play. Use this from game-server code paths so the type
 * system carries the non-optional engine methods.
 */
export function requireServerGameAdapter(
  slug: string,
  profile?: RuntimeExecutionProfile,
): ServerGameAdapter {
  const adapter = getGameAdapter(slug, profile);
  if (
    !adapter.createServerEngine ||
    !adapter.serializeEngine ||
    !adapter.restoreEngine ||
    !adapter.extractCardsMapsFromSnapshot
  ) {
    throw new Error(
      `GameAdapter "${slug}" does not implement the server-engine methods required to host authoritative play.`,
    );
  }
  return adapter as ServerGameAdapter;
}

/**
 * Test-only: clear the registry between test runs so adapters from a prior
 * suite don't leak into the next.
 */
export function __resetGameAdapterRegistryForTests(): void {
  adapters.clear();
  profileAdapters.clear();
}
