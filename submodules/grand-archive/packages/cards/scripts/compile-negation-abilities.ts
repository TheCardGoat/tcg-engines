import type {
  GrandArchiveAbilityDefinition,
  GrandArchiveAbilityRestriction,
  GrandArchiveEffect,
  GrandArchiveTargetDeclaration,
} from "@tcg/grand-archive-types";

const target = "target-stack-item";
const result = "negated-stack-item";
const negate: GrandArchiveEffect = {
  kind: "negate",
  subject: { kind: "bound", binding: target },
  bindResultAs: result,
};
const stackCard = { kind: "stack-source", binding: target } as const;
const x = "arcane-count";
function ifNegated(then: GrandArchiveEffect): GrandArchiveEffect {
  return {
    kind: "conditional",
    condition: {
      kind: "compare",
      comparison: {
        left: { kind: "binding-count", binding: result },
        operator: "gt",
        right: 0,
      },
    },
    then,
  };
}
function targets(
  candidates: Extract<GrandArchiveTargetDeclaration["candidates"], { kind: "stack-item" }>,
): GrandArchiveTargetDeclaration[] {
  return [
    {
      id: target,
      kind: "target",
      declared: "announcement",
      chooser: "controller",
      unique: true,
      count: { kind: "exactly", amount: 1 },
      candidates,
    },
  ];
}
function unlessPaid(amount: number, onNegated?: GrandArchiveEffect): GrandArchiveEffect {
  return {
    kind: "unless-paid",
    player: { controllerOf: target },
    cost: { kind: "pay-reserve", amount },
    otherwise: onNegated ? { kind: "sequence", effects: [negate, ifNegated(onNegated)] } : negate,
  };
}

export function compileNegationAbility(
  id: GrandArchiveAbilityDefinition["id"],
  text: string,
  body: string,
  restrictions: readonly GrandArchiveAbilityRestriction[],
): GrandArchiveAbilityDefinition | undefined {
  const base = {
    id,
    text,
    kind: "card-resolution",
    ...(restrictions.length ? { restrictions } : {}),
  } as const;
  const rules = body.trim().replaceAll("’", "'");
  if (
    rules ===
    "Whenever you activate this card from your hand, copy that activation once for each opponent you have. For each of those copied activations, randomly choose a new target for it."
  )
    return {
      ...base,
      kind: "triggered",
      functionalZones: ["effects-stack"],
      trigger: {
        kind: "event",
        event: {
          name: "card-activated",
          actor: "controller",
          subject: { kind: "source" },
          from: "hand",
          isCopy: false,
        },
      },
      effect: {
        kind: "for-each-player",
        players: "each-opponent",
        bindEachAs: "opponent",
        effect: {
          kind: "copy",
          copy: "card-activation",
          subject: { kind: "event-subject" },
          randomizeTarget: true,
        },
      },
    };
  if (
    rules ===
    "Negate target on enter trigger from a non-champion object unless its controller pays (4)."
  )
    return {
      ...base,
      targets: targets({
        kind: "stack-item",
        itemTypes: ["ability"],
        abilityKinds: ["triggered"],
        triggerName: "on-enter",
        sourceFilter: { kind: "not", filter: { kind: "type", oneOf: ["CHAMPION"] } },
      }),
      effect: unlessPaid(4),
    };
  if (
    rules ===
    "Negate target Spell activation or trigger that targets a unit you control unless its controller pays (3). If an activation or trigger was negated this way, put three buff counters on the rested Sword weapon. (Weapons get +1POWER for each buff counter on them.)"
  )
    return {
      ...base,
      targets: targets({
        kind: "stack-item",
        itemTypes: ["card-activation", "ability"],
        spell: true,
        targeting: { player: "controller", filter: { kind: "type", oneOf: ["ALLY", "CHAMPION"] } },
      }),
      effect: unlessPaid(3, {
        kind: "add-counter",
        counter: "buff",
        subject: { kind: "bound", binding: "rested-sword" },
        amount: 3,
      }),
    };
  if (
    rules ===
    "Negate target card activation if that card's reserve cost is less than or equal to X, where X is the amount of arcane element cards in your banishment."
  )
    return {
      ...base,
      targets: targets({ kind: "stack-item", itemTypes: ["card-activation"] }),
      effect: {
        kind: "bind-value",
        bindAs: x,
        value: {
          kind: "count",
          collection: {
            player: "controller",
            zones: ["banishment"],
            filter: { kind: "element", oneOf: ["ARCANE"] },
          },
        },
        effect: {
          kind: "conditional",
          condition: {
            kind: "compare",
            comparison: {
              left: {
                kind: "property",
                subject: stackCard,
                property: "reserve-cost",
                basis: "current",
              },
              operator: "lte",
              right: { kind: "binding", binding: x },
            },
          },
          then: negate,
        },
      },
    };
  if (
    rules ===
    "If Electrostatic Discharge was empowered, deal X damage to each champion you don't control."
  )
    return {
      ...base,
      effect: {
        kind: "conditional",
        condition: { kind: "activation-state", state: "empowered" },
        then: {
          kind: "deal-damage",
          source: { kind: "source" },
          recipient: {
            kind: "each",
            collection: {
              zones: ["field"],
              player: "each-opponent",
              filter: { kind: "type", oneOf: ["CHAMPION"] },
            },
          },
          amount: { kind: "binding", binding: x },
        },
      },
    };
  if (
    rules ===
    "Banish the card that had its activation negated this way. As long as that card remains banished, cards its owner activates with the same name as the banished card cost (4) more to activate."
  ) {
    const binding = "banished-card";
    return {
      ...base,
      effect: ifNegated({
        kind: "sequence",
        effects: [
          {
            kind: "banish-object",
            subject: { kind: "stack-source", binding: result },
            bindResultAs: binding,
          },
          {
            kind: "rule-modification",
            mode: "modify-cost",
            action: "activate",
            activationKind: "card",
            costKind: "reserve",
            costOperation: "add",
            amount: 4,
            subject: { kind: "player", player: { ownerOf: binding } },
            filter: { kind: "same-characteristic", binding, characteristic: "name" },
            duration: {
              kind: "while-subjects-in-zone",
              scope: "all",
              subjects: { kind: "bound", binding },
              zone: "banishment",
            },
          },
        ],
      }),
    };
  }
}
