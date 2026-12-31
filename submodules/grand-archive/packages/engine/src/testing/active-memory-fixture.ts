import type {
  GrandArchiveAbilityDefinition,
  GrandArchiveCard,
  GrandArchiveExecutableAbility,
} from "@tcg/grand-archive-types";

export function activeMemoryFixture(
  base: GrandArchiveCard<GrandArchiveAbilityDefinition>,
  immortal = false,
): GrandArchiveCard<GrandArchiveExecutableAbility> {
  if (base.layout.kind !== "single-faced") throw new Error("Expected single face");
  const canonicalId = immortal ? "immortal-active-memory" : "active-memory";
  const abilities: GrandArchiveExecutableAbility[] = [
    {
      id: "activeMemory-a1",
      kind: "static",
      staticKind: "intrinsic",
      text: "Active Memory",
      keyword: { name: "active-memory" },
    },
    {
      id: "activeMemory-a2",
      kind: "static",
      staticKind: "intrinsic",
      text: "Active Memory",
      keyword: { name: "active-memory" },
    },
  ];
  if (immortal)
    abilities.push({
      id: "activeMemory-a3",
      kind: "static",
      staticKind: "intrinsic",
      text: "Immortality",
      keyword: { name: "immortality" },
    });
  return {
    ...base,
    canonicalId,
    slug: canonicalId,
    layout: {
      kind: "single-faced",
      face: {
        ...base.layout.face,
        id: `${canonicalId}:face:default`,
        catalogId: canonicalId,
        name: immortal ? "Immortal Active Memory fixture" : "Active Memory fixture",
        abilities,
      },
    },
  };
}
