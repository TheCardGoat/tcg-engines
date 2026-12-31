import type {
  GrandArchiveAbilityDefinition,
  GrandArchiveAbilityRestriction,
  GrandArchiveCondition,
  GrandArchiveEffect,
  GrandArchivePlayerSet,
  GrandArchiveTargetDeclaration,
  GrandArchiveReplacementEffect,
} from "@tcg/grand-archive-types";

const enters = {
  kind: "event",
  event: { name: "object-entered-field", subject: { kind: "source" } },
} as const;
function devoted(to?: string): GrandArchiveCondition {
  return {
    kind: "player-state",
    player: "controller",
    state: { named: "devoted", ...(to ? { value: to } : {}) },
  };
}
const draw: GrandArchiveEffect = { kind: "draw", player: "controller", amount: 1 };
const devotedDraw: GrandArchiveEffect = { kind: "conditional", condition: devoted(), then: draw };

function banishRandomMemory(player: GrandArchivePlayerSet, id: string): GrandArchiveEffect {
  return {
    kind: "banish",
    player,
    selection: {
      id,
      kind: "choice",
      declared: "resolution",
      chooser: player,
      count: { kind: "exactly", amount: 1 },
      candidates: { kind: "card", zones: ["memory"], relationship: "zone-of", player },
      method: "random",
    },
  };
}

const marked = { kind: "object-state", state: "marked" } as const;
const markedUnit = {
  kind: "all",
  filters: [marked, { kind: "type", oneOf: ["ALLY", "CHAMPION"] }],
} as const;
const firstDamage = { count: 1, window: "this-turn", recipientScope: "same-object" } as const;
const whileActive = { kind: "while-source-in-functional-zone" } as const;
function markedDamage(amount: number): GrandArchiveReplacementEffect {
  return {
    kind: "replacement",
    event: {
      name: "damage-dealt",
      recipient: { kind: "event-object", filter: marked },
      occurrence: firstDamage,
    },
    operation: { kind: "modify-amount", operation: "add", amount },
    duration: whileActive,
  };
}

