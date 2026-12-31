import type {
  GrandArchiveAbilityDefinition,
  GrandArchiveAbilityRestriction,
  GrandArchiveResolutionChoice,
  GrandArchiveTargetDeclaration,
} from "@tcg/grand-archive-types";

const source = { kind: "source" } as const;
const enter = { kind: "event", event: { name: "object-entered-field", subject: source } } as const;
const opponent = { binding: "target-opponent" } as const;
const one = { kind: "exactly", amount: 1 } as const;
const targets: GrandArchiveTargetDeclaration[] = [
  {
    kind: "target",
    id: opponent.binding,
    declared: "announcement",
    chooser: "controller",
    unique: true,
    count: one,
    candidates: { kind: "player", players: "each-opponent" },
  },
];
const choice = { kind: "choice", declared: "resolution", chooser: "controller" } as const;
const memory: GrandArchiveResolutionChoice = {
  ...choice,
  id: "revealed-memory",
  chooser: opponent,
  count: { kind: "all" },
  candidates: { kind: "card", zones: ["memory"], relationship: "zone-of", player: opponent },
};
const reveal = { kind: "reveal", player: opponent, selection: memory } as const;

export function compileMemoryAbility(
  id: GrandArchiveAbilityDefinition["id"],
  text: string,
  body: string,
  restrictions: readonly GrandArchiveAbilityRestriction[],
): GrandArchiveAbilityDefinition | undefined {
  const base = { id, text, ...(restrictions.length ? { restrictions } : {}) };
  const rules = body.trim().replaceAll("’", "'");
  if (
    rules ===
    "On Enter: As a Spell, target opponent reveals all cards in their memory. You choose a card from among them and banish it until Ganieda's Memories leaves the field."
  )
    return {
      ...base,
      kind: "triggered",
      trigger: enter,
      targets,
      effect: {
        kind: "perform-as",
        sourceKind: "spell",
        effect: {
          kind: "sequence",
          effects: [
            reveal,
            {
              kind: "choose",
              selection: {
                ...choice,
                id: "chosen-card",
                count: one,
                candidates: { kind: "card", binding: memory.id },
              },
              effect: {
                kind: "move",
                subject: { kind: "bound", binding: "chosen-card" },
                from: "memory",
                destination: { zone: "banishment", untilSourceLeavesField: { returnTo: "memory" } },
              },
            },
          ],
        },
      },
    };
  if (
    rules ===
    "Choose a non-advanced element card name. Target opponent reveals all cards in their memory. If one or more cards with the chosen name is revealed this way, that opponent discards one of them."
  )
    return {
      ...base,
      kind: "card-resolution",
      targets,
      effect: {
        kind: "sequence",
        effects: [
          {
            kind: "choose-value",
            trackAs: "chosen-card-name",
            selection: {
              ...choice,
              id: "chosen-card-name",
              count: one,
              candidates: {
                kind: "characteristic",
                characteristic: "card-name",
                optionsFrom: { kind: "element-category", value: "non-advanced" },
              },
            },
          },
          reveal,
          {
            kind: "discard",
            player: opponent,
            selection: {
              ...choice,
              id: "discarded-card",
              chooser: opponent,
              count: one,
              candidates: {
                kind: "card",
                binding: memory.id,
                filter: {
                  kind: "matches-tracked-characteristic",
                  key: "chosen-card-name",
                  characteristic: "card-name",
                },
              },
            },
          },
        ],
      },
    };
  if (
    rules ===
    "On Enter: Look at the top four cards of target opponent's deck. If you control an Elysian object, look at all cards in that opponent's deck instead. Banish a card from among them and put the rest back on the bottom in a random order."
  ) {
    const looked = "looked-cards",
      banished = "banished-card";
    return {
      ...base,
      kind: "triggered",
      trigger: enter,
      targets,
      effect: {
        kind: "sequence",
        effects: [
          {
            kind: "look-at",
            player: "controller",
            selection: {
              ...choice,
              id: looked,
              count: {
                kind: "conditional",
                condition: {
                  kind: "controls",
                  player: "controller",
                  filter: { kind: "subtype", oneOf: ["ELYSIAN"] },
                },
                then: { kind: "all" },
                else: { kind: "exactly", amount: 4 },
              },
              candidates: {
                kind: "card",
                zones: ["main-deck"],
                player: opponent,
                relationship: "zone-of",
                fromTop: true,
              },
            },
          },
          {
            kind: "choose",
            selection: {
              ...choice,
              id: banished,
              count: one,
              candidates: { kind: "card", binding: looked },
            },
            effect: {
              kind: "sequence",
              effects: [
                {
                  kind: "track-characteristic",
                  subject: { kind: "bound", binding: banished },
                  characteristic: "card-name",
                  trackAs: "banished-name",
                },
                { kind: "banish-object", subject: { kind: "bound", binding: banished } },
              ],
            },
          },
          {
            kind: "move",
            subject: { kind: "binding-remainder", binding: looked, excluding: banished },
            destination: {
              zone: "main-deck",
              placement: { kind: "bottom", order: { kind: "random" } },
            },
          },
        ],
      },
    };
  }
  if (
    rules ===
    "Cards your opponents activate with the same name as the banished card cost (6) more to activate."
  )
    return {
      ...base,
      kind: "static",
      staticKind: "effects",
      effects: [
        {
          kind: "rule-modification",
          mode: "modify-cost",
          action: "activate",
          activationKind: "card",
          costKind: "reserve",
          costOperation: "add",
          amount: 6,
          subject: { kind: "player", player: "each-opponent" },
          filter: {
            kind: "matches-tracked-characteristic",
            key: "banished-name",
            characteristic: "card-name",
          },
          duration: { kind: "while-source-in-functional-zone" },
        },
      ],
    };
  if (
    rules ===
    "Banish Master Cerebral Equalizer: Each player chooses all but seven cards from their hand and/or memory and puts them on the bottom of their deck in any order."
  )
    return {
      ...base,
      kind: "activated",
      activation: "ability",
      cost: { kind: "banish-self" },
      effect: {
        kind: "choose",
        selection: {
          ...choice,
          id: "excess",
          ordered: true,
          chooser: "each-player",
          count: {
            kind: "exactly",
            amount: {
              kind: "calculate",
              operator: "maximum",
              operands: [
                0,
                {
                  kind: "calculate",
                  operator: "subtract",
                  operands: [
                    {
                      kind: "count",
                      collection: { zones: ["hand", "memory"], player: "controller" },
                    },
                    7,
                  ],
                },
              ],
            },
          },
          candidates: {
            kind: "card",
            zones: ["hand", "memory"],
            player: "each-player",
            relationship: "zone-of",
          },
        },
        effect: {
          kind: "move",
          subject: { kind: "bound", binding: "excess" },
          destination: { zone: "main-deck", placement: { kind: "bottom" } },
        },
      },
    };
  if (
    rules ===
    "Each opponent may discard a card from their hand or memory with a reserve cost different from the reserve costs among your omens. If they don't, deal 8 damage to that opponent's champion, and you draw a card into your memory."
  ) {
    const player = { binding: "opponent" } as const;
    return {
      ...base,
      kind: "card-resolution",
      effect: {
        kind: "sequence",
        effects: [
          {
            kind: "choose",
            selection: {
              ...choice,
              id: "omens",
              count: { kind: "all" },
              candidates: {
                kind: "card",
                zones: ["banishment"],
                player: "controller",
                relationship: "zone-of",
                filter: { kind: "has-counter", counter: "omen" },
              },
            },
          },
          {
            kind: "for-each-player",
            players: "each-opponent",
            bindEachAs: player.binding,
            effect: {
              kind: "sequence",
              effects: [
                {
                  kind: "discard",
                  player,
                  selection: {
                    ...choice,
                    id: "payment",
                    chooser: player,
                    count: { kind: "up-to", amount: 1 },
                    candidates: {
                      kind: "card",
                      zones: ["hand", "memory"],
                      player,
                      relationship: "zone-of",
                      filter: {
                        kind: "not",
                        filter: {
                          kind: "same-characteristic",
                          binding: "omens",
                          characteristic: "reserve-cost",
                        },
                      },
                    },
                  },
                },
                {
                  kind: "conditional",
                  condition: {
                    kind: "not",
                    condition: { kind: "effect-succeeded", binding: "payment" },
                  },
                  then: {
                    kind: "sequence",
                    effects: [
                      {
                        kind: "deal-damage",
                        amount: 8,
                        source,
                        recipient: { kind: "champion", player },
                      },
                      { kind: "draw", player: "controller", amount: 1, to: "memory" },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    };
  }
}
