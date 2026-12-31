import type {
  GrandArchiveAbilityDefinition,
  GrandArchiveAbilityRestriction,
  GrandArchiveAmount,
  GrandArchiveCardFilter,
  GrandArchiveEffect,
  GrandArchiveTargetDeclaration,
  GrandArchiveReplacementEffect,
} from "@tcg/grand-archive-types";

const source = { kind: "source" } as const;
const target = { kind: "bound", binding: "target-1" } as const;
const recipient = { kind: "bound-object", binding: target.binding } as const;
const unit = { kind: "type", oneOf: ["ALLY", "CHAMPION"] } as const;
const champion = { kind: "type", oneOf: ["CHAMPION"] } as const;
const ownChampion = { kind: "event-object", controller: "controller", filter: champion } as const;
const spell = { kind: "event-object", filter: { kind: "subtype", oneOf: ["SPELL"] } } as const;
const distant = { kind: "object-state", state: "distant" } as const;
const turn = { kind: "this-turn" } as const;
const active = { kind: "while-source-in-functional-zone" } as const;
const prevent = { kind: "prevent" } as const;
const unitDamage = { name: "damage-dealt", recipient } as const;
const gainFavor = {
  kind: "set-player-state",
  player: "controller",
  state: { named: "crowds-favor" },
  value: true,
} as const;
const drawn = { kind: "draw", amount: 1, player: "controller", to: "memory" } as const;

