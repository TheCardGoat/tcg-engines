import type {
  GrandArchiveAbilityDefinition,
  GrandArchiveCard,
  GrandArchiveExecutableAbility,
} from "@tcg/grand-archive-types";

// Exercise the printed payment rule without publishing a preview card.
export function sharedReserveFixture(
  base: GrandArchiveCard<GrandArchiveAbilityDefinition>,
): GrandArchiveCard<GrandArchiveExecutableAbility> {
  if (base.layout.kind !== "single-faced") throw new Error("Missing test face");
  return {
    ...base,
    canonicalId: "reserve-test",
    slug: "reserve-test",
    layout: {
      kind: "single-faced",
      face: {
        ...base.layout.face,
        id: "reserve-test:face:default",
        catalogId: "reserve-test",
        name: "Reserve test",
        cost: { kind: "reserve", amount: 2 },
        abilities: [
          {
            id: "reserve-test-a1",
            kind: "static",
            staticKind: "effects",
            text: "Opponents may help pay the reserve cost.",
            effects: [
              {
                kind: "rule-modification",
                mode: "share-reserve",
                action: "pay-cost",
                subject: { kind: "source" },
                activationKind: "card",
                costKind: "reserve",
                duration: { kind: "while-source-in-functional-zone" },
              },
            ],
          },
        ],
      },
    },
  };
}
