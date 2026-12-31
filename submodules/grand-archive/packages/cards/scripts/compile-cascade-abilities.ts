import type {
  GrandArchiveAbilityDefinition,
  GrandArchiveAbilityRestriction,
  GrandArchiveCardFilter,
  GrandArchiveEffect,
  GrandArchiveTargetDeclaration,
} from "@tcg/grand-archive-types";

const source = { kind: "source" } as const;
const enter = { kind: "event", event: { name: "object-entered-field", subject: source } } as const;
const one = { kind: "exactly", amount: 1 } as const;
const neos = { kind: "name", value: "Neos Essence" } as const;
const cascade = {
  kind: "cascade",
  tracking: {
    scope: "source-instance",
    includesCurrent: true,
    advancesIfStackEntryFailsToResolve: true,
  },
  copiedAbility: "repeat-pending-effect-without-advancing",
} as const;
const opponent = { binding: "target-opponent" } as const;
const targetOpponent: GrandArchiveTargetDeclaration = {
  id: opponent.binding,
  kind: "target",
  declared: "announcement",
  chooser: "controller",
  count: one,
  candidates: { kind: "player", players: "each-opponent" },
};
const summon = (amount: number): GrandArchiveEffect => ({
  kind: "summon",
  amount,
  object: neos.value,
  controller: "controller",
});
const nonAutomatonAlly: GrandArchiveCardFilter = {
  kind: "all",
  filters: [
    { kind: "type", oneOf: ["ALLY"] },
    { kind: "not", filter: { kind: "subtype", oneOf: ["AUTOMATON"] } },
  ],
};

function offerEssence(then: GrandArchiveEffect): GrandArchiveEffect {
  return {
    kind: "choose",
    selection: {
      id: "essence",
      kind: "choice",
      chooser: "controller",
      declared: "resolution",
      count: { kind: "up-to", amount: 1 },
      candidates: {
        kind: "object",
        zones: ["field"],
        relationship: "controlled-by",
        player: "controller",
        filter: neos,
      },
    },
    effect: {
      kind: "sequence",
      effects: [
        {
          kind: "sacrifice",
          subject: { kind: "bound", binding: "essence" },
          bindResultAs: "sacrificed",
        },
        {
          kind: "conditional",
          condition: { kind: "effect-succeeded", binding: "sacrificed" },
          then,
        },
      ],
    },
  };
}

