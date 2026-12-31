import type { TimeControlPlayerState } from "./time-control.js";

/** Shared setup time is free. Charge only the sole remaining decision owner. */
export function createReserveClocks(
  players: readonly string[],
  active: readonly string[],
  reserveMs: number,
  now: number,
): Record<string, TimeControlPlayerState> {
  return Object.fromEntries(
    players.map((id) => [
      id,
      {
        reserveMsRemaining: reserveMs,
        totalConsumedMs: 0,
        movesMade: 0,
        lastUpdatedAtMs: now,
        isOnClock: active.length === 1 && active.includes(id),
      },
    ]),
  );
}

export function remainingReserveMs(player: TimeControlPlayerState, now: number): number {
  return (
    player.reserveMsRemaining - (player.isOnClock ? Math.max(0, now - player.lastUpdatedAtMs) : 0)
  );
}

/** Settle elapsed time before changing decision owners. Invalid commands must not call this. */
export function advanceReserveClocks(
  clocks: Readonly<Record<string, TimeControlPlayerState>>,
  active: readonly string[],
  now: number,
  acceptedActor?: string,
): Record<string, TimeControlPlayerState> {
  return Object.fromEntries(
    Object.entries(clocks).map(([id, player]) => {
      const remaining = remainingReserveMs(player, now);
      return [
        id,
        {
          reserveMsRemaining: remaining,
          totalConsumedMs: player.totalConsumedMs + player.reserveMsRemaining - remaining,
          movesMade: player.movesMade + (id === acceptedActor ? 1 : 0),
          lastUpdatedAtMs: Math.max(now, player.lastUpdatedAtMs),
          isOnClock: active.length === 1 && active.includes(id),
        },
      ];
    }),
  );
}
