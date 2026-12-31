import type { FabEffect } from "@tcg/flesh-and-blood-types";

type NumericOperation = Extract<FabEffect, { type: "modify-numeric" }>["op"];

// CR 6.3.2. These operations apply to an object's base value. They cannot
// modify an event count or replace the amount of an existing power gain.
export const baseOperations = {
  "set-base": "set",
  "multiply-base": "multiply",
  "divide-base": "divide",
} as const;

export function isBaseNumericOperation(op: NumericOperation): op is keyof typeof baseOperations {
  return Object.hasOwn(baseOperations, op);
}
