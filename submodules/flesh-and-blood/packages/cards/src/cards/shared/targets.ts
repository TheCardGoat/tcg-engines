import type { FabTarget } from "@tcg/flesh-and-blood-types/authoring";

/** CR 1.8.5d. "Any target" for damage includes heroes and living permanents. */
export const anyDamageTarget = {
  selector: "object",
  declared: "on-stack",
  zones: ["hero", "permanent"],
  filter: { hasProperty: "life" },
  count: 1,
} as const satisfies FabTarget;
