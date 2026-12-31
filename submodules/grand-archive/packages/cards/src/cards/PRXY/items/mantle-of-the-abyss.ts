import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";

export const mantleOfTheAbyss: GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> = {
  canonicalId: "1ubrwubSQN",
  slug: "mantle-of-the-abyss",
  definitionKind: "card",
  layout: {
    kind: "single-faced",
    face: {
      id: "1ubrwubSQN:face:default",
      catalogId: "1ubrwubSQN",
      name: "Mantle of the Abyss",
      cost: {
        kind: "memory",
        amount: 0,
      },
      typeLine: {
        supertypes: ["REGALIA"],
        types: ["ITEM"],
        classes: ["CLERIC"],
        subtypes: ["CLERIC", "ROBE"],
      },
      elements: ["FIRE"],
      stats: {},
      rulesText:
        "[Alice Bonus] You may sacrifice a Specter ally to activate this card from your material deck.\n\n[Alice Bonus] (3), Banish Mantle of the Abyss: Generate a Rile the Abyss card and put it into your memory.",
      abilities: [
        {
          id: "1ubrwubSQN-a1",
          kind: "static",
          staticKind: "effects",
          text: "[Alice Bonus] You may sacrifice a Specter ally to activate this card from your material deck.",
          functionalZones: ["material-deck"],
          restrictions: [
            {
              kind: "static",
              name: "champion-bonus",
              condition: {
                kind: "champion-lineage-is",
                name: "Alice",
              },
            },
          ],
          effects: [
            {
              kind: "rule-modification",
              mode: "allow",
              action: "activate",
              subject: {
                kind: "source",
              },
              fromZone: "material-deck",
              cost: {
                kind: "select-and-sacrifice",
                player: "controller",
                count: {
                  kind: "exactly",
                  amount: 1,
                },
                filter: {
                  kind: "all",
                  filters: [
                    {
                      kind: "type",
                      oneOf: ["ALLY"],
                    },
                    {
                      kind: "subtype",
                      oneOf: ["SPECTER"],
                    },
                  ],
                },
              },
              duration: {
                kind: "while-source-in-functional-zone",
              },
            },
          ],
        },
        {
          id: "1ubrwubSQN-a2",
          kind: "activated",
          text: "[Alice Bonus] (3), Banish Mantle of the Abyss: Generate a Rile the Abyss card and put it into your memory.",
          activation: "ability",
          cost: {
            kind: "all",
            costs: [
              {
                kind: "pay-reserve",
                amount: 3,
              },
              {
                kind: "banish-self",
              },
            ],
          },
          restrictions: [
            {
              kind: "static",
              name: "champion-bonus",
              condition: {
                kind: "champion-lineage-is",
                name: "Alice",
              },
            },
          ],
          effect: {
            kind: "generate",
            card: "Rile the Abyss",
            player: "controller",
            destination: {
              zone: "memory",
            },
          },
        },
      ],
    },
  },
};

export default mantleOfTheAbyss;
