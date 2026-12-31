import type {
  GrandArchiveAbilityDefinition,
  GrandArchiveAbilityRestriction,
  GrandArchiveAmount,
  GrandArchiveEffect,
  GrandArchiveCardFilter,
} from "@tcg/grand-archive-types";

const source = { kind: "source" } as const;
const enter = { kind: "event", event: { name: "object-entered-field", subject: source } } as const;
const end = {
  kind: "event",
  event: { name: "phase-begins", phase: "end", actor: "controller" },
} as const;
const active = { kind: "while-source-in-functional-zone" } as const;
const suited = { kind: "subtype", oneOf: ["SUITED"] } as const;
const recipient = { kind: "event-recipient" } as const;
const ally = { kind: "type", oneOf: ["ALLY"] } as const;
const suitedAlly: GrandArchiveCardFilter = { kind: "all", filters: [ally, suited] };

function velTechItem(gun: boolean): GrandArchiveEffect {
  const filters: GrandArchiveCardFilter[] = [
    { kind: "type", oneOf: ["ITEM"] },
    { kind: "subtype", oneOf: ["VELTECH"] },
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
        right: gun ? 3 : 2,
      },
    },
  ];
  if (gun) filters.push({ kind: "subtype", oneOf: ["GUN"] });
  const from = gun ? "memory" : "graveyard";
  const subject = { kind: "bound", binding: "veltech-item" } as const;
  const move = {
    kind: "move",
    from,
    subject,
    destination: { zone: "field" },
    bindResultAs: "returned-item",
  } as const;
  return {
    kind: "choose",
    selection: {
      id: subject.binding,
      kind: "choice",
      chooser: "controller",
      declared: "resolution",
      count: { kind: "up-to", amount: 1 },
      candidates: {
        kind: "card",
        zones: [from],
        relationship: "zone-of",
        player: "controller",
        filter: { kind: "all", filters },
      },
    },
    effect: gun
      ? {
          kind: "sequence",
          effects: [
            move,
            {
              kind: "conditional",
              condition: { kind: "effect-succeeded", binding: "returned-item" },
              then: {
                kind: "create-delayed-trigger",
                trigger: end,
                limit: 1,
                expires: { kind: "until-end-of-next-phase", phase: "end", whose: "controller" },
                effect: {
                  kind: "move",
                  from: "field",
                  subject: { kind: "bound", binding: "returned-item" },
                  destination: { zone: "memory" },
                },
              },
            },
          ],
        }
      : move,
  };
}

