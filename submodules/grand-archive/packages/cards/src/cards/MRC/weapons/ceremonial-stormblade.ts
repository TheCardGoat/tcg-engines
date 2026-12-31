import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";

export const ceremonialStormblade: GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> = {
  canonicalId: "au5sw9f8uq",
  slug: "ceremonial-stormblade",
  definitionKind: "card",
  layout: {
    kind: "single-faced",
    face: {
      id: "au5sw9f8uq:face:default",
      catalogId: "au5sw9f8uq",
      name: "Ceremonial Stormblade",
      cost: {
        kind: "memory",
        amount: 0,
      },
      typeLine: {
        supertypes: ["REGALIA"],
        types: ["WEAPON"],
        classes: ["WARRIOR"],
        subtypes: ["WARRIOR", "SWORD"],
      },
      elements: ["WIND"],
      stats: {
        power: 1,
        durability: 1,
      },
      rulesText:
        "[Class Bonus] On Enter: Put a durability counter on Ceremonial Stormblade for each wind element ally you control. (Apply this effect only if your champion’s class matches this card’s class.)",
      abilities: [
        {
          id: "au5sw9f8uq-a1",
          kind: "triggered",
          text: "[Class Bonus] On Enter: Put a durability counter on Ceremonial Stormblade for each wind element ally you control. (Apply this effect only if your champion’s class matches this card’s class.)",
          trigger: {
            kind: "event",
            event: {
              name: "object-entered-field",
              subject: {
                kind: "source",
              },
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
            kind: "add-counter",
            subject: {
              kind: "source",
            },
            counter: "durability",
            amount: {
              kind: "count",
              collection: {
                zones: ["field"],
                player: "controller",
                filter: {
                  kind: "all",
                  filters: [
                    {
                      kind: "element",
                      oneOf: ["WIND"],
                    },
                    {
                      kind: "type",
                      oneOf: ["ALLY"],
                    },
                  ],
                },
              },
            },
          },
        },
      ],
    },
  },
};

export default ceremonialStormblade;
