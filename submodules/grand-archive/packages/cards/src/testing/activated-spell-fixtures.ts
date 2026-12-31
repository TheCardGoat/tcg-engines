import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";

export function spellDamageTarget(
  shrouded: boolean,
): GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> {
  const id = `spell-target-${shrouded}`;
  return {
    canonicalId: id,
    slug: id,
    definitionKind: "card",
    layout: {
      kind: "single-faced",
      face: {
        id: `${id}:face:default`,
        catalogId: id,
        name: "Test damage recipient",
        cost: { kind: "reserve", amount: 0 },
        typeLine: { types: ["ALLY"], classes: ["WARRIOR"], subtypes: [], supertypes: [] },
        elements: ["NORM"],
        stats: { power: 1, life: 10 },
        rulesText: shrouded ? "Spellshroud" : "",
        abilities: shrouded
          ? [
              {
                id: `${id}-a1`,
                kind: "static",
                staticKind: "intrinsic",
                text: "Spellshroud",
                keyword: { name: "spellshroud" },
              },
            ]
          : [],
      },
    },
  };
}

// Independent direction control keeps the non-Kongming cases reachable.
export const spellDirectionControl: GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> = {
  canonicalId: "spell-direction",
  slug: "spell-direction",
  definitionKind: "card",
  layout: {
    kind: "single-faced",
    face: {
      id: "spell-direction:face:default",
      catalogId: "spell-direction",
      name: "Test direction control",
      cost: { kind: "none" },
      typeLine: { types: ["ITEM"], classes: ["MAGE"], subtypes: [], supertypes: [] },
      elements: ["NORM"],
      stats: {},
      rulesText: "Choose direction.",
      abilities: [
        {
          id: "spell-direction-a1",
          kind: "activated",
          activation: "ability",
          text: "Choose direction.",
          cost: { kind: "pay-reserve", amount: 0 },
          effect: {
            kind: "choose-direction",
            player: "controller",
            state: "shifting-currents",
            directions: ["north", "east", "south", "west"],
            differentFromCurrent: true,
          },
        },
      ],
    },
  },
};