export function compileCascadeAbility(
  id: GrandArchiveAbilityDefinition["id"],
  text: string,
  body: string,
  restrictions: readonly GrandArchiveAbilityRestriction[],
): GrandArchiveAbilityDefinition | undefined {
  const base = { id, text, ...(restrictions.length ? { restrictions } : {}) };
  const rules = body.trim().replaceAll("’", "'");
  if (
    rules ===
    "Choose one. If an arcane element card was put into your banishment this turn, choose two instead. You may choose the same mode more than once—\n• Deal 6 damage to up to one target ally.\n• Empower 4.\n• Draw a card into your memory."
  )
    return {
      ...base,
      kind: "card-resolution",
      effect: {
        kind: "select-modes",
        allowRepeat: true,
        choose: {
          kind: "conditional",
          condition: {
            kind: "history",
            window: "this-turn",
            event: "card-banished",
            subjectOwner: "controller",
            filter: { kind: "element", oneOf: ["ARCANE"] },
            minimum: 1,
          },
          then: { kind: "exactly", amount: 2 },
          else: one,
        },
        modes: [
          {
            id: "mode-1",
            text: "Deal 6 damage to up to one target ally.",
            targets: [
              {
                kind: "target",
                declared: "announcement",
                chooser: "controller",
                id: "target-1",
                count: { kind: "up-to", amount: 1 },
                candidates: {
                  kind: "object",
                  zones: ["field"],
                  filter: { kind: "type", oneOf: ["ALLY"] },
                },
              },
            ],
            effect: {
              kind: "deal-damage",
              source,
              recipient: { kind: "bound", binding: "target-1" },
              amount: 6,
            },
          },
          {
            id: "mode-2",
            text: "Empower 4.",
            effect: { kind: "keyword-action", action: "empower", amount: 4 },
          },
          {
            id: "mode-3",
            text: "Draw a card into your memory.",
            effect: { kind: "draw", player: "controller", to: "memory", amount: 1 },
          },
        ],
      },
    };
  if (
    rules ===
    "On Enter: Choose one—\n• Summon a Neos Essence token.\n• You may sacrifice an object named Neos Essence. When you do, if target opponent has influence eight or more, they banish two cards at random from their memory."
  )
    return {
      ...base,
      kind: "triggered",
      trigger: enter,
      effect: {
        kind: "select-modes",
        choose: one,
        modes: [
          { id: "mode-1", text: "Summon a Neos Essence token.", effect: summon(1) },
          {
            id: "mode-2",
            text: rules.split("• ")[2]!,
            effect: offerEssence({
              kind: "create-reflexive-trigger",
              targets: [targetOpponent],
              effect: {
                kind: "conditional",
                condition: {
                  kind: "player-property-compare",
                  players: opponent,
                  quantifier: "all",
                  property: "influence",
                  operator: "gte",
                  value: 8,
                },
                then: {
                  kind: "banish",
                  player: opponent,
                  selection: {
                    id: "random-memory",
                    kind: "choice",
                    chooser: opponent,
                    declared: "resolution",
                    method: "random",
                    count: { kind: "exactly", amount: 2 },
                    candidates: {
                      kind: "card",
                      zones: ["memory"],
                      relationship: "zone-of",
                      player: opponent,
                    },
                  },
                },
              },
            }),
          },
        ],
      },
    };
  if (
    rules ===
    "REST: Cascade—\n• 1— Summon two Neos Essence tokens.\n• 2— You may sacrifice an object named Neos Essence. If you do, draw two cards.\n• 3— Target object named Neos Essence becomes an ally in addition to its other types with base power and life 9."
  ) {
    const subject = { kind: "bound", binding: "target-essence" } as const;
    const change = {
      kind: "continuous",
      subjects: subject,
      affectedSet: "locked",
      duration: { kind: "permanent" },
    } as const;
    return {
      ...base,
      kind: "activated",
      activation: "ability",
      cost: { kind: "rest", subject: source },
      cascade: {
        ...cascade,
        advanceOn: "activation",
        modes: [
          {
            id: "cascade-1",
            counts: [1],
            text: "Summon two Neos Essence tokens.",
            effect: summon(2),
          },
          {
            id: "cascade-2",
            counts: [2],
            text: rules.split("• 2— ")[1]!.split("\n")[0]!,
            effect: offerEssence({ kind: "draw", player: "controller", amount: 2 }),
          },
          {
            id: "cascade-3",
            counts: [3],
            text: rules.split("• 3— ")[1]!,
            targets: [
              {
                kind: "target",
                id: subject.binding,
                declared: "announcement",
                chooser: "controller",
                count: one,
                candidates: { kind: "object", zones: ["field"], filter: neos },
              },
            ],
            effect: {
              kind: "sequence",
              effects: [
                {
                  ...change,
                  layer: { layer: "B", modifies: "type" },
                  change: {
                    kind: "add-characteristic",
                    characteristic: { kind: "type", value: "ALLY" },
                  },
                },
                {
                  ...change,
                  layer: { layer: "A", modifies: "base-stats" },
                  change: { kind: "numeric", property: "power", operation: "set", amount: 9 },
                },
                {
                  ...change,
                  layer: { layer: "A", modifies: "base-stats" },
                  change: { kind: "numeric", property: "life", operation: "set", amount: 9 },
                },
              ],
            },
          },
        ],
      },
    };
  }
  if (
    rules ===
    "At the beginning of your recollection phase, for each Automaton and/or Program object you control, cascade—\n• 1 to 99— Disabling consciousness...\n• 100— Sacrifice Contrapasso Sequence and destroy all non-Automaton allies. For the rest of the game, non-Automaton allies enter the field with two additional debuff counters on them."
  )
    return {
      ...base,
      kind: "triggered",
      trigger: {
        kind: "event",
        event: { name: "phase-begins", phase: "recollection", actor: "controller" },
      },
      cascade: {
        ...cascade,
        advanceOn: "trigger",
        triggerForEach: {
          zones: ["field"],
          player: "controller",
          filter: { kind: "subtype", oneOf: ["AUTOMATON", "PROGRAM"] },
        },
        modes: [
          {
            id: "cascade-wait",
            counts: [1, ...Array.from({ length: 98 }, (_, i) => i + 2)],
            text: "Disabling consciousness...",
            effect: { kind: "no-op" },
          },
          {
            id: "cascade-100",
            counts: [100],
            text: rules.split("• 100— ")[1]!,
            effect: {
              kind: "sequence",
              effects: [
                { kind: "sacrifice", subject: source },
                {
                  kind: "destroy",
                  subject: {
                    kind: "each",
                    collection: { zones: ["field"], filter: nonAutomatonAlly },
                  },
                },
                {
                  kind: "replacement",
                  event: {
                    name: "object-entered-field",
                    subject: { kind: "event-object", filter: nonAutomatonAlly },
                  },
                  operation: {
                    kind: "add-object-counters",
                    counters: [{ counter: "debuff", amount: 2 }],
                  },
                  duration: { kind: "permanent" },
                },
              ],
            },
          },
        ],
      },
    };
}
