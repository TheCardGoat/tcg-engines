import { z } from "zod";

export const equipmentSlot = z.enum(["weapon1", "weapon2", "head", "chest", "arms", "legs"]);
export const equippedIds = z.partialRecord(equipmentSlot, z.string().min(1));
export const presentedEquipment = z.strictObject({
  equipment: z
    .array(
      z.union([
        z.strictObject({
          slot: equipmentSlot,
          canonicalId: z.string().min(1),
          name: z.string().min(1),
        }),
        z.strictObject({ slot: equipmentSlot, faceDown: z.literal(true) }),
      ]),
    )
    .max(6)
    .refine((cards) => new Set(cards.map((card) => card.slot)).size === cards.length),
});
