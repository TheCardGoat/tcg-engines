/** A persisted execution contract. A version change never falls back to another adapter. */
export interface RuntimeExecutionProfile {
  readonly id: string;
  readonly version: number;
  readonly authority: "rules-engine" | "manual";
}

export function parseRuntimeExecutionProfile(value: unknown): RuntimeExecutionProfile {
  if (
    !value ||
    typeof value !== "object" ||
    !("id" in value) ||
    typeof value.id !== "string" ||
    !/^[a-z][a-z0-9-]{0,63}$/.test(value.id) ||
    !("version" in value) ||
    typeof value.version !== "number" ||
    !Number.isSafeInteger(value.version) ||
    value.version < 1 ||
    !("authority" in value) ||
    (value.authority !== "rules-engine" && value.authority !== "manual") ||
    Object.keys(value).some((key) => !["id", "version", "authority"].includes(key))
  )
    throw new Error("Invalid runtime execution profile");
  return { id: value.id, version: value.version, authority: value.authority };
}

export function sameRuntimeExecutionProfile(
  first: RuntimeExecutionProfile | undefined,
  second: RuntimeExecutionProfile | undefined,
): boolean {
  return first === undefined
    ? second === undefined
    : second !== undefined &&
        first.id === second.id &&
        first.version === second.version &&
        first.authority === second.authority;
}
