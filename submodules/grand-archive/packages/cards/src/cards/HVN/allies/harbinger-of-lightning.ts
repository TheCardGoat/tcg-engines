import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";

export const harbingerOfLightning: GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> = {
  canonicalId: "1i5z6r7s9k",
  slug: "harbinger-of-lightning",
  definitionKind: "card",
  layout: {
    kind: "single-faced",
    face: {
      id: "1i5z6r7s9k:face:default",
      catalogId: "1i5z6r7s9k",
      name: "Harbinger of Lightning",
      cost: {
        kind: "reserve",
        amount: 2,
      },
      typeLine: {
        supertypes: [],
        types: ["ALLY"],
        classes: ["MAGE", "TAMER"],
        subtypes: ["MAGE", "TAMER", "HUMAN"],
      },
      elements: ["ARCANE"],
      stats: {
        power: 2,
        life: 2,
      },
      rulesText:
        "As long as you control an arcane element Shenju ally, ignore this card's elemental requirements as you activate it. \n\n[Class Bonus] On Death: Banish Harbinger of Lightning, and a card at random from your memory. When you do, as a Spell, deal X damage to target champion where X is the total reserve cost of the banished cards.",
      abilities: [
        {
          id: "1i5z6r7s9k-a1",
          kind: "static",
          staticKind: "effects",
          text: "As long as you control an arcane element Shenju ally, ignore this card's elemental requirements as you activate it.",
          effects: [
            {
              kind: "rule-modification",
              mode: "allow",
              action: "ignore-element-requirement",
              subject: {
                kind: "source",
              },
              condition: {
                kind: "collection-exists",
                collection: {
                  zones: ["field"],
                  player: "controller",
                  filter: {
                    kind: "all",
                    filters: [
                      {
                        kind: "type",
                        oneOf: ["ALLY"],
                      },
                      {
                        kind: "element",
                        oneOf: ["ARCANE"],
                      },
                      {
                        kind: "subtype",
                        oneOf: ["SHENJU"],
                      },
                    ],
                  },
                },
              },
              duration: {
                kind: "while-source-in-functional-zone",
              },
            },
          ],
        },
        {
          id: "1i5z6r7s9k-a2",
          kind: "triggered",
          text: "[Class Bonus] On Death: Banish Harbinger of Lightning, and a card at random from your memory. When you do, as a Spell, deal X damage to target champion where X is the total reserve cost of the banished cards.",
          trigger: {
            kind: "event",
            event: {
              name: "object-died",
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
            kind: "sequence",
            effects: [
              {
                kind: "banish-object",
                subject: {
                  kind: "source",
                },
                from: "graveyard",
                bindResultAs: "banished-source",
              },
              {
                kind: "banish",
                player: "controller",
                selection: {
                  id: "random-banished-card",
                  kind: "choice",
                  declared: "resolution",
                  chooser: "controller",
                  count: {
                    kind: "exactly",
                    amount: 1,
                  },
                  candidates: {
                    kind: "card",
                    zones: ["memory"],
                    relationship: "zone-of",
                    player: "controller",
                  },
                  method: "random",
                },
                bindResultAs: "random-banished-card",
              },
              {
                kind: "conditional",
                condition: {
                  kind: "all",
                  conditions: [
                    {
                      kind: "collection-exists",
                      collection: {
                        binding: "banished-source",
                        zones: ["banishment"],
                      },
                    },
                    {
                      kind: "collection-exists",
                      collection: {
                        binding: "random-banished-card",
                        zones: ["banishment"],
                      },
                    },
                  ],
                },
                then: {
                  kind: "bind-value",
                  bindAs: "banished-reserve-total",
                  value: {
                    kind: "calculate",
                    operator: "add",
                    operands: [
                      {
                        kind: "aggregate-property",
                        operation: "sum",
                        collection: {
                          binding: "banished-source",
                        },
                        property: "reserve-cost",
                        basis: "base",
                        emptyValue: 0,
                      },
                      {
                        kind: "aggregate-property",
                        operation: "sum",
                        collection: {
                          binding: "random-banished-card",
                        },
                        property: "reserve-cost",
                        basis: "base",
                        emptyValue: 0,
                      },
                    ],
                  },
                  effect: {
                    kind: "create-reflexive-trigger",
                    targets: [
                      {
                        id: "target-champion",
                        kind: "target",
                        declared: "announcement",
                        chooser: "controller",
                        count: {
                          kind: "exactly",
                          amount: 1,
                        },
                        unique: true,
                        candidates: {
                          kind: "object",
                          zones: ["field"],
                          filter: {
                            kind: "type",
                            oneOf: ["CHAMPION"],
                          },
                        },
                      },
                    ],
                    effect: {
                      kind: "perform-as",
                      sourceKind: "spell",
                      effect: {
                        kind: "deal-damage",
                        source: {
                          kind: "source",
                        },
                        recipient: {
                          kind: "bound",
                          binding: "target-champion",
                        },
                        amount: {
                          kind: "binding",
                          binding: "banished-reserve-total",
                        },
                      },
                    },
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

export default harbingerOfLightning;
