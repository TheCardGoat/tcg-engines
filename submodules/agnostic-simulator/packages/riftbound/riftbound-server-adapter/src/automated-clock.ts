import { z } from "zod";
import { createReserveClocks, type TimeControlConfig } from "@tcg/shared/game-engine";

/** Compatible with the shared timeout service's ctx clock projection. */
export const riftboundClockSchema = z.strictObject({
  timeControl: z.strictObject({
    mode: z.literal("chess"),
    config: z.strictObject({
      graceMs: z.number().nonnegative(),
      incrementMs: z.number().nonnegative(),
    }),
  }),
  clockState: z.record(
    z.string(),
    z.strictObject({
      reserveMsRemaining: z.number(),
      totalConsumedMs: z.number().nonnegative(),
      movesMade: z.number().int().nonnegative(),
      lastUpdatedAtMs: z.number(),
      isOnClock: z.boolean(),
    }),
  ),
});
export type RiftboundClock = z.infer<typeof riftboundClockSchema>;

export function createRiftboundClock(
  config: TimeControlConfig | undefined,
  seats: readonly string[],
  active: string,
  now: number,
): RiftboundClock | undefined {
  if (!config || config.mode === "none") return undefined;
  if (config.mode !== "chess" || config.delayMs || config.maxDecisionTimeMs)
    throw new Error(
      "Riftbound requires a chess reserve without delay or decision-window overrides",
    );
  if (!Number.isFinite(config.initialReserveMs) || config.initialReserveMs <= 0)
    throw new Error("Riftbound requires a positive time reserve");
  return riftboundClockSchema.parse({
    timeControl: {
      mode: "chess",
      config: { graceMs: config.graceMs ?? 0, incrementMs: config.incrementMs ?? 0 },
    },
    clockState: createReserveClocks(seats, [active], config.initialReserveMs, now),
  });
}
