import type {
  GrandArchiveAbilityDefinition,
  GrandArchiveAbilityRestriction,
  GrandArchiveAmount,
  GrandArchiveCardFilter,
  GrandArchiveCondition,
  GrandArchiveEffect,
  GrandArchiveSubject,
} from "@tcg/grand-archive-types";

const source = { kind: "source" } as const;
const champion = { kind: "champion", player: "controller" } as const;
const active = { kind: "while-source-in-functional-zone" } as const;
const thisTurn = { kind: "this-turn" } as const;
const ally = { kind: "type", oneOf: ["ALLY"] } as const;
const allBoons: GrandArchiveAmount = {
  kind: "count",
  collection: {
    zones: ["pantheon"],
    filter: {
      kind: "all",
      filters: [
        { kind: "type", oneOf: ["LESSER BOON", "GREATER BOON"] },
        { kind: "facing", value: "face-up" },
      ],
    },
  },
};
const statLayer = { layer: "E", modifies: "stat", sublayer: "modifier" } as const;
function bonus(
  subjects: GrandArchiveSubject,
  property: "power" | "life",
  amount: GrandArchiveAmount,
  temporary = false,
) {
  return {
    kind: "continuous",
    subjects,
    affectedSet: temporary ? "locked" : "dynamic",
    layer: statLayer,
    duration: temporary ? thisTurn : active,
    change: { kind: "numeric", property, operation: "add", amount },
  } as const;
}
function count(
  zone: "graveyard" | "banishment" | "memory",
  filter?: GrandArchiveCardFilter,
): GrandArchiveAmount {
  return {
    kind: "count",
    collection: { zones: [zone], player: "controller", ...(filter ? { filter } : {}) },
  };
}
const capped = (amount: GrandArchiveAmount): GrandArchiveAmount => ({
  kind: "calculate",
  operator: "minimum",
  operands: [amount, 4],
});
const damageTarget = {
  id: "target-1",
  kind: "target",
  declared: "announcement",
  chooser: "controller",
  count: { kind: "exactly", amount: 1 },
  unique: true,
  candidates: {
    kind: "object",
    zones: ["field"],
    filter: { kind: "type", oneOf: ["ALLY", "CHAMPION"] },
  },
} as const;
export function compileScalingAbility(
  id: GrandArchiveAbilityDefinition["id"],
  text: string,
  body: string,
  restrictions: readonly GrandArchiveAbilityRestriction[],
): GrandArchiveAbilityDefinition | undefined {
  const base = { id, text, ...(restrictions.length ? { restrictions } : {}) };
  const passive = { ...base, kind: "static", staticKind: "effects" } as const;
  const resolution = (effect: GrandArchiveEffect): GrandArchiveAbilityDefinition => ({
    ...base,
    kind: "card-resolution",
    effect,
  });
  const rules = body.trim().replaceAll("’", "'");
  const enter = {
    kind: "event",
    event: { name: "object-entered-field", subject: source },
  } as const;
  const suited = { kind: "subtype", oneOf: ["SUITED"] } as const;
  const target = { kind: "bound", binding: damageTarget.id } as const;
  if (rules === "X must be greater than 0.")
    return {
      ...base,
      kind: "card-resolution",
      variables: [{ kind: "chosen", symbol: "X", minimum: 1 }],
      effect: { kind: "no-op" },
    };
  if (rules === "On Enter: Misty's base reserve cost becomes X.")
    return {
      ...base,
      kind: "triggered",
      trigger: enter,
      effect: {
        kind: "continuous",
        subjects: source,
        affectedSet: "locked",
        duration: { kind: "permanent" },
        layer: { layer: "A", modifies: "base-stats" },
        change: {
          kind: "numeric",
          property: "reserve-cost",
          operation: "set",
          amountTiming: "resolution",
          amount: { kind: "variable", symbol: "X", missing: "zero" },
        },
      },
    };
  if (
    /^On Death: You may put a Suited ally card with +reserve cost X or less from your hand or memory onto the field\. If you do, draw a card into your memory\.$/u.test(
      rules,
    )
  )
    return {
      ...base,
      kind: "triggered",
      trigger: { kind: "event", event: { name: "object-died", subject: source } },
      effect: {
        kind: "choose",
        selection: {
          id: "suited",
          kind: "choice",
          declared: "resolution",
          chooser: "controller",
          count: { kind: "up-to", amount: 1 },
          candidates: {
            kind: "card",
            zones: ["hand", "memory"],
            player: "controller",
            relationship: "zone-of",
            filter: {
              kind: "all",
              filters: [
                suited,
                { kind: "type", oneOf: ["ALLY"] },
                {
                  kind: "numeric",
                  comparison: {
                    left: {
                      kind: "property",
                      subject: { kind: "candidate" },
                      property: "reserve-cost",
                      basis: "base",
                    },
                    operator: "lte",
                    right: { kind: "variable", symbol: "X", missing: "zero" },
                  },
                },
              ],
            },
          },
        },
        effect: {
          kind: "sequence",
          effects: [
            {
              kind: "move",
              subject: { kind: "bound", binding: "suited" },
              bindResultAs: "entered",
              destination: { zone: "field" },
            },
            {
              kind: "conditional",
              condition: { kind: "effect-succeeded", binding: "entered" },
              then: { kind: "draw", player: "controller", to: "memory", amount: 1 },
            },
          ],
        },
      },
    };
  const buff = { kind: "add-counter", subject: target, counter: "buff", amount: 1 } as const;
  if (
    rules ===
    "You may pay (2) and banish a fire element Suited card from your hand rather than pay this card's reserve cost."
  ) {
    return {
      ...passive,
      effects: [
        {
          kind: "rule-modification",
          mode: "replace-cost",
          action: "pay-cost",
          subject: source,
          costKind: "reserve",
          cost: {
            kind: "all",
            costs: [
              { kind: "pay-reserve", amount: 2 },
              {
                kind: "select-and-move",
                player: "controller",
                from: "hand",
                to: "banishment",
                count: { kind: "exactly", amount: 1 },
                filter: { kind: "all", filters: [{ kind: "element", oneOf: ["FIRE"] }, suited] },
              },
            ],
          },
          duration: active,
        },
      ],
    };
  }
  if (
    rules ===
    "On Champion Hit: Deal 1+X damage to the hit champion, where X is that champion's base level."
  )
    return {
      ...base,
      kind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "attack-hit",
          subject: source,
          recipient: { kind: "event-object", filter: { kind: "type", oneOf: ["CHAMPION"] } },
        },
      },
      effect: {
        kind: "deal-damage",
        source,
        recipient: { kind: "event-recipient" },
        amount: {
          kind: "calculate",
          operator: "add",
          operands: [
            1,
            {
              kind: "property",
              subject: { kind: "event-recipient" },
              property: "level",
              basis: "base",
            },
          ],
        },
      },
    };
  if (rules === "Five of Clubs has ranged X, where X is twice the amount of buff counters on it.")
    return {
      ...passive,
      effects: [
        {
          kind: "continuous",
          subjects: source,
          affectedSet: "dynamic",
          duration: active,
          layer: { layer: "D", modifies: "ability" },
          change: {
            kind: "grant-keyword",
            keyword: {
              name: "ranged",
              value: {
                kind: "calculate",
                operator: "multiply",
                operands: [2, { kind: "counter-count", subject: source, counter: "buff" }],
              },
            },
          },
        },
      ],
    };
  if (
    rules ===
    "REST: Target Suited ally becomes distant. If it does, remove two durability counters from Trefoil Tower."
  )
    return {
      ...base,
      kind: "activated",
      activation: "ability",
      cost: { kind: "rest", subject: source },
      targets: [
        {
          ...damageTarget,
          candidates: {
            ...damageTarget.candidates,
            filter: { kind: "all", filters: [ally, suited] },
          },
        },
      ],
      effect: {
        kind: "sequence",
        effects: [
          {
            kind: "set-object-state",
            subject: target,
            state: "distant",
            value: true,
            bindResultAs: "became-distant",
          },
          {
            kind: "conditional",
            condition: { kind: "effect-succeeded", binding: "became-distant" },
            then: {
              kind: "remove-counter",
              subject: source,
              counter: "durability",
              amount: 2,
            },
          },
        ],
      },
    };
  if (
    rules ===
    "At the beginning of your end phase, scavenge 3 for a domain card. If a card was scavenged this way, Idyll Quarter loses this ability."
  )
    return {
      ...base,
      kind: "triggered",
      trigger: {
        kind: "event",
        event: { name: "phase-begins", phase: "end", actor: "controller" },
      },
      effect: {
        kind: "sequence",
        effects: [
          {
            kind: "keyword-action",
            action: "scavenge",
            amount: 3,
            filter: { kind: "type", oneOf: ["DOMAIN"] },
            bindResultAs: "scavenged",
          },
          {
            kind: "conditional",
            condition: { kind: "effect-succeeded", binding: "scavenged" },
            then: {
              kind: "continuous",
              subjects: source,
              affectedSet: "locked",
              duration: { kind: "permanent" },
              layer: { layer: "D", modifies: "ability" },
              change: { kind: "remove-abilities", filter: { abilityId: id } },
            },
          },
        ],
      },
    };
  if (
    // Heated Ravager, 2026-12-18 Index erratum. The canonical paragraph still
    // uses the printed wording. Choose at resolution without targeting.
    rules ===
      "On Attack: The controller of the defending unit draws a card into their memory. If they do, this attack gets +3POWER." ||
    rules ===
      "On Attack: Choose a defending player. That player draws a card into their memory. If they do, this attack gets +3POWER."
  )
    return {
      ...base,
      kind: "triggered",
      trigger: { kind: "event", event: { name: "attack-declared", subject: source } },
      effect: {
        kind: "choose",
        selection: {
          kind: "choice",
          id: "chosen-defender",
          declared: "resolution",
          chooser: "controller",
          count: { kind: "exactly", amount: 1 },
          candidates: { kind: "player", players: "each-defending-player" },
        },
        effect: {
          kind: "sequence",
          effects: [
            {
              kind: "draw",
              player: { binding: "chosen-defender" },
              amount: 1,
              to: "memory",
              bindResultAs: "drew",
            },
            {
              kind: "conditional",
              condition: { kind: "effect-succeeded", binding: "drew" },
              then: {
                ...bonus({ kind: "current-attack" }, "power", 3, true),
                duration: { kind: "this-attack" },
              },
            },
          ],
        },
      },
    };
  if (
    rules ===
    "Put a buff counter on target non-Human ally. Then you may banish a card with floating memory from your graveyard. If you do, put another buff counter on that ally and draw a card into your memory."
  )
    return {
      ...base,
      kind: "card-resolution",
      targets: [
        {
          ...damageTarget,
          candidates: {
            ...damageTarget.candidates,
            filter: {
              kind: "all",
              filters: [ally, { kind: "not", filter: { kind: "subtype", oneOf: ["HUMAN"] } }],
            },
          },
        },
      ],
      effect: {
        kind: "sequence",
        effects: [
          buff,
          {
            kind: "choose",
            selection: {
              id: "floating",
              kind: "choice",
              declared: "resolution",
              chooser: "controller",
              count: { kind: "up-to", amount: 1 },
              candidates: {
                kind: "card",
                zones: ["graveyard"],
                relationship: "zone-of",
                player: "controller",
                filter: { kind: "has-keyword", keyword: "floating-memory" },
              },
            },
            effect: {
              kind: "sequence",
              effects: [
                {
                  kind: "banish-object",
                  from: "graveyard",
                  subject: { kind: "bound", binding: "floating" },
                  bindResultAs: "banished",
                },
                {
                  kind: "conditional",
                  condition: { kind: "effect-succeeded", binding: "banished" },
                  then: {
                    kind: "sequence",
                    effects: [
                      buff,
                      { kind: "draw", player: "controller", to: "memory", amount: 1 },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    };
  if (
    rules ===
    "On Enter: Depending on the amount of damage counters on your champion—\n• 14 or less— Scavenge 7 for an Aenean Spell card.\n• 15— Empower 7. The next Aenean Spell card you activate this turn costs 2 less to activate.\n• 16 or more— Recover 7."
  ) {
    const spells: GrandArchiveCardFilter = {
      kind: "all",
      filters: [
        { kind: "subtype", oneOf: ["AENEAN"] },
        { kind: "subtype", oneOf: ["SPELL"] },
      ],
    };
    return {
      ...base,
      kind: "triggered",
      trigger: enter,
      effect: {
        kind: "branch-on-value",
        value: { kind: "counter-count", subject: champion, counter: "damage" },
        branches: [
          {
            minimum: 0,
            maximum: 14,
            effect: { kind: "keyword-action", action: "scavenge", amount: 7, filter: spells },
          },
          {
            minimum: 15,
            maximum: 15,
            effect: {
              kind: "sequence",
              effects: [
                { kind: "keyword-action", action: "empower", amount: 7 },
                {
                  kind: "rule-modification",
                  mode: "modify-cost",
                  action: "activate",
                  activationKind: "card",
                  subject: { kind: "player", player: "controller" },
                  filter: spells,
                  costKind: "reserve",
                  costOperation: "subtract",
                  amount: 2,
                  duration: thisTurn,
                  occurrence: { count: 1, window: "this-turn", actorScope: "same-player" },
                },
              ],
            },
          },
          { minimum: 16, effect: { kind: "recover", player: "controller", amount: 7 } },
        ],
      },
    };
  }
  if (rules === "Each other ally you control gets +1POWER until end of turn.") {
    const others: GrandArchiveSubject = {
      kind: "each",
      collection: {
        zones: ["field"],
        player: "controller",
        filter: {
          kind: "all",
          filters: [ally, { kind: "not-subject", subject: { kind: "bound", binding: "target-1" } }],
        },
      },
    };
    return resolution(bonus(others, "power", 1, true));
  }
  if (rules === "For each of up to two Elysian allies you control, draw a card into your memory.") {
    return resolution({
      kind: "choose",
      selection: {
        id: "elysians",
        kind: "choice",
        declared: "resolution",
        chooser: "controller",
        count: { kind: "up-to", amount: 2 },
        unique: true,
        candidates: {
          kind: "object",
          zones: ["field"],
          relationship: "controlled-by",
          player: "controller",
          filter: { kind: "all", filters: [ally, { kind: "subtype", oneOf: ["ELYSIAN"] }] },
        },
      },
      effect: {
        kind: "draw",
        player: "controller",
        to: "memory",
        amount: { kind: "binding-count", binding: "elysians" },
      },
    });
  }
  if (rules === "As long as time is distorted, Ciel's base power and life are each 7.") {
    const set = (property: "power" | "life") =>
      ({
        kind: "continuous",
        subjects: source,
        affectedSet: "dynamic",
        duration: active,
        layer: { layer: "A", modifies: "base-stats" },
        change: { kind: "numeric", property, operation: "set", amount: 7 },
      }) as const;
    return {
      ...passive,
      condition: { kind: "game-state", state: "time-distorted" },
      effects: [set("power"), set("life")],
    };
  }
  if (rules === "REST: Destroy Cocytean Relic.") {
    return {
      ...base,
      kind: "activated",
      activation: "ability",
      cost: { kind: "rest", subject: source },
      effect: { kind: "destroy", subject: source },
    };
  }
  if (
    rules ===
    "On Death: Deal X damage to each ally your opponents control, where X is the amount of arcane element cards in your banishment. X is capped at 4."
  ) {
    return {
      ...base,
      kind: "triggered",
      trigger: { kind: "event", event: { name: "object-died", subject: source } },
      effect: {
        kind: "deal-damage",
        source,
        recipient: {
          kind: "each",
          collection: { zones: ["field"], player: "each-opponent", filter: ally },
        },
        amount: capped(count("banishment", { kind: "element", oneOf: ["ARCANE"] })),
      },
    };
  }
  if (rules === "Diligent Garde gets +1POWER for each omen you have with reserve cost 1 or less.") {
    const omens = count("banishment", {
      kind: "all",
      filters: [
        { kind: "has-counter", counter: "omen" },
        {
          kind: "numeric",
          comparison: {
            left: {
              kind: "property",
              subject: { kind: "candidate" },
              property: "reserve-cost",
              basis: "base",
            },
            operator: "lte",
            right: 1,
          },
        },
      ],
    });
    return { ...passive, effects: [bonus(source, "power", omens)] };
  }
  if (
    rules ===
      "This card costs 1 less to activate for every four damage counters on your champion." ||
    rules === "This card costs 1 less to activate for every two static counters on your champion."
  ) {
    const isDamage = rules.includes("damage");
    return {
      ...passive,
      effects: [
        {
          kind: "rule-modification",
          mode: "modify-cost",
          action: "activate",
          subject: source,
          costKind: "reserve",
          costOperation: "subtract",
          amount: {
            kind: "calculate",
            operator: "divide",
            operands: [
              { kind: "counter-count", subject: champion, counter: isDamage ? "damage" : "static" },
              isDamage ? 4 : 2,
            ],
          },
          duration: active,
        },
      ],
    };
  }
  if (
    rules ===
    "Empower X, where X is the amount of water element cards in your graveyard. X is capped at 4."
  ) {
    return resolution({
      kind: "keyword-action",
      action: "empower",
      amount: capped(count("graveyard", { kind: "element", oneOf: ["WATER"] })),
    });
  }
  if (rules === "Automaton allies get -1POWER.") {
    const subjects: GrandArchiveSubject = {
      kind: "each",
      collection: {
        zones: ["field"],
        filter: { kind: "all", filters: [ally, { kind: "subtype", oneOf: ["AUTOMATON"] }] },
      },
    };
    return {
      ...passive,
      effects: [
        {
          ...bonus(subjects, "power", 1),
          change: { kind: "numeric", property: "power", operation: "subtract", amount: 1 },
        },
      ],
    };
  }
  if (
    rules ===
    "As long as there are four or more boons among all pantheons, Safeguard Templar gets +2POWER."
  ) {
    return {
      ...passive,
      condition: { kind: "compare", comparison: { left: allBoons, operator: "gte", right: 4 } },
      effects: [bonus(source, "power", 2)],
    };
  }
  if (
    rules ===
    "Sacrifice Safeguard Templar: Prevent the next X non-combat damage that would be dealt to target unit this turn, where X is the amount of boons among all pantheons."
  ) {
    return {
      ...base,
      kind: "activated",
      activation: "ability",
      cost: { kind: "sacrifice", subject: source },
      targets: [damageTarget],
      effect: {
        kind: "replacement",
        event: {
          name: "damage-dealt",
          recipient: { kind: "bound-object", binding: damageTarget.id },
          combatDamage: false,
        },
        operation: { kind: "prevent" },
        capacity: { amount: allBoons, scope: "replacement-instance" },
        duration: thisTurn,
      },
    };
  }
  if (rules === "Other allies you control with floating memory get +1POWER and +1LIFE.") {
    const others: GrandArchiveSubject = {
      kind: "each",
      collection: {
        zones: ["field"],
        player: "controller",
        excludingSource: true,
        filter: {
          kind: "all",
          filters: [ally, { kind: "has-keyword", keyword: "floating-memory" }],
        },
      },
    };
    return { ...passive, effects: [bonus(others, "power", 1), bonus(others, "life", 1)] };
  }
  if (rules === "Empower 1. If there are exactly six cards in your memory, empower 4 instead.") {
    const six: GrandArchiveCondition = {
      kind: "compare",
      comparison: { left: count("memory"), operator: "eq", right: 6 },
    };
    return resolution({
      kind: "keyword-action",
      action: "empower",
      amount: { kind: "conditional", condition: six, then: 4, else: 1 },
    });
  }
  if (
    rules ===
    "Put all cards from your graveyard on the bottom of your deck in a random order. Banish In Vitro Nostalgia."
  ) {
    return resolution({
      kind: "sequence",
      effects: [
        {
          kind: "move",
          subject: { kind: "each", collection: { zones: ["graveyard"], player: "controller" } },
          from: "graveyard",
          destination: {
            zone: "main-deck",
            placement: { kind: "bottom", order: { kind: "random" } },
          },
        },
        { kind: "banish-object", subject: source },
      ],
    });
  }
  const ephemeral: GrandArchiveCondition = {
    kind: "object-state",
    subject: source,
    state: "ephemeral",
  };
  if (rules === "As long as Countercurrent Raider is ephemeral, switch its power and life stats.") {
    return {
      ...passive,
      condition: ephemeral,
      effects: [
        {
          kind: "continuous",
          subjects: source,
          affectedSet: "dynamic",
          duration: active,
          layer: { layer: "E", modifies: "stat", sublayer: "swap" },
          change: { kind: "numeric", property: "power", operation: "swap", withProperty: "life" },
        },
      ],
    };
  }
  if (
    rules ===
    "As long as Poitier is ephemeral, it gets +1POWER and +1LIFE for each haunt counter on your Phantasmagoria."
  ) {
    const haunt: GrandArchiveAmount = {
      kind: "counter-count",
      subject: { kind: "mastery", player: "controller", name: "Phantasmagoria" },
      counter: { named: "haunt" },
      missing: "zero",
    };
    return {
      ...passive,
      condition: ephemeral,
      effects: [bonus(source, "power", haunt), bonus(source, "life", haunt)],
    };
  }
  if (
    rules ===
    `Sacrifice Ghastfire Tormentor: Target fire element Spell card with reserve cost 4 or less in a graveyard becomes a Specter card in addition to its other types and gains "Ephemerate — (X)" until end of turn, where X is that card's reserve cost.`
  ) {
    const target = { kind: "bound", binding: "target-spell" } as const;
    const reserve = {
      kind: "property",
      subject: { kind: "candidate" },
      property: "reserve-cost",
      basis: "base",
    } as const;
    const continuous = {
      kind: "continuous",
      subjects: target,
      affectedSet: "locked",
      duration: thisTurn,
    } as const;
    return {
      ...base,
      kind: "activated",
      activation: "ability",
      cost: { kind: "sacrifice", subject: source },
      targets: [
        {
          ...damageTarget,
          id: target.binding,
          candidates: {
            kind: "card",
            zones: ["graveyard"],
            filter: {
              kind: "all",
              filters: [
                { kind: "element", oneOf: ["FIRE"] },
                { kind: "subtype", oneOf: ["SPELL"] },
                { kind: "numeric", comparison: { left: reserve, operator: "lte", right: 4 } },
              ],
            },
          },
        },
      ],
      effect: {
        kind: "sequence",
        effects: [
          {
            ...continuous,
            layer: { layer: "B", modifies: "type" },
            change: {
              kind: "add-characteristic",
              characteristic: { kind: "subtype", value: "SPECTER" },
            },
          },
          {
            ...continuous,
            layer: { layer: "D", modifies: "ability" },
            change: {
              kind: "grant-keyword",
              keyword: { name: "ephemerate", cost: { kind: "pay-reserve", amount: reserve } },
            },
          },
        ],
      },
    };
  }
  return undefined;
}
