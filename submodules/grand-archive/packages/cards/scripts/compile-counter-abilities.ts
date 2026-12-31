import type {
  GrandArchiveAbilityDefinition,
  GrandArchiveAbilityRestriction,
  GrandArchiveAmount,
  GrandArchiveEffect,
  GrandArchiveTargetDeclaration,
} from "@tcg/grand-archive-types";

const source = { kind: "source" } as const;
const hit = { kind: "event", event: { name: "attack-hit", subject: source } } as const;
const turn = { kind: "this-turn" } as const;
const opponent = { binding: "target-opponent" } as const;
const targetOpponent: GrandArchiveTargetDeclaration = {
  kind: "target",
  id: opponent.binding,
  declared: "announcement",
  chooser: "controller",
  unique: true,
  count: { kind: "exactly", amount: 1 },
  candidates: { kind: "player", players: "each-opponent" },
};
const fire = { kind: "element", oneOf: ["FIRE"] } as const;

export function compileCounterAbility(
  id: GrandArchiveAbilityDefinition["id"],
  text: string,
  body: string,
  restrictions: readonly GrandArchiveAbilityRestriction[],
): GrandArchiveAbilityDefinition | undefined {
  const base = { id, text, ...(restrictions.length ? { restrictions } : {}) };
  const rules = body.trim().replaceAll("’", "'");
  if (
    rules ===
    "REST, Discard a Trial card: Put a training counter on a phantasia you control with the same name as the discarded card. If you do, draw a card."
  ) {
    const discarded = "discarded-trial",
      chosen = "same-name-phantasia";
    return {
      ...base,
      kind: "activated",
      activation: "ability",
      cost: {
        kind: "all",
        costs: [
          { kind: "rest", subject: source },
          {
            kind: "select-and-move",
            player: "controller",
            from: "hand",
            to: "graveyard",
            count: { kind: "exactly", amount: 1 },
            filter: { kind: "subtype", oneOf: ["TRIAL"] },
            bindResultAs: discarded,
          },
        ],
      },
      effect: {
        kind: "choose",
        selection: {
          kind: "choice",
          id: chosen,
          declared: "resolution",
          chooser: "controller",
          count: { kind: "exactly", amount: 1 },
          candidates: {
            kind: "object",
            zones: ["field"],
            relationship: "controlled-by",
            player: "controller",
            filter: {
              kind: "all",
              filters: [
                { kind: "type", oneOf: ["PHANTASIA"] },
                { kind: "same-characteristic", binding: discarded, characteristic: "name" },
              ],
            },
          },
        },
        effect: {
          kind: "sequence",
          effects: [
            {
              kind: "attempt",
              bindSucceededAs: "trained",
              effect: {
                kind: "add-counter",
                subject: { kind: "bound", binding: chosen },
                counter: { named: "training" },
                amount: 1,
              },
            },
            {
              kind: "conditional",
              condition: { kind: "effect-succeeded", binding: "trained" },
              then: { kind: "draw", player: "controller", amount: 1 },
            },
          ],
        },
      },
    };
  }
  const resolution = { ...base, kind: "card-resolution" } as const;
  if (
    rules ===
    "Choose a non-damage counter on target champion you don't control. Remove X of those counters from that champion, where X is half the amount of those counters on that champion, rounded up. X is capped at 4."
  )
    return {
      ...resolution,
      targets: [
        {
          ...targetOpponent,
          id: "champion",
          candidates: {
            kind: "object",
            zones: ["field"],
            relationship: "controlled-by",
            player: "each-opponent",
            filter: { kind: "type", oneOf: ["CHAMPION"] },
          },
        },
      ],
      effect: {
        kind: "remove-chosen-counters",
        subject: { kind: "bound", binding: "champion" },
        exclude: ["damage"],
        countAs: "available",
        amount: {
          kind: "calculate",
          operator: "minimum",
          operands: [
            4,
            {
              kind: "calculate",
              operator: "divide",
              rounding: "up",
              operands: [{ kind: "binding", binding: "available" }, 2],
            },
          ],
        },
      },
    };
  if (
    rules ===
    "While paying for a reserve cost of an arcane element card, you may remove a static counter from an object you control to pay for 1 of that cost."
  )
    return {
      ...base,
      kind: "static",
      staticKind: "effects",
      effects: [
        {
          kind: "rule-modification",
          mode: "payment-contribution",
          action: "pay-cost",
          costKind: "reserve",
          subject: { kind: "player", player: "controller" },
          activationKind: "card",
          filter: { kind: "element", oneOf: ["ARCANE"] },
          cost: {
            kind: "select-and-remove-counters",
            counter: "static",
            count: { kind: "exactly", amount: 1 },
            player: "controller",
            objectFilter: { kind: "zone", oneOf: ["field"] },
          },
          amount: 1,
          contributionBasis: "total",
          duration: { kind: "while-source-in-functional-zone" },
        },
      ],
    };
  if (
    rules ===
    "On Hit: Whenever you remove a static counter from an object you control for the next four times this turn, you may return a card from your memory to your hand."
  )
    return {
      ...base,
      kind: "triggered",
      trigger: hit,
      effect: {
        kind: "create-delayed-trigger",
        trigger: {
          kind: "event",
          event: {
            name: "counter-removed",
            counter: "static",
            actor: "controller",
            subject: { kind: "event-object", controller: "controller" },
          },
        },
        limit: 4,
        expires: turn,
        effect: {
          kind: "choose",
          selection: {
            id: "return-card",
            kind: "choice",
            chooser: "controller",
            declared: "resolution",
            count: { kind: "up-to", amount: 1 },
            candidates: {
              kind: "card",
              zones: ["memory"],
              relationship: "zone-of",
              player: "controller",
            },
          },
          effect: {
            kind: "move",
            subject: { kind: "bound", binding: "return-card" },
            from: "memory",
            destination: { zone: "hand" },
          },
        },
      },
    };
  if (
    rules ===
    "At the beginning of your recollection phase, if there are nine or more durability counters on Stratum, draw a card into your memory."
  )
    return {
      ...base,
      kind: "triggered",
      trigger: {
        kind: "event",
        event: { name: "phase-begins", phase: "recollection", actor: "controller" },
      },
      interveningCondition: {
        kind: "compare",
        comparison: {
          left: { kind: "counter-count", subject: source, counter: "durability" },
          operator: "gte",
          right: 9,
        },
      },
      effect: { kind: "draw", player: "controller", to: "memory", amount: 1 },
    };
  if (
    rules ===
    "Choose a card in a banishment and remove all omen counters from it. Until end of turn, omen counters can't be put onto cards in banishments."
  ) {
    const selected = { kind: "bound", binding: "chosen" } as const;
    return {
      ...resolution,
      effect: {
        kind: "sequence",
        effects: [
          {
            kind: "choose",
            selection: {
              id: selected.binding,
              kind: "choice",
              chooser: "controller",
              declared: "resolution",
              count: { kind: "exactly", amount: 1 },
              candidates: {
                kind: "card",
                zones: ["banishment"],
                relationship: "zone-of",
                player: "each-player",
              },
            },
            effect: {
              kind: "remove-counter",
              subject: selected,
              counter: "omen",
              amount: { kind: "counter-count", subject: selected, counter: "omen" },
            },
          },
          {
            kind: "rule-modification",
            mode: "forbid",
            action: "add-counter",
            counter: "omen",
            subject: { kind: "each", collection: { zones: ["banishment"] } },
            duration: turn,
          },
        ],
      },
    };
  }
  if (
    rules ===
      "Target opponent banishes a card from their memory. Then you put X sheen counters on your Fractured Memories, where X is the reserve cost of the banished card. X is capped at 3." ||
    rules ===
      "(3), Banish Sonic Boom: Target opponent banishes a card at random from their memory. Empower X, where X is the reserve cost of the card banished this way. X is capped at 4."
  ) {
    const random = rules.startsWith("(3)");
    const amount: GrandArchiveAmount = {
      kind: "calculate",
      operator: "minimum",
      operands: [
        random ? 4 : 3,
        {
          kind: "property",
          subject: { kind: "bound", binding: "banished" },
          property: "reserve-cost",
          basis: "base",
          missing: "zero",
        },
      ],
    };
    const effect: GrandArchiveEffect = {
      kind: "sequence",
      effects: [
        {
          kind: "banish",
          player: opponent,
          selection: {
            id: "banished",
            kind: "choice",
            declared: "resolution",
            chooser: opponent,
            ...(random ? { method: "random" } : {}),
            count: { kind: "exactly", amount: 1 },
            candidates: {
              kind: "card",
              zones: ["memory"],
              relationship: "zone-of",
              player: opponent,
            },
          },
        },
        {
          kind: "conditional",
          condition: { kind: "effect-succeeded", binding: "banished" },
          then: random
            ? {
                kind: "keyword-action",
                action: "empower",
                amount,
              }
            : {
                kind: "add-counter",
                subject: { kind: "mastery", player: "controller", name: "Fractured Memories" },
                counter: { named: "sheen" },
                amount,
              },
        },
      ],
    };
    return random
      ? {
          ...base,
          kind: "activated",
          activation: "ability",
          cost: {
            kind: "all",
            costs: [{ kind: "pay-reserve", amount: 3 }, { kind: "banish-self" }],
          },
          targets: [targetOpponent],
          effect,
        }
      : { ...resolution, targets: [targetOpponent], effect };
  }
  if (
    rules ===
    "Discard any amount of fire element cards from your hand and/or memory. Draw a card into your memory for each card discarded from your memory this way. Then draw a card into your hand for each card discarded from your hand this way."
  ) {
    const draw = (zone: "hand" | "memory"): GrandArchiveEffect => ({
      kind: "draw",
      player: "controller",
      to: zone,
      amount: {
        kind: "event-total",
        event: { name: "card-discarded", from: zone },
        metric: "event-count",
        window: "this-resolution",
      },
    });
    return {
      ...resolution,
      effect: {
        kind: "sequence",
        effects: [
          {
            kind: "discard",
            player: "controller",
            selection: {
              id: "fire-cards",
              kind: "choice",
              declared: "resolution",
              chooser: "controller",
              count: { kind: "any-number" },
              candidates: {
                kind: "card",
                zones: ["hand", "memory"],
                relationship: "zone-of",
                player: "controller",
                filter: fire,
              },
            },
          },
          draw("memory"),
          draw("hand"),
        ],
      },
    };
  }
  if (
    rules ===
    "At the beginning of your next end phase, banish all fire element cards from your graveyard."
  )
    return {
      ...resolution,
      effect: {
        kind: "create-delayed-trigger",
        trigger: {
          kind: "event",
          event: { name: "phase-begins", phase: "end", actor: "controller" },
        },
        effect: {
          kind: "banish-object",
          from: "graveyard",
          subject: {
            kind: "each",
            collection: { zones: ["graveyard"], player: "controller", filter: fire },
          },
        },
        limit: 1,
        expires: { kind: "until-end-of-next-phase", phase: "end", whose: "controller" },
      },
    };
  if (
    rules ===
    "On Hit: Banish up to three cards with floating memory from your graveyard. Depending on the amount of cards banished this way—\n• 1 or more— Wake up the attacker.\n• 2 or more— Draw two cards.\n• 3— The attacker's next attack this turn gets +6POWER."
  ) {
    const attacker = { kind: "event-attacker" } as const;
    const threshold = (minimum: number, then: GrandArchiveEffect): GrandArchiveEffect => ({
      kind: "conditional",
      condition: {
        kind: "compare",
        comparison: {
          left: { kind: "binding-count", binding: "floated" },
          operator: "gte",
          right: minimum,
        },
      },
      then,
    });
    return {
      ...base,
      kind: "triggered",
      trigger: hit,
      effect: {
        kind: "sequence",
        effects: [
          {
            kind: "banish",
            player: "controller",
            selection: {
              id: "floated",
              kind: "choice",
              chooser: "controller",
              declared: "resolution",
              count: { kind: "up-to", amount: 3 },
              candidates: {
                kind: "card",
                zones: ["graveyard"],
                relationship: "zone-of",
                player: "controller",
                filter: { kind: "has-keyword", keyword: "floating-memory" },
              },
            },
          },
          threshold(1, { kind: "wake", subject: attacker }),
          threshold(2, { kind: "draw", player: "controller", amount: 2 }),
          threshold(3, {
            kind: "continuous",
            subjects: { kind: "attacks-by", attacker },
            affectedSet: "dynamic",
            duration: { kind: "next-attack-this-turn", attacker },
            layer: { layer: "E", modifies: "stat", sublayer: "modifier" },
            change: { kind: "numeric", property: "power", operation: "add", amount: 6 },
          }),
        ],
      },
    };
  }
  return undefined;
}
