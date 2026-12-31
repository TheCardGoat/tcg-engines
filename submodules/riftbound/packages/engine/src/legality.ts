import type { Domain } from "@tcg/riftbound-types";
export class IllegalAction extends Error {}
export function requireLegal(condition: unknown, message: string): asserts condition {
  if (!condition) throw new IllegalAction(message);
}

/** Diagnostic only: normal rejected-action results retain their existing shape. */
export class ResourceShortfall extends IllegalAction {
  constructor(
    message: string,
    readonly resource: "energy" | "power",
    readonly preferredPowerDomains?: readonly Domain[],
  ) {
    super(message);
  }
}