export function compilePantheonAbility(
  id: GrandArchiveAbilityDefinition["id"],
  text: string,
  body: string,
  restrictions: readonly GrandArchiveAbilityRestriction[],
): GrandArchiveAbilityDefinition | undefined {
  const base = { id, text, ...(restrictions.length ? { restrictions } : {}) };
  const rules = body
    .replace(/ \((?:A player is devoted|(?:Units|Objects) stay marked) [^()]*\)$/u, "")
    .trim();
  const ignore =
    /^As long as you are devoted to ([^,]+), ignore this card['’]s elemental requirements as you activate it\.$/u.exec(
      rules,
    );
  if (ignore)
    return {
      ...base,
      kind: "static",
      staticKind: "effects",
      restrictions: [...restrictions, { kind: "static", condition: devoted(ignore[1]) }],
      effects: [
        {
          kind: "rule-modification",
          mode: "allow",
          action: "ignore-element-requirement",
          subject: { kind: "source" },
          duration: { kind: "while-source-in-functional-zone" },
        },
      ],
    };
  if (rules === "Draw a card. If you are devoted, draw another card.")
    return {
      ...base,
      kind: "card-resolution",
      effect: { kind: "sequence", effects: [draw, devotedDraw] },
    };
  if (rules === "If you are devoted, draw a card.")
    return { ...base, kind: "card-resolution", effect: devotedDraw };
  if (rules === "On Enter: If you are devoted, draw a card.")
    return {
      ...base,
      kind: "triggered",
      trigger: enters,
      interveningCondition: devoted(),
      effect: draw,
    };
  if (
    rules ===
    "Target opponent banishes a card at random from their memory. If you are devoted to Faust, each other opponent also banishes a card at random from their memory."
  ) {
    const target = { binding: "target-player" };
    return {
      ...base,
      kind: "card-resolution",
      targets: [
        {
          id: target.binding,
          kind: "target",
          declared: "announcement",
          chooser: "controller",
          count: { kind: "exactly", amount: 1 },
          unique: true,
          candidates: { kind: "player", players: ["opponent"] },
        },
      ],
      effect: {
        kind: "sequence",
        effects: [
          banishRandomMemory(target, "target-memory"),
          {
            kind: "conditional",
            condition: devoted("Faust"),
            then: {
              kind: "for-each-player",
              players: { eachExcept: target, among: "each-opponent" },
              bindEachAs: "other-opponent",
              effect: banishRandomMemory({ binding: "other-opponent" }, "other-memory"),
            },
          },
        ],
      },
    };
  }
  const mark = /^(?:On Enter: (As a Spell, )?)?[Tt]arget (object|unit) becomes marked\.$/u.exec(
    rules,
  );
  if (mark) {
    const target: GrandArchiveTargetDeclaration = {
      id: "target-1",
      kind: "target",
      declared: "announcement",
      chooser: "controller",
      count: { kind: "exactly", amount: 1 },
      unique: true,
      candidates: {
        kind: "object",
        zones: ["field"],
        ...(mark[2] === "unit" ? { filter: { kind: "type", oneOf: ["ALLY", "CHAMPION"] } } : {}),
      },
    };
    const effect: GrandArchiveEffect = {
      kind: "set-object-state",
      state: "marked",
      value: true,
      subject: { kind: "bound", binding: target.id },
    };
    return rules.startsWith("On Enter:")
      ? {
          ...base,
          kind: "triggered",
          trigger: enters,
          ...(mark[1] ? { resolutionAs: "spell" } : {}),
          targets: [target],
          effect,
        }
      : { ...base, kind: "card-resolution", targets: [target], effect };
  }
  if (rules === "(2): Choose an object. It becomes marked. Activate this ability only twice.")
    return {
      ...base,
      kind: "activated",
      activation: "ability",
      cost: { kind: "pay-reserve", amount: 2 },
      limit: { count: 2, per: "source-instance" },
      effect: {
        kind: "choose",
        selection: {
          id: "mark",
          kind: "choice",
          declared: "resolution",
          chooser: "controller",
          count: { kind: "exactly", amount: 1 },
          candidates: { kind: "object", zones: ["field"] },
        },
        effect: {
          kind: "set-object-state",
          state: "marked",
          value: true,
          subject: { kind: "bound", binding: "mark" },
        },
      },
    };
  const gain = {
    kind: "event",
    event: { name: "boon-gained", subject: { kind: "source" } },
  } as const;
  const champion = { kind: "champion", player: "controller" } as const;
  const source = { kind: "source" } as const;
  if (
    rules ===
    "(2): Discard up to two Suited cards from your hand and/or memory with total reserve cost 7 or greater. For each card discarded this way, draw a card. Activate this ability only once."
  ) {
    const discarded = "discarded-card";
    return {
      ...base,
      kind: "activated",
      activation: "ability",
      cost: { kind: "pay-reserve", amount: 2 },
      limit: { count: 1, per: "source-instance" },
      effect: {
        kind: "sequence",
        effects: [
          {
            kind: "discard",
            player: "controller",
            bindResultAs: discarded,
            selection: {
              id: discarded,
              kind: "choice",
              declared: "resolution",
              chooser: "controller",
              count: { kind: "up-to", amount: 2 },
              unique: true,
              aggregateConstraint: {
                property: "reserve-cost",
                operation: "sum",
                operator: "gte",
                value: 7,
                basis: "base",
              },
              candidates: {
                kind: "card",
                zones: ["hand", "memory"],
                relationship: "zone-of",
                player: "controller",
                filter: { kind: "subtype", oneOf: ["SUITED"] },
              },
            },
          },
          {
            kind: "for-each",
            collection: { binding: discarded },
            bindEachAs: "that-card",
            effect: draw,
          },
        ],
      },
    };
  }
  if (
    rules.startsWith(
      "Each opponent reveals a card from their hand or memory. For each player that reveals a card with the lowest reserve cost among the revealed cards, that player banishes their revealed card.",
    )
  ) {
    const revealed = "revealed-cards";
    return {
      ...base,
      kind: "card-resolution",
      effect: {
        kind: "sequence",
        effects: [
          {
            kind: "reveal",
            player: "each-opponent",
            selection: {
              id: revealed,
              kind: "choice",
              declared: "resolution",
              chooser: "each-opponent",
              count: { kind: "exactly", amount: 1 },
              candidates: {
                kind: "card",
                zones: ["hand", "memory"],
                relationship: "zone-of",
                player: "each-opponent",
              },
            },
          },
          {
            kind: "banish-object",
            subject: {
              kind: "each",
              collection: {
                binding: revealed,
                filter: {
                  kind: "numeric",
                  comparison: {
                    left: {
                      kind: "property",
                      subject: { kind: "candidate" },
                      property: "reserve-cost",
                      basis: "base",
                    },
                    operator: "eq",
                    right: {
                      kind: "aggregate-property",
                      operation: "minimum",
                      collection: { binding: revealed },
                      property: "reserve-cost",
                      basis: "base",
                      emptyValue: 0,
                    },
                  },
                },
              },
            },
          },
        ],
      },
    };
  }
  if (
    rules ===
    "At the beginning of your recollection phase, deal 2+X unpreventable damage to your champion and draw a card into your memory, where X is the amount of times this ability has triggered since the last time a player has lost the game this game."
  )
    return {
      ...base,
      kind: "triggered",
      trigger: {
        kind: "event",
        event: { name: "phase-begins", phase: "recollection", actor: "controller" },
      },
      effect: {
        kind: "sequence",
        effects: [
          {
            kind: "deal-damage",
            source,
            recipient: champion,
            preventable: false,
            amount: {
              kind: "calculate",
              operator: "add",
              operands: [
                2,
                {
                  kind: "event-total",
                  event: { name: "ability-triggered", sourceObject: source, abilityId: id },
                  window: "since-player-loss",
                  metric: "event-count",
                },
              ],
            },
          },
          { kind: "draw", player: "controller", to: "memory", amount: 1 },
        ],
      },
    };
  if (
    rules ===
    "As you gain this boon, deal 2 unpreventable damage to your champion and put two preparation counters on them."
  )
    return {
      ...base,
      kind: "triggered",
      trigger: gain,
      effect: {
        kind: "sequence",
        effects: [
          { kind: "deal-damage", source, recipient: champion, amount: 2, preventable: false },
          { kind: "add-counter", subject: champion, counter: "preparation", amount: 2 },
        ],
      },
    };
  if (
    /^Your champion['’]s attacks get \+XPOWER, where X is the amount of training counters on Greater Boon of Cinderplanning\. X is capped at 6\.$/u.test(
      rules,
    )
  )
    return {
      ...base,
      kind: "static",
      staticKind: "effects",
      effects: [
        {
          kind: "continuous",
          subjects: { kind: "attacks-by", attacker: champion },
          affectedSet: "dynamic",
          duration: whileActive,
          layer: { layer: "E", modifies: "stat", sublayer: "modifier" },
          change: {
            kind: "numeric",
            property: "power",
            operation: "add",
            amount: {
              kind: "calculate",
              operator: "minimum",
              operands: [
                6,
                { kind: "counter-count", subject: source, counter: { named: "training" } },
              ],
            },
          },
        },
      ],
    };
  if (rules === "Allies you control with taunt get +1LIFE.")
    return {
      ...base,
      kind: "static",
      staticKind: "effects",
      effects: [
        {
          kind: "continuous",
          subjects: {
            kind: "each",
            collection: {
              zones: ["field"],
              player: "controller",
              filter: {
                kind: "all",
                filters: [
                  { kind: "type", oneOf: ["ALLY"] },
                  { kind: "has-keyword", keyword: "taunt" },
                ],
              },
            },
          },
          affectedSet: "dynamic",
          duration: whileActive,
          layer: { layer: "E", modifies: "stat", sublayer: "modifier" },
          change: { kind: "numeric", property: "life", operation: "add", amount: 1 },
        },
      ],
    };
  if (
    /^As you gain this boon, return target card from a graveyard to the top of its owner['’]s deck\.$/u.test(
      rules,
    )
  )
    return {
      ...base,
      kind: "triggered",
      trigger: gain,
      targets: [
        {
          id: "target-1",
          kind: "target",
          declared: "announcement",
          chooser: "controller",
          count: { kind: "exactly", amount: 1 },
          unique: true,
          candidates: { kind: "card", zones: ["graveyard"] },
        },
      ],
      effect: {
        kind: "move",
        subject: { kind: "bound", binding: "target-1" },
        from: "graveyard",
        destination: { zone: "main-deck", placement: { kind: "top" } },
      },
    };
  if (
    rules ===
    "Whenever an Elysian ally you control dies, as a Spell, deal 1+X damage to target champion you don't control, where X is the amount of times Greater Boon of Elysian Blood has dealt damage this game. X is capped at 4."
  )
    return {
      ...base,
      kind: "triggered",
      resolutionAs: "spell",
      trigger: {
        kind: "event",
        event: {
          name: "object-died",
          subject: {
            kind: "event-object",
            controller: "controller",
            filter: {
              kind: "all",
              filters: [
                { kind: "type", oneOf: ["ALLY"] },
                { kind: "subtype", oneOf: ["ELYSIAN"] },
              ],
            },
          },
        },
      },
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
            relationship: "controlled-by",
            player: "opponent",
            filter: { kind: "type", oneOf: ["CHAMPION"] },
          },
        },
      ],
      effect: {
        kind: "deal-damage",
        source,
        recipient: { kind: "bound", binding: "target-1" },
        amount: {
          kind: "calculate",
          operator: "add",
          operands: [
            1,
            {
              kind: "calculate",
              operator: "minimum",
              operands: [
                4,
                {
                  kind: "event-total",
                  event: { name: "damage-dealt", subject: source },
                  window: "game",
                  metric: "event-count",
                },
              ],
            },
          ],
        },
      },
    };
  if (
    /^Whenever you banish a card with floating memory from your graveyard for the first time each turn, your champion['’]s next attack this turn gets \+3POWER\.$/u.test(
      rules,
    )
  )
    return {
      ...base,
      kind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "card-banished",
          actor: "controller",
          from: "graveyard",
          subject: {
            kind: "event-object",
            owner: "controller",
            filter: { kind: "has-keyword", keyword: "floating-memory" },
          },
          occurrence: { window: "this-turn", count: 1 },
        },
      },
      effect: {
        kind: "create-delayed-trigger",
        limit: 1,
        expires: { kind: "this-turn" },
        trigger: {
          kind: "event",
          event: {
            name: "attack-declared",
            subject: {
              kind: "event-object",
              controller: "controller",
              filter: { kind: "type", oneOf: ["CHAMPION"] },
            },
          },
        },
        effect: {
          kind: "continuous",
          subjects: { kind: "current-attack" },
          affectedSet: "locked",
          duration: { kind: "this-attack" },
          layer: { layer: "E", modifies: "stat", sublayer: "modifier" },
          change: { kind: "numeric", property: "power", operation: "add", amount: 3 },
        },
      },
    };
  const bonusDamage =
    /^If a marked object would take damage for the first time each turn, it takes that much damage plus (\d+) instead\.$/u.exec(
      rules,
    );
  if (bonusDamage)
    return {
      ...base,
      kind: "static",
      staticKind: "effects",
      effects: [markedDamage(Number(bonusDamage[1]))],
    };
  if (
    /^Whenever the marked unit is dealt damage from a source for the first time each turn, that source['’]s controller glimpses 2 and recovers 2\.$/u.test(
      rules,
    )
  )
    return {
      ...base,
      kind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "damage-dealt",
          recipient: { kind: "event-object", filter: markedUnit },
          recipientMarkedBySource: true,
          occurrence: firstDamage,
        },
      },
      effect: {
        kind: "sequence",
        effects: [
          {
            kind: "keyword-action",
            action: "glimpse",
            amount: 2,
            player: "event-subject-controller",
          },
          { kind: "recover", amount: 2, player: "event-subject-controller" },
        ],
      },
    };
  if (
    /^Marked units lose stealth and can['’]t gain stealth\. They also gain "On Death: If it['’]s not your turn, the turn player draws a card into their memory\."$/u.test(
      rules,
    )
  ) {
    const subjects = {
      kind: "each",
      collection: { zones: ["field"], filter: markedUnit },
    } as const;
    const continuous = {
      kind: "continuous",
      subjects,
      affectedSet: "dynamic",
      duration: whileActive,
      layer: { layer: "D", modifies: "ability" },
    } as const;
    return {
      ...base,
      kind: "static",
      staticKind: "effects",
      effects: [
        { ...continuous, change: { kind: "remove-keyword", keyword: { name: "stealth" } } },
        {
          kind: "rule-modification",
          mode: "forbid",
          action: "grant-keyword",
          subject: subjects,
          grantedKeyword: { name: "stealth" },
          duration: whileActive,
        },
        {
          ...continuous,
          change: {
            kind: "grant-ability",
            ability: {
              id: `granted-${id}`,
              text: "On Death: If it’s not your turn, the turn player draws a card into their memory.",
              kind: "triggered",
              trigger: {
                kind: "event",
                event: { name: "object-died", subject: { kind: "ability-bearer" } },
              },
              interveningCondition: { kind: "turn-player", player: "opponent" },
              effect: { kind: "draw", player: "turn-player", amount: 1, to: "memory" },
            },
          },
        },
      ],
    };
  }
  if (
    rules ===
    `Whenever a marked object is destroyed, cascade—
• 1 to 3— You and target opponent each draw a card.
• 4— Greater Boon of Prospecting gains "If a marked object would take damage for the first time each turn, it takes that much damage plus 2 instead."`
  )
    return {
      ...base,
      kind: "triggered",
      trigger: {
        kind: "event",
        event: { name: "object-destroyed", subject: { kind: "event-object", filter: marked } },
      },
      cascade: {
        kind: "cascade",
        advanceOn: "trigger",
        tracking: {
          scope: "source-instance",
          includesCurrent: true,
          advancesIfStackEntryFailsToResolve: true,
        },
        copiedAbility: "repeat-pending-effect-without-advancing",
        modes: [
          {
            id: "cascade-1",
            counts: [1, 2, 3],
            text: "You and target opponent each draw a card.",
            targets: [
              {
                id: "target-player",
                kind: "target",
                declared: "announcement",
                chooser: "controller",
                count: { kind: "exactly", amount: 1 },
                unique: true,
                candidates: { kind: "player", players: ["opponent"] },
              },
            ],
            effect: {
              kind: "sequence",
              effects: [draw, { kind: "draw", player: { binding: "target-player" }, amount: 1 }],
            },
          },
          {
            id: "cascade-4",
            counts: [4],
            text: "Greater Boon of Prospecting gains the marked damage ability.",
            effect: {
              kind: "continuous",
              subjects: { kind: "source" },
              affectedSet: "locked",
              duration: whileActive,
              layer: { layer: "D", modifies: "ability" },
              change: {
                kind: "grant-ability",
                ability: {
                  kind: "static",
                  id: `granted-${id}`,
                  staticKind: "effects",
                  text: "If a marked object would take damage for the first time each turn, it takes that much damage plus 2 instead.",
                  effects: [markedDamage(2)],
                },
              },
            },
          },
        ],
      },
    };
  if (
    rules ===
    "Draw a card into your memory. Until end of turn, advanced element cards cost (2) more to activate."
  )
    return {
      ...base,
      kind: "card-resolution",
      effect: {
        kind: "sequence",
        effects: [
          { kind: "draw", player: "controller", amount: 1, to: "memory" },
          {
            kind: "rule-modification",
            mode: "modify-cost",
            action: "activate",
            filter: { kind: "element-category", value: "advanced" },
            costKind: "reserve",
            costOperation: "add",
            amount: 2,
            duration: { kind: "this-turn" },
          },
        ],
      },
    };
  if (/^Cards can['’]t leave your opponents['’] banishments\.$/u.test(rules))
    return {
      ...base,
      kind: "static",
      staticKind: "effects",
      effects: [
        {
          kind: "rule-modification",
          mode: "forbid",
          action: "move",
          fromZone: "banishment",
          subject: { kind: "player", player: "each-opponent" },
          duration: { kind: "while-source-in-functional-zone" },
        },
      ],
    };
}
