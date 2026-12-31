import { z } from "zod";
const id = z.string().min(1).max(512);
export const banListSchema = z.enum(["2026-09-18", "2026-11-23"]);
const cards = z.array(id).max(100);
export const standardDeckSchema = z.object({
  legend: id,
  champion: id,
  main: cards,
  runes: cards,
  battlefields: cards,
  sideboard: cards,
});
export const standardSelectionSchema = z.object({ deck: standardDeckSchema, battlefield: id });
export const standardPoolSchema = z.object({
  banList: banListSchema.optional(),
  matchFormat: z.string().default("best_of_3"),
  stage: z.enum(["registered", "sideboarding", "draw"]),
  registered: standardDeckSchema,
  previous: standardSelectionSchema,
  usedBattlefields: cards,
  printings: z
    .array(
      z.object({ canonicalId: id, printingId: id, quantity: z.number().int().min(1).max(100) }),
    )
    .max(100),
});
export type RiftboundStandardDeck = z.infer<typeof standardDeckSchema>;
export type RiftboundStandardSelection = z.infer<typeof standardSelectionSchema>;
export type RiftboundStandardPool = z.infer<typeof standardPoolSchema>;
export const standardGameContextSchema = z.object({
  kind: z.literal("riftbound-standard-preparation"),
  schemaVersion: z.literal(1),
  seats: z.record(
    id,
    z.object({
      champion: id,
      battlefield: id,
      usedBattlefields: cards,
      banList: banListSchema.optional(),
    }),
  ),
});
export function availableStandardBattlefields(pool: RiftboundStandardPool): string[] {
  return pool.stage === "draw" || pool.matchFormat === "best_of_1"
    ? [pool.previous.battlefield]
    : pool.registered.battlefields.filter((id) => !pool.usedBattlefields.includes(id));
}
