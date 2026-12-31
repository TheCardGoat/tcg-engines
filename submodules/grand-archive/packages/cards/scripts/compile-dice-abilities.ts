import type {
  GrandArchiveAbilityDefinition,
  GrandArchiveAbilityRestriction,
  GrandArchiveEffect,
  GrandArchiveAmount,
} from "@tcg/grand-archive-types";

const source = { kind: "source" } as const;
const whileActive = { kind: "while-source-in-functional-zone" } as const;
const enters = { kind: "event", event: { name: "object-entered-field", subject: source } } as const;
const die = { kind: "die", sides: 6 } as const;
const pair = { ...die, count: 2 };
const buff = (amount: number): GrandArchiveEffect => ({
  kind: "add-counter",
  counter: "buff",
  subject: source,
  amount,
});

export function compileDiceAbility(
  id: GrandArchiveAbilityDefinition["id"],
  text: string,
  body: string,
  restrictions: readonly GrandArchiveAbilityRestriction[],
): GrandArchiveAbilityDefinition | undefined {
  if (!body.includes("D6") && !body.includes("dice roll")) return;
  const base = { id, text, ...(restrictions.length ? { restrictions } : {}) };
  const rules = body.replace(
    /\s*\(Roll a six-sided die to determine each instance of D6 as this effect resolves\.\)$/u,
    "",
  );
  if (
    rules ===
    "If a player would determine a value with a result of a dice roll, you may increase or decrease that value by 1."
  )
    return {
      ...base,
      kind: "static",
      staticKind: "effects",
      effects: [
        {
          kind: "rule-modification",
          mode: "allow",
          action: "adjust-die-result",
          subject: { kind: "player", player: "each-player" },
          duration: whileActive,
        },
      ],
    };
  if (
    rules ===
    "(X): Activate this ability only once per turn and only at slow speed. Depending on X+D6+D6+D6—\n• 20 or less— Nothing happens.\n• 21 or more— Draw three cards. Then Greater Boon of Rakko loses all activated abilities."
  ) {
    const x = { kind: "variable", symbol: "X" } as const;
    return {
      ...base,
      kind: "activated",
      activation: "ability",
      cost: { kind: "pay-reserve", amount: x },
      limit: { count: 1, per: "turn" },
      speed: "slow",
      variables: [{ kind: "chosen", symbol: "X", minimum: 0 }],
      effect: {
        kind: "branch-on-value",
        value: {
          kind: "calculate",
          operator: "add",
          operands: [x, { kind: "die", sides: 6, count: 3 }],
        },
        branches: [
          {
            minimum: 21,
            effect: {
              kind: "sequence",
              effects: [
                { kind: "draw", player: "controller", amount: 3 },
                {
                  kind: "continuous",
                  subjects: source,
                  affectedSet: "locked",
                  duration: whileActive,
                  layer: { layer: "D", modifies: "ability" },
                  change: { kind: "remove-abilities", filter: { abilityKinds: ["activated"] } },
                },
              ],
            },
          },
        ],
      },
    };
  }
  if (rules === "On Enter: Put D6 static counters on Transient Surgeblade.")
    return {
      ...base,
      kind: "triggered",
      trigger: enters,
      effect: { kind: "add-counter", subject: source, counter: "static", amount: die },
    };
  if (
    rules ===
    "On Enter: Depending on D6+D6—\n• 2 to 5— Nothing happens.\n• 6 to 8— Put a buff counter on Unstable Bot.\n• 9 to 11— Put two buff counters on Unstable Bot.\n• 12 or more— Put two buff counters on Unstable Bot. Then Unstable Bot's next attack this turn gets +2POWER."
  )
    return {
      ...base,
      kind: "triggered",
      trigger: enters,
      effect: {
        kind: "branch-on-value",
        value: pair,
        branches: [
          { minimum: 6, maximum: 8, effect: buff(1) },
          { minimum: 9, maximum: 11, effect: buff(2) },
          {
            minimum: 12,
            effect: {
              kind: "sequence",
              effects: [
                buff(2),
                {
                  kind: "create-delayed-trigger",
                  limit: 1,
                  expires: { kind: "this-turn" },
                  trigger: { kind: "event", event: { name: "attack-declared", subject: source } },
                  effect: {
                    kind: "continuous",
                    subjects: { kind: "current-attack" },
                    affectedSet: "locked",
                    duration: { kind: "this-attack" },
                    layer: { layer: "E", modifies: "stat", sublayer: "modifier" },
                    change: { kind: "numeric", property: "power", operation: "add", amount: 2 },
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
    "On Enter: Summon a Delicious Pastry token. Then if D6 is even, rest Klutzy Waiter and sacrifice a Food item. When you do, deal 4 damage to target unit."
  ) {
    // Bind once: checking evenness must not roll the die twice.
    const roll: GrandArchiveAmount = { kind: "binding", binding: "waiter-die" };
    return {
      ...base,
      kind: "triggered",
      trigger: enters,
      effect: {
        kind: "sequence",
        effects: [
          { kind: "summon", object: "Delicious Pastry", controller: "controller" },
          {
            kind: "bind-value",
            bindAs: roll.binding,
            value: die,
            effect: {
              kind: "conditional",
              condition: {
                kind: "compare",
                comparison: {
                  left: roll,
                  operator: "eq",
                  right: {
                    kind: "calculate",
                    operator: "multiply",
                    operands: [2, { kind: "calculate", operator: "divide", operands: [roll, 2] }],
                  },
                },
              },
              then: {
                kind: "sequence",
                effects: [
                  { kind: "rest", subject: source },
                  {
                    kind: "choose",
                    selection: {
                      id: "food",
                      kind: "choice",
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
                            { kind: "type", oneOf: ["ITEM"] },
                            { kind: "subtype", oneOf: ["FOOD"] },
                          ],
                        },
                      },
                    },
                    effect: {
                      kind: "reflexive",
                      action: { kind: "sacrifice", subject: { kind: "bound", binding: "food" } },
                      targets: [
                        {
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
                        },
                      ],
                      consequence: {
                        kind: "deal-damage",
                        source,
                        recipient: { kind: "bound", binding: "target-1" },
                        amount: 4,
                      },
                    },
                  },
                ],
              },
            },
          },
        ],
      },
    };
  }
  if (
    rules ===
    "At the beginning of each player's end phase, that player may pay (1). When they do, depending on D6+D6—\n• 2 to 5— Avarita’s Mire's controller draws a card.\n• 6 to 8— Nothing happens.\n• 9 to 11— That player draws a card.\n• 12— That player draws two cards."
  )
    return {
      ...base,
      kind: "triggered",
      trigger: { kind: "event", event: { name: "phase-begins", phase: "end" } },
      effect: {
        kind: "optional",
        player: "turn-player",
        allOrNothing: true,
        effect: {
          kind: "pay",
          player: "turn-player",
          cost: { kind: "pay-reserve", amount: 1 },
          then: {
            kind: "create-reflexive-trigger",
            effect: {
              kind: "branch-on-value",
              value: pair,
              branches: [
                {
                  minimum: 2,
                  maximum: 5,
                  effect: { kind: "draw", player: "controller", amount: 1 },
                },
                {
                  minimum: 9,
                  maximum: 11,
                  effect: { kind: "draw", player: "turn-player", amount: 1 },
                },
                {
                  minimum: 12,
                  maximum: 12,
                  effect: { kind: "draw", player: "turn-player", amount: 2 },
                },
              ],
            },
          },
        },
      },
    };
}
