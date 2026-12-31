import type {
  GrandArchiveAbilityDefinition,
  GrandArchiveAbilityRestriction,
  GrandArchiveAmount,
  GrandArchiveEffect,
  GrandArchivePlayerSet,
  GrandArchiveTargetDeclaration,
  GrandArchiveCardFilter,
} from "@tcg/grand-archive-types";

const source = { kind: "source" } as const;
const enter = { kind: "event", event: { name: "object-entered-field", subject: source } } as const;
const other = { binding: "target-player" } as const;
const otherPlayer: GrandArchiveTargetDeclaration = {
  kind: "target",
  id: other.binding,
  declared: "announcement",
  chooser: "controller",
  unique: true,
  count: { kind: "exactly", amount: 1 },
  candidates: { kind: "player", players: "each-opponent" },
};
const favor = { named: "crowds-favor" } as const;
const sacrificeSelf = { kind: "sacrifice", subject: source } as const;
const ally = { kind: "type", oneOf: ["ALLY"] } as const;
const food: GrandArchiveCardFilter = {
  kind: "all",
  filters: [
    { kind: "type", oneOf: ["ITEM"] },
    { kind: "subtype", oneOf: ["FOOD"] },
  ],
};

/** Decide simultaneously, then count actual sacrifices. An empty field contributes nothing. */
function eachSacrifices(
  players: GrandArchivePlayerSet,
  filter: GrandArchiveCardFilter,
): GrandArchiveEffect {
  return {
    kind: "choose",
    selection: {
      id: "offering",
      kind: "choice",
      declared: "resolution",
      chooser: players,
      count: { kind: "exactly", amount: 1 },
      candidates: {
        kind: "object",
        zones: ["field"],
        relationship: "controlled-by",
        player: players,
        filter,
      },
    },
    effect: { kind: "sacrifice", subject: { kind: "bound", binding: "offering" } },
  };
}
const sacrifices: GrandArchiveAmount = {
  kind: "event-total",
  event: { name: "object-sacrificed" },
  metric: "event-count",
  window: "this-resolution",
};

export function compileSharedSacrificeAbility(
  id: GrandArchiveAbilityDefinition["id"],
  text: string,
  body: string,
  restrictions: readonly GrandArchiveAbilityRestriction[],
): GrandArchiveAbilityDefinition | undefined {
  const base = { id, text, ...(restrictions.length ? { restrictions } : {}) };
  const resolution = { ...base, kind: "card-resolution" } as const;
  const rules = body.trim().replaceAll("’", "'");
  if (
    rules ===
    "Each opponent sacrifices an ally. Then if no allies were sacrificed this way, draw a card into your memory."
  )
    return {
      ...resolution,
      effect: {
        kind: "sequence",
        effects: [
          eachSacrifices("each-opponent", ally),
          {
            kind: "conditional",
            condition: {
              kind: "compare",
              comparison: { left: sacrifices, operator: "eq", right: 0 },
            },
            then: { kind: "draw", player: "controller", amount: 1, to: "memory" },
          },
        ],
      },
    };
  if (
    rules ===
    "On Enter: Any amount of target players each sacrifices a Food item. For each item sacrificed this way, put two buff counters on Voracious Trainee."
  )
    return {
      ...base,
      kind: "triggered",
      trigger: enter,
      targets: [
        {
          ...otherPlayer,
          count: { kind: "any-number" },
          candidates: { kind: "player", players: "each-player" },
        },
      ],
      effect: {
        kind: "conditional",
        condition: {
          kind: "compare",
          comparison: {
            left: { kind: "binding-count", binding: other.binding },
            operator: "gt",
            right: 0,
          },
        },
        then: {
          kind: "sequence",
          effects: [
            eachSacrifices(other, food),
            {
              kind: "add-counter",
              subject: source,
              counter: "buff",
              amount: { kind: "calculate", operator: "multiply", operands: [2, sacrifices] },
            },
          ],
        },
      },
    };
  if (
    rules ===
    "You and another target player each summon a Delicious Pastry token. Then you gain the Crowd's Favor status."
  )
    return {
      ...resolution,
      targets: [otherPlayer],
      effect: {
        kind: "sequence",
        effects: [
          { kind: "summon", object: "Delicious Pastry", controller: "controller" },
          { kind: "summon", object: "Delicious Pastry", controller: other },
          { kind: "set-player-state", state: favor, value: true, player: "controller" },
        ],
      },
    };
  if (
    rules ===
    "REST, Sacrifice Twinsicle: You and another target player each summon a token copy of Twinsicle rested."
  )
    return {
      ...base,
      kind: "activated",
      activation: "ability",
      targets: [otherPlayer],
      cost: { kind: "all", costs: [{ kind: "rest", subject: source }, sacrificeSelf] },
      effect: {
        kind: "sequence",
        effects: [
          {
            kind: "summon",
            controller: "controller",
            copyOf: source,
            entersWithStates: ["rested"],
          },
          { kind: "summon", controller: other, copyOf: source, entersWithStates: ["rested"] },
        ],
      },
    };
  if (
    rules ===
    "At the beginning of your end phase, if you don't own Ice Cream Sundae, sacrifice it. When you do, put three cards from your hand into your memory."
  )
    return {
      ...base,
      kind: "triggered",
      trigger: {
        kind: "event",
        event: { name: "phase-begins", phase: "end", actor: "controller" },
      },
      interveningCondition: {
        kind: "not",
        condition: { kind: "owns-subject", player: "controller", subject: source },
      },
      effect: {
        kind: "reflexive",
        action: sacrificeSelf,
        consequence: {
          kind: "choose",
          selection: {
            kind: "choice",
            id: "cards-to-memory",
            declared: "resolution",
            chooser: "controller",
            count: { kind: "exactly", amount: 3 },
            candidates: {
              kind: "card",
              zones: ["hand"],
              relationship: "zone-of",
              player: "controller",
            },
          },
          effect: {
            kind: "move",
            subject: { kind: "bound", binding: "cards-to-memory" },
            from: "hand",
            destination: { zone: "memory" },
          },
        },
      },
    };
  if (
    rules ===
    "Whenever another player gains control of Creepy Pie, they sacrifice it. When they do, they lose the Crowd's Favor status and can't gain it for the rest of the game."
  )
    return {
      ...base,
      kind: "triggered",
      trigger: { kind: "event", event: { name: "object-controller-changed", subject: source } },
      effect: {
        kind: "conditional",
        condition: { kind: "controls-subject", player: "event-actor", subject: source },
        then: {
          kind: "reflexive",
          action: sacrificeSelf,
          consequence: {
            kind: "sequence",
            effects: [
              { kind: "set-player-state", player: "event-actor", state: favor, value: false },
              {
                kind: "rule-modification",
                mode: "forbid",
                action: "gain-status",
                status: favor.named,
                subject: { kind: "player", player: "event-actor" },
                duration: { kind: "permanent" },
              },
            ],
          },
        },
      },
    };
  return undefined;
}