export function compileFieldAbility(
  id: GrandArchiveAbilityDefinition["id"],
  text: string,
  body: string,
  restrictions: readonly GrandArchiveAbilityRestriction[],
): GrandArchiveAbilityDefinition | undefined {
  const base = { id, text, ...(restrictions.length ? { restrictions } : {}) };
  const passive = { ...base, kind: "static", staticKind: "effects" } as const;
  const arrival = { ...base, kind: "triggered", trigger: enter } as const;
  const rules = body.trim().replaceAll("’", "'");
  if (
    rules ===
    "On Death: Reveal any amount of VelTech item cards from your hand and/or memory. Scavenge 2+X for a VelTech item card, where X is twice the amount of cards revealed this way."
  ) {
    const filter: GrandArchiveCardFilter = {
      kind: "all",
      filters: [
        { kind: "type", oneOf: ["ITEM"] },
        { kind: "subtype", oneOf: ["VELTECH"] },
      ],
    };
    const revealed = "revealed-items";
    return {
      ...base,
      kind: "triggered",
      trigger: { kind: "event", event: { name: "object-died", subject: source } },
      effect: {
        kind: "sequence",
        effects: [
          {
            kind: "reveal",
            player: "controller",
            selection: {
              id: revealed,
              kind: "choice",
              declared: "resolution",
              chooser: "controller",
              count: { kind: "any-number" },
              candidates: {
                kind: "card",
                zones: ["hand", "memory"],
                relationship: "zone-of",
                player: "controller",
                filter,
              },
            },
          },
          {
            kind: "keyword-action",
            action: "scavenge",
            filter,
            amount: {
              kind: "calculate",
              operator: "add",
              operands: [
                2,
                {
                  kind: "calculate",
                  operator: "multiply",
                  operands: [{ kind: "binding-count", binding: revealed }, 2],
                },
              ],
            },
          },
        ],
      },
    };
  }
  if (
    rules === "If that unit is an ally without any buff counters on it, put a buff counter on it."
  ) {
    // The target belongs to the preceding resolution paragraph, not a trigger.
    const subject = { kind: "bound", binding: "target-1" } as const;
    return {
      ...base,
      kind: "card-resolution",
      effect: {
        kind: "conditional",
        condition: {
          kind: "all",
          conditions: [
            { kind: "subject-matches", subject, filter: ally },
            {
              kind: "compare",
              comparison: {
                left: { kind: "counter-count", subject, counter: "buff" },
                operator: "eq",
                right: 0,
              },
            },
          ],
        },
        then: { kind: "add-counter", subject, counter: "buff", amount: 1 },
      },
    };
  }
  if (
    rules ===
    "This card costs 1 less to activate for each Suited object you control with different reserve costs."
  )
    return {
      ...passive,
      effects: [
        {
          kind: "rule-modification",
          mode: "modify-cost",
          action: "activate",
          costKind: "reserve",
          subject: source,
          costOperation: "subtract",
          amount: {
            kind: "count",
            collection: { zones: ["field"], player: "controller", filter: suited },
            distinctBy: "reserve-cost",
          },
          duration: active,
        },
      ],
    };
  if (
    rules ===
    "At the beginning of your end phase, scavenge 3 for a Suited ally or Suited domain card. If a card was scavenged this way, remove two durability counters from Shamrock Forest."
  )
    return {
      ...base,
      kind: "triggered",
      trigger: end,
      effect: {
        kind: "sequence",
        effects: [
          {
            kind: "keyword-action",
            action: "scavenge",
            amount: 3,
            bindResultAs: "scavenged",
            filter: { kind: "all", filters: [suited, { kind: "type", oneOf: ["ALLY", "DOMAIN"] }] },
          },
          {
            kind: "conditional",
            condition: { kind: "effect-succeeded", binding: "scavenged" },
            then: { kind: "remove-counter", subject: source, counter: "durability", amount: 2 },
          },
        ],
      },
    };
  if (
    rules ===
    "On Enter: Scavenge 10 for a Suited ally card. Until end of turn, each Suited ally that enters the field under your control enters with two additional buff counters on them."
  )
    return {
      ...arrival,
      effect: {
        kind: "sequence",
        effects: [
          { kind: "keyword-action", action: "scavenge", amount: 10, filter: suitedAlly },
          {
            kind: "replacement",
            event: {
              name: "object-entered-field",
              subject: { kind: "event-object", controller: "controller", filter: suitedAlly },
            },
            operation: { kind: "add-object-counters", counters: [{ counter: "buff", amount: 2 }] },
            duration: { kind: "this-turn" },
          },
        ],
      },
    };
  if (
    rules ===
    "On Enter: You may put a VelTech Gun item card with reserve cost 3 or less from your memory onto the field. If you do, at the beginning of your next end phase, return that item to your memory."
  )
    return {
      ...arrival,
      effect: velTechItem(true),
    };
  if (
    rules ===
    "On Enter: You may pay (2). If you do, return up to one VelTech item card with reserve cost 2 or less from your graveyard to the field."
  )
    return {
      ...arrival,
      effect: {
        kind: "optional",
        player: "controller",
        allOrNothing: true,
        effect: {
          kind: "sequence",
          effects: [
            { kind: "pay", player: "controller", cost: { kind: "pay-reserve", amount: 2 } },
            velTechItem(false),
          ],
        },
      },
    };
  if (
    rules ===
    "As long as an opponent has less cards in their material deck than your material deck, you may pay (2) to activate this card from your material deck."
  ) {
    return {
      ...passive,
      functionalZones: ["material-deck"],
      condition: {
        kind: "player-zone-count",
        players: "each-opponent",
        quantifier: "any",
        zone: "material-deck",
        operator: "lt",
        value: { kind: "count", collection: { zones: ["material-deck"], player: "controller" } },
      },
      effects: [
        {
          kind: "rule-modification",
          mode: "allow",
          action: "activate",
          subject: source,
          fromZone: "material-deck",
          cost: { kind: "pay-reserve", amount: 2 },
          duration: active,
        },
      ],
    };
  }
  if (
    rules ===
    "On Hit: If your influence is five or less, depending on the hit object's types—\n• Non-champion— Draw a card.\n• Champion— Draw two cards."
  ) {
    const amount: GrandArchiveAmount = {
      kind: "conditional",
      condition: {
        kind: "subject-matches",
        subject: recipient,
        basis: "last-known",
        filter: { kind: "type", oneOf: ["CHAMPION"] },
      },
      then: 2,
      else: 1,
    };
    return {
      ...base,
      kind: "triggered",
      trigger: { kind: "event", event: { name: "attack-hit", subject: source } },
      effect: {
        kind: "conditional",
        condition: {
          kind: "compare",
          comparison: {
            left: { kind: "player-property", player: "controller", property: "influence" },
            operator: "lte",
            right: 5,
          },
        },
        then: { kind: "draw", player: "controller", amount },
      },
    };
  }
  if (
    rules ===
    "You may put an Automaton ally card from your hand onto the field. It enters without any of its on enter abilities."
  ) {
    const subject = { kind: "bound", binding: "automaton" } as const;
    return {
      ...base,
      kind: "card-resolution",
      effect: {
        kind: "choose",
        selection: {
          id: subject.binding,
          kind: "choice",
          declared: "resolution",
          chooser: "controller",
          count: { kind: "up-to", amount: 1 },
          candidates: {
            kind: "card",
            zones: ["hand"],
            player: "controller",
            relationship: "zone-of",
            filter: { kind: "all", filters: [ally, { kind: "subtype", oneOf: ["AUTOMATON"] }] },
          },
        },
        effect: {
          kind: "sequence",
          effects: [
            {
              kind: "replacement",
              event: {
                name: "object-entered-field",
                subject: { kind: "bound-object", binding: subject.binding },
              },
              operation: {
                kind: "modify-characteristic",
                change: { kind: "remove-abilities", filter: { triggerName: "on-enter" } },
              },
              duration: {
                kind: "while-subjects-in-zone",
                scope: "all",
                subjects: subject,
                zone: "hand",
              },
            },
            { kind: "move", from: "hand", subject, destination: { zone: "field" } },
          ],
        },
      },
    };
  }
  if (
    rules ===
    "On Enter: You may banish a card at random from your memory. If you do, draw a card. If the banished card is a Slime or VelTech card with reserve cost 3 or less, put it onto the field. It gains ally link and becomes linked to ElecTech Slime."
  ) {
    const subject = { kind: "bound", binding: "banished-card" } as const;
    const summoned = { kind: "bound", binding: "entered-card" } as const;
    return {
      ...arrival,
      effect: {
        kind: "optional",
        player: "controller",
        allOrNothing: true,
        effect: {
          kind: "sequence",
          effects: [
            {
              kind: "banish",
              player: "controller",
              selection: {
                kind: "choice",
                id: subject.binding,
                declared: "resolution",
                chooser: "controller",
                method: "random",
                count: { kind: "exactly", amount: 1 },
                candidates: {
                  kind: "card",
                  zones: ["memory"],
                  player: "controller",
                  relationship: "zone-of",
                },
              },
            },
            {
              kind: "conditional",
              condition: { kind: "effect-succeeded", binding: subject.binding },
              then: {
                kind: "sequence",
                effects: [
                  { kind: "draw", player: "controller", amount: 1 },
                  {
                    kind: "conditional",
                    condition: {
                      kind: "subject-matches",
                      subject,
                      filter: {
                        kind: "all",
                        filters: [
                          { kind: "subtype", oneOf: ["SLIME", "VELTECH"] },
                          {
                            kind: "numeric",
                            comparison: {
                              left: {
                                kind: "property",
                                subject: { kind: "candidate" },
                                property: "reserve-cost",
                                basis: "current",
                              },
                              operator: "lte",
                              right: 3,
                            },
                          },
                        ],
                      },
                    },
                    then: {
                      kind: "sequence",
                      effects: [
                        {
                          kind: "move",
                          from: "banishment",
                          subject,
                          destination: { zone: "field" },
                          bindResultAs: summoned.binding,
                        },
                        {
                          kind: "continuous",
                          subjects: summoned,
                          affectedSet: "locked",
                          duration: { kind: "permanent" },
                          layer: { layer: "D", modifies: "ability" },
                          change: {
                            kind: "grant-keyword",
                            keyword: { name: "link", target: "ally" },
                          },
                        },
                        { kind: "link", subject: summoned, host: source },
                      ],
                    },
                  },
                ],
              },
            },
          ],
        },
      },
    };
  }
  if (
    rules ===
    "On Enter: If you haven't materialized a VelTech card this game, you may rest Maundy. If you do, materialize a VelTech card from your material deck."
  ) {
    const veltech = { kind: "subtype", oneOf: ["VELTECH"] } as const;
    return {
      ...arrival,
      interveningCondition: {
        kind: "not",
        condition: {
          kind: "history",
          window: "game",
          event: "card-materialized",
          actor: "controller",
          filter: veltech,
          minimum: 1,
        },
      },
      effect: {
        kind: "optional",
        player: "controller",
        allOrNothing: true,
        effect: {
          kind: "sequence",
          effects: [
            {
              kind: "attempt",
              effect: { kind: "rest", subject: source },
              bindSucceededAs: "rested",
            },
            {
              kind: "conditional",
              condition: { kind: "effect-succeeded", binding: "rested" },
              then: {
                kind: "choose",
                selection: {
                  id: "veltech",
                  kind: "choice",
                  declared: "resolution",
                  chooser: "controller",
                  count: { kind: "exactly", amount: 1 },
                  candidates: {
                    kind: "card",
                    zones: ["material-deck"],
                    player: "controller",
                    relationship: "zone-of",
                    filter: veltech,
                  },
                },
                effect: {
                  kind: "materialize-card",
                  subject: { kind: "bound", binding: "veltech" },
                  payCosts: true,
                },
              },
            },
          ],
        },
      },
    };
  }
  return undefined;
}