export function compileDamageAbility(
  id: GrandArchiveAbilityDefinition["id"],
  text: string,
  body: string,
  restrictions: readonly GrandArchiveAbilityRestriction[],
): GrandArchiveAbilityDefinition | undefined {
  const base = { id, text, ...(restrictions.length ? { restrictions } : {}) };
  const activated = { ...base, kind: "activated", activation: "ability" } as const;
  const resolution = { ...base, kind: "card-resolution" } as const;
  const rules = body.trim().replaceAll("’", "'");
  const choose = (filter: GrandArchiveCardFilter): GrandArchiveTargetDeclaration => ({
    id: target.binding,
    kind: "target",
    declared: "announcement",
    chooser: "controller",
    unique: true,
    count: { kind: "exactly", amount: 1 },
    candidates: { kind: "object", zones: ["field"], filter },
  });
  const sequence = (
    ...effects: [GrandArchiveEffect, ...GrandArchiveEffect[]]
  ): GrandArchiveEffect => ({ kind: "sequence", effects });
  const prismatic =
    /^Deal (\d+) damage to target unit\. If you have all basic elements enabled, deal (\d+) damage to that unit instead\. (?:\(Fire, water, and wind are basic elements\.\))$/u.exec(
      rules,
    );
  if (prismatic) {
    const deal = (amount: number): GrandArchiveEffect => ({
      kind: "deal-damage",
      source,
      recipient: target,
      amount,
    });
    return {
      ...resolution,
      targets: [choose(unit)],
      effect: {
        kind: "conditional",
        condition: {
          kind: "elements-enabled",
          player: "controller",
          elements: ["FIRE", "WATER", "WIND"],
        },
        then: deal(Number(prismatic[2])),
        else: deal(Number(prismatic[1])),
      },
    };
  }
  if (
    rules ===
    "The next time that unit would take damage from a Spell source this turn, it takes that much damage plus 3 instead."
  ) {
    return {
      ...resolution,
      effect: {
        kind: "replacement",
        event: { ...unitDamage, subject: spell },
        operation: { kind: "modify-amount", operation: "add", amount: 3 },
        limit: { count: 1, per: "turn" },
        duration: turn,
      },
    };
  }
  if (
    rules ===
    "Destroy any amount of target rested non-champion objects. Then rest all objects you don't control."
  ) {
    return {
      ...resolution,
      targets: [
        {
          ...choose({
            kind: "all",
            filters: [
              { kind: "object-state", state: "rested" },
              { kind: "not", filter: champion },
            ],
          }),
          count: { kind: "any-number" },
        },
      ],
      effect: sequence(
        { kind: "destroy", subject: target },
        {
          kind: "rest",
          subject: { kind: "each", collection: { zones: ["field"], player: "each-opponent" } },
        },
      ),
    };
  }
  if (
    rules ===
    "If another object you control would be dealt damage from a Spell source, prevent half of that damage, rounded up."
  ) {
    return {
      ...base,
      kind: "static",
      staticKind: "effects",
      effects: [
        {
          kind: "replacement",
          event: {
            name: "damage-dealt",
            subject: spell,
            recipient: {
              kind: "event-object",
              controller: "controller",
              filter: { kind: "not-source" },
            },
          },
          operation: {
            kind: "prevent",
            amount: {
              kind: "calculate",
              operator: "divide",
              operands: [{ kind: "event-amount" }, 2],
              rounding: "up",
            },
          },
          duration: active,
        },
      ],
    };
  }
  if (
    rules ===
    "Whenever your champion takes an amount of damage, deal X unpreventable damage to linked champion, where X is that amount. X is capped at 4."
  ) {
    return {
      ...base,
      kind: "triggered",
      trigger: { kind: "event", event: { name: "damage-dealt", recipient: ownChampion } },
      effect: {
        kind: "deal-damage",
        source,
        recipient: { kind: "linked-object" },
        preventable: false,
        amount: { kind: "calculate", operator: "minimum", operands: [{ kind: "event-amount" }, 4] },
      },
    };
  }
  if (
    rules ===
    "Prevent the next 4 damage that would be dealt to target unit this turn from distant sources. If an opponent controls one or more distant units, you draw a card into your memory."
  ) {
    return {
      ...resolution,
      targets: [choose(unit)],
      effect: sequence(
        {
          kind: "replacement",
          event: { ...unitDamage, subject: { kind: "event-object", filter: distant } },
          operation: prevent,
          capacity: { amount: 4, scope: "replacement-instance" },
          duration: turn,
        },
        {
          kind: "conditional",
          condition: {
            kind: "controls",
            player: "each-opponent",
            filter: { kind: "all", filters: [unit, distant] },
          },
          then: drawn,
        },
      ),
    };
  }
  if (
    rules === "REST: Target unit loses stealth until end of turn. It can't gain stealth this turn."
  ) {
    return {
      ...activated,
      cost: { kind: "rest", subject: source },
      targets: [choose(unit)],
      effect: sequence(
        {
          kind: "continuous",
          subjects: target,
          affectedSet: "locked",
          duration: turn,
          layer: { layer: "D", modifies: "ability" },
          change: { kind: "remove-keyword", keyword: { name: "stealth" } },
        },
        {
          kind: "rule-modification",
          action: "grant-keyword",
          mode: "forbid",
          subject: target,
          grantedKeyword: { name: "stealth" },
          duration: turn,
        },
      ),
    };
  }
  if (
    rules === "Wake up target non-Human ally. Until end of turn, that ally can't attack champions."
  ) {
    return {
      ...resolution,
      targets: [
        choose({
          kind: "all",
          filters: [
            { kind: "type", oneOf: ["ALLY"] },
            { kind: "not", filter: { kind: "subtype", oneOf: ["HUMAN"] } },
          ],
        }),
      ],
      effect: sequence(
        { kind: "wake", subject: target },
        {
          kind: "rule-modification",
          action: "attack",
          mode: "forbid",
          subject: target,
          against: { kind: "each", collection: { zones: ["field"], filter: champion } },
          duration: turn,
        },
      ),
    };
  }
  if (
    rules ===
    "Deal 2 damage to target champion. If Radiating Assault was prepared, deal 3+X damage to that champion instead, where X is twice that champion's base level."
  ) {
    const level: GrandArchiveAmount = {
      kind: "property",
      subject: target,
      property: "level",
      basis: "base",
    };
    return {
      ...resolution,
      targets: [choose(champion)],
      effect: {
        kind: "deal-damage",
        source,
        recipient: target,
        amount: {
          kind: "conditional",
          condition: { kind: "activation-state", state: "prepared" },
          then: {
            kind: "calculate",
            operator: "add",
            operands: [3, { kind: "calculate", operator: "multiply", operands: [2, level] }],
          },
          else: 2,
        },
      },
    };
  }
  if (
    rules ===
    "Prevent all damage that would be dealt to target champion this turn. If you don't control that champion, you gain the Crowd's Favor status."
  ) {
    return {
      ...resolution,
      targets: [choose(champion)],
      effect: sequence(
        { kind: "replacement", event: unitDamage, operation: prevent, duration: turn },
        {
          kind: "conditional",
          condition: {
            kind: "not",
            condition: { kind: "controls-subject", player: "controller", subject: target },
          },
          then: gainFavor,
        },
      ),
    };
  }
  if (
    rules ===
    "The next two times your champion would be dealt damage this turn, prevent that damage."
  ) {
    return {
      ...resolution,
      effect: {
        kind: "replacement",
        event: { name: "damage-dealt", recipient: ownChampion },
        operation: prevent,
        limit: { count: 2, per: "turn" },
        duration: turn,
      },
    };
  }
  if (
    rules ===
    "Banish Stratus Deflector: Until end of turn, if damage would be dealt to target unit, prevent 1 of that damage."
  ) {
    return {
      ...activated,
      cost: { kind: "banish-self" },
      targets: [choose(unit)],
      effect: {
        kind: "replacement",
        event: unitDamage,
        operation: { kind: "prevent", amount: 1 },
        duration: turn,
      },
    };
  }
  if (
    rules ===
    "Return up to one target ally you control to its owner's memory. If your champion is rested, prevent the next 2 damage that would be dealt to them this turn."
  ) {
    const shield: GrandArchiveReplacementEffect = {
      kind: "replacement",
      event: { name: "damage-dealt", recipient: ownChampion },
      duration: turn,
      operation: prevent,
      capacity: { amount: 2, scope: "replacement-instance" },
    };
    return {
      ...resolution,
      targets: [
        {
          ...choose(unit),
          count: { kind: "up-to", amount: 1 },
          candidates: {
            kind: "object",
            zones: ["field"],
            relationship: "controlled-by",
            player: "controller",
            filter: { kind: "type", oneOf: ["ALLY"] },
          },
        },
      ],
      effect: sequence(
        { kind: "move", subject: target, from: "field", destination: { zone: "memory" } },
        {
          kind: "conditional",
          condition: {
            kind: "object-state",
            subject: { kind: "champion", player: "controller" },
            state: "rested",
          },
          then: shield,
        },
      ),
    };
  }
  if (
    rules ===
    "Whenever you recover an amount for the next time this turn, deal X damage to target unit, where X is that amount. X is capped at 8."
  ) {
    return {
      ...resolution,
      effect: {
        kind: "create-delayed-trigger",
        limit: 1,
        expires: turn,
        trigger: { kind: "event", event: { name: "player-recovered", actor: "controller" } },
        targets: [choose(unit)],
        effect: {
          kind: "deal-damage",
          source,
          recipient: target,
          amount: {
            kind: "calculate",
            operator: "minimum",
            operands: [{ kind: "event-amount" }, 8],
          },
        },
      },
    };
  }
  if (
    rules ===
    "Deal 2 damage to target champion once, then an additional time for each time that champion has leveled up this turn."
  ) {
    const times: GrandArchiveAmount = {
      kind: "event-total",
      event: { name: "champion-leveled-up", previousObject: recipient },
      window: "this-turn",
      metric: "event-count",
    };
    return {
      ...resolution,
      targets: [choose(champion)],
      effect: {
        kind: "repeat",
        count: { kind: "calculate", operator: "add", operands: [1, times] },
        effect: { kind: "deal-damage", source, recipient: target, amount: 2 },
      },
    };
  }
  if (
    rules.replace(/\s+/gu, " ") ===
    "Put three preparation counters on your champion. At the beginning of the next end phase, remove three preparation counters from your champion. For each counter removed this way, deal 2 damage to your champion."
  ) {
    const hero = { kind: "champion", player: "controller" } as const;
    return {
      ...resolution,
      effect: sequence(
        { kind: "add-counter", subject: hero, counter: "preparation", amount: 3 },
        {
          kind: "create-delayed-trigger",
          limit: 1,
          trigger: { kind: "event", event: { name: "phase-begins", phase: "end" } },
          effect: sequence(
            {
              kind: "remove-counter",
              subject: hero,
              counter: "preparation",
              amount: {
                kind: "calculate",
                operator: "minimum",
                operands: [3, { kind: "counter-count", subject: hero, counter: "preparation" }],
              },
              bindResultAs: "removed-preparation",
            },
            {
              kind: "repeat",
              count: { kind: "binding", binding: "removed-preparation" },
              effect: { kind: "deal-damage", source, recipient: hero, amount: 2 },
            },
          ),
        },
      ),
    };
  }
  if (
    rules === "Whenever your champion levels up the next time this turn, wake up your champion."
  ) {
    return {
      ...resolution,
      effect: {
        kind: "create-delayed-trigger",
        limit: 1,
        expires: turn,
        trigger: { kind: "event", event: { name: "champion-leveled-up", actor: "controller" } },
        effect: { kind: "wake", subject: { kind: "champion", player: "controller" } },
      },
    };
  }
  if (
    rules ===
    "On Sacrifice: Automaton allies that enter the field under your control the next time this turn each enter with an additional buff counter on them."
  ) {
    const automaton = {
      kind: "all",
      filters: [
        { kind: "type", oneOf: ["ALLY"] },
        { kind: "subtype", oneOf: ["AUTOMATON"] },
      ],
    } as const;
    return {
      ...base,
      kind: "triggered",
      trigger: { kind: "event", event: { name: "object-sacrificed", subject: source } },
      effect: {
        kind: "replacement",
        event: {
          name: "object-entered-field",
          subject: { kind: "event-object", controller: "controller", filter: automaton },
        },
        operation: { kind: "add-object-counters", counters: [{ counter: "buff", amount: 1 }] },
        consumptionScope: "source-game-event",
        limit: { count: 1, per: "turn" },
        duration: turn,
      },
    };
  }
  if (
    rules.replace(/\s+/gu, " ") ===
    "Materialize a champion card from your material deck. Pay only using floating memory for that card's memory cost."
  ) {
    // Limit payment before screening the private search. The source leaves
    // the stack when this instruction finishes, before later materializations.
    return {
      ...resolution,
      effect: sequence(
        {
          kind: "rule-modification",
          action: "pay-cost",
          mode: "require",
          costKind: "memory",
          subject: { kind: "player", player: "controller" },
          filter: champion,
          paymentSourceFilter: { kind: "has-keyword", keyword: "floating-memory" },
          duration: {
            kind: "while-subjects-in-zone",
            subjects: source,
            zone: "effects-stack",
            scope: "all",
          },
        },
        {
          kind: "choose",
          selection: {
            id: "materialized-card",
            kind: "choice",
            declared: "resolution",
            chooser: "controller",
            count: { kind: "exactly", amount: 1 },
            candidates: {
              kind: "card",
              zones: ["material-deck"],
              player: "controller",
              relationship: "zone-of",
              filter: champion,
            },
          },
          effect: {
            kind: "materialize-card",
            subject: { kind: "bound", binding: "materialized-card" },
          },
        },
      ),
    };
  }
  return undefined;
}
