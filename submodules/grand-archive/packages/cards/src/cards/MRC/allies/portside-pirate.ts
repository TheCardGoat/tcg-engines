import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";

export const portsidePirate: GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> = {
  canonicalId: "6p3p5iqigc",
  slug: "portside-pirate",
  definitionKind: "card",
  layout: {
    kind: "single-faced",
    face: {
      id: "6p3p5iqigc:face:default",
      catalogId: "6p3p5iqigc",
      name: "Portside Pirate",
      cost: {
        kind: "reserve",
        amount: 3,
      },
      typeLine: {
        supertypes: [],
        types: ["ALLY"],
        classes: ["ASSASSIN"],
        subtypes: ["ASSASSIN", "HUMAN"],
      },
      elements: ["WATER"],
      stats: {
        power: 1,
        life: 1,
      },
      rulesText:
        "[Class Bonus] Banish a card with floating memory from your graveyard: Put a buff counter on Portside Pirate and it gains stealth until end of turn. (This unit can’t be targeted by attacks unless permitted by true sight.)",
      abilities: [
        {
          id: "6p3p5iqigc-a1",
          kind: "activated",
          text: "[Class Bonus] Banish a card with floating memory from your graveyard: Put a buff counter on Portside Pirate and it gains stealth until end of turn. (This unit can’t be targeted by attacks unless permitted by true sight.)",
          activation: "ability",
          cost: {
            kind: "select-and-move",
            player: "controller",
            from: "graveyard",
            to: "banishment",
            count: {
              kind: "exactly",
              amount: 1,
            },
            filter: {
              kind: "has-keyword",
              keyword: "floating-memory",
            },
          },
          restrictions: [
            {
              kind: "static",
              name: "class-bonus",
              condition: {
                kind: "champion-matches-source",
                characteristic: "class",
              },
            },
          ],
          effect: {
            kind: "sequence",
            effects: [
              {
                kind: "add-counter",
                subject: {
                  kind: "source",
                },
                counter: "buff",
                amount: 1,
              },
              {
                kind: "continuous",
                subjects: {
                  kind: "source",
                },
                affectedSet: "locked",
                duration: {
                  kind: "this-turn",
                },
                layer: {
                  layer: "D",
                  modifies: "ability",
                },
                change: {
                  kind: "grant-keyword",
                  keyword: {
                    name: "stealth",
                  },
                },
              },
            ],
          },
        },
      ],
    },
  },
};

export default portsidePirate;
