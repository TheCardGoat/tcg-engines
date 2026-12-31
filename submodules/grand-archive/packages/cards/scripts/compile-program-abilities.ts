import type {
  GrandArchiveAbilityDefinition,
  GrandArchiveAbilityRestriction,
  GrandArchiveAbilityCost,
  GrandArchiveAmount,
  GrandArchiveCardFilter,
  GrandArchiveCondition,
  GrandArchiveEffect,
  GrandArchiveResolutionChoice,
} from "@tcg/grand-archive-types";

const source = { kind: "source" } as const;
const host = { kind: "linked-object" } as const;
const enter = { kind: "event", event: { name: "object-entered-field", subject: source } } as const;
const active = { kind: "while-source-in-functional-zone" } as const;
const compiled = { kind: "object-state", state: "compiled" } as const;
const compileTo = { zone: "banishment", compiled: true } as const;
const program = { kind: "subtype", oneOf: ["PROGRAM"] } as const;
const automaton = {
  kind: "all",
  filters: [
    { kind: "type", oneOf: ["ALLY"] },
    { kind: "subtype", oneOf: ["AUTOMATON"] },
  ],
} as const;
const floating = { kind: "has-keyword", keyword: "floating-memory" } as const;
const compiledCount: GrandArchiveAmount = {
  kind: "count",
  collection: { zones: ["banishment"], player: "controller", filter: compiled },
};
const inherited = { functionalZones: ["inner-lineage"], executionSource: "lineage-host" } as const;

const linkedPrograms = {
  relationship: "linked-to",
  host: source,
  zones: ["field"],
  filter: program,
} as const;
const linkedProgramCount: GrandArchiveAmount = { kind: "count", collection: linkedPrograms };
const twoLinks: GrandArchiveCondition = {
  kind: "compare",
  comparison: {
    left: {
      kind: "count",
      collection: { zones: ["field"], relationship: "linked-to", host: source },
    },
    operator: "gte",
    right: 2,
  },
};
const abilityGrant = {
  kind: "continuous",
  subjects: source,
  layer: { layer: "D", modifies: "ability" },
  affectedSet: "dynamic",
  duration: active,
} as const;
const statLayer = { layer: "E", modifies: "stat", sublayer: "modifier" } as const;
const grant = (
  property: "life" | "power",
  amount: number,
  subjects: typeof host | typeof source = source,
) =>
  ({
    kind: "continuous",
    subjects,
    affectedSet: "dynamic",
    duration: active,
    layer: statLayer,
    change: { kind: "numeric", property, operation: "add", amount },
  }) as const;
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

function choosePrograms(maximum?: number): GrandArchiveResolutionChoice {
  return {
    kind: "choice",
    declared: "resolution",
    id: "program",
    chooser: "controller",
    unique: true,
    count:
      maximum === undefined ? { kind: "exactly", amount: 1 } : { kind: "up-to", amount: maximum },
    candidates: {
      kind: "card",
      zones: ["hand", "memory"],
      relationship: "zone-of",
      player: "controller",
      filter: program,
    },
  };
}

/** The draw depends on the number *actually* moved into banishment. */
function compileAndDraw(to: "memory" | "hand", maximum?: number): GrandArchiveEffect {
  const cards = "compiled-programs";
  return {
    kind: "choose",
    selection: choosePrograms(maximum),
    effect: {
      kind: "sequence",
      effects: [
        {
          kind: "move",
          subject: { kind: "bound", binding: "program" },
          destination: compileTo,
          bindResultAs: cards,
        },
        {
          kind: "for-each",
          collection: { binding: cards, zones: ["banishment"], filter: compiled },
          bindEachAs: "compiled-program",
          effect: {
            kind: "draw",
            player: "controller",
            to,
            amount: 1,
          },
        },
      ],
    },
  };
}
function decompile(programOnly: boolean): GrandArchiveAbilityCost {
  return {
    kind: "select-and-move",
    from: "banishment",
    to: "graveyard",
    player: "controller",
    count: { kind: "exactly", amount: 1 },
    filter: programOnly ? { kind: "all", filters: [compiled, program] } : compiled,
  };
}

export function compileProgramAbility(
  id: GrandArchiveAbilityDefinition["id"],
  text: string,
  body: string,
  restrictions: readonly GrandArchiveAbilityRestriction[],
): GrandArchiveAbilityDefinition | undefined {
  const base = { id, text, ...(restrictions.length ? { restrictions } : {}) };
  const rules = body.replace(/ \(You may activate compiled cards from your banishment\.\)$/u, "");
  if (
    rules ===
    "You may have compiled Program cards you activate enter the field as a copy of Protocol/VIRUS."
  ) {
    return {
      ...base,
      kind: "static",
      staticKind: "effects",
      effects: [
        {
          // An entering copy cannot provide its own source on the field.
          kind: "replacement",
          duration: active,
          event: {
            name: "object-entered-field",
            subject: {
              kind: "event-object",
              filter: { kind: "all", filters: [program, { kind: "not-source" }] },
            },
            cause: { kind: "card-activation", controller: "controller", fromCompiled: true },
          },
          optionalFor: "controller",
          operation: {
            kind: "perform-before-commit",
            effect: {
              kind: "become-copy",
              subject: { kind: "event-subject" },
              copyOf: source,
              duration: { kind: "permanent" },
            },
          },
        },
      ],
    };
  }
  if (
    rules ===
    "(3), Sacrifice Protocol/VIRUS and two other objects with the same name: Search your deck for a card named Virgilian Prime and put it onto the field. Then shuffle your deck. Activate this ability only if you don't control an ally named Virgilian Prime."
  ) {
    const prime = { kind: "name", value: "Virgilian Prime" } as const;
    return {
      ...base,
      kind: "activated",
      activation: "ability",
      condition: {
        kind: "not",
        condition: {
          kind: "controls",
          player: "controller",
          filter: { kind: "all", filters: [{ kind: "type", oneOf: ["ALLY"] }, prime] },
        },
      },
      cost: {
        kind: "all",
        costs: [
          { kind: "pay-reserve", amount: 3 },
          { kind: "sacrifice", subject: source },
          {
            kind: "select-and-sacrifice",
            player: "controller",
            count: { kind: "exactly", amount: 2 },
            filter: {
              kind: "all",
              filters: [{ kind: "not-source" }, { kind: "name", value: "Protocol/VIRUS" }],
            },
          },
        ],
      },
      effect: {
        kind: "sequence",
        effects: [
          {
            kind: "search",
            player: "controller",
            zone: "main-deck",
            selection: {
              kind: "choice",
              declared: "resolution",
              id: "virgilian-prime",
              chooser: "controller",
              unique: true,
              count: { kind: "exactly", amount: 1 },
              candidates: {
                kind: "card",
                zones: ["main-deck"],
                relationship: "zone-of",
                player: "controller",
                filter: prime,
              },
            },
          },
          {
            kind: "move",
            subject: { kind: "bound", binding: "virgilian-prime" },
            from: "main-deck",
            destination: { zone: "field" },
          },
          { kind: "shuffle", player: "controller", zone: "main-deck" },
        ],
      },
    };
  }
  if (
    rules ===
    "On Enter: Linked ally gets +XPOWER until end of turn, where X is the amount of objects linked to that ally. If you control that ally, sacrifice it at the beginning of your next end phase."
  ) {
    return {
      ...base,
      kind: "triggered",
      trigger: enter,
      effect: {
        kind: "bind-value",
        bindAs: "links-at-entry",
        value: { kind: "count", collection: { zones: ["field"], host, relationship: "linked-to" } },
        effect: {
          kind: "sequence",
          effects: [
            {
              kind: "continuous",
              subjects: host,
              affectedSet: "locked",
              duration: { kind: "this-turn" },
              layer: { layer: "E", modifies: "stat", sublayer: "modifier" },
              change: {
                kind: "numeric",
                property: "power",
                operation: "add",
                amount: { kind: "binding", binding: "links-at-entry" },
              },
              bindResultAs: "linked-ally",
            },
            {
              kind: "conditional",
              condition: { kind: "controls-subject", player: "controller", subject: host },
              then: {
                kind: "create-delayed-trigger",
                trigger: {
                  kind: "event",
                  event: { name: "phase-begins", phase: "end", actor: "controller" },
                },
                effect: {
                  kind: "conditional",
                  condition: {
                    kind: "controls-subject",
                    player: "controller",
                    subject: { kind: "bound", binding: "linked-ally" },
                  },
                  then: { kind: "sacrifice", subject: { kind: "bound", binding: "linked-ally" } },
                },
                limit: 1,
                expires: { kind: "until-end-of-next-phase", phase: "end", whose: "controller" },
              },
            },
          ],
        },
      },
    };
  }
  if (
    rules ===
    "Inherited Effect — On Enter: Banish up to two Program cards from your hand and/or memory compiled. Draw a card into your memory for each card banished this way."
  )
    return {
      ...base,
      ...inherited,
      kind: "triggered",
      trigger: enter,
      effect: compileAndDraw("memory", 2),
    };
  if (
    rules ===
    "Inherited Effect — You may activate compiled cards as though they had fast activation."
  )
    return {
      ...base,
      ...inherited,
      kind: "static",
      staticKind: "effects",
      effects: [
        {
          kind: "rule-modification",
          mode: "allow",
          action: "activate-fast",
          actor: "controller",
          fromZone: "banishment",
          filter: compiled,
          duration: active,
        },
      ],
    };
  if (
    rules ===
    "On Enter: If you have no compiled cards in your banishment, you may banish a Program card from your hand or memory compiled. If you do, draw a card into your memory."
  )
    return {
      ...base,
      kind: "triggered",
      trigger: enter,
      interveningCondition: {
        kind: "compare",
        comparison: { left: compiledCount, operator: "eq", right: 0 },
      },
      effect: compileAndDraw("memory", 1),
    };
  if (
    rules ===
    "On Enter: You may banish a Program card from your hand or memory compiled. If you do, draw a card into your memory."
  )
    return { ...base, kind: "triggered", trigger: enter, effect: compileAndDraw("memory", 1) };
  if (
    rules ===
    "(0): Banish a Program card from your hand or memory compiled. If you do, draw a card."
  )
    return {
      ...base,
      kind: "activated",
      activation: "ability",
      cost: { kind: "pay-reserve", amount: 0 },
      effect: compileAndDraw("hand"),
    };
  if (
    rules ===
    "Choose one—\n• Summon a Powercell token rested.\n• Banish a Program card from your hand or memory compiled. If you do, draw a card into your memory."
  )
    return {
      ...base,
      kind: "card-resolution",
      effect: {
        kind: "select-modes",
        choose: { kind: "exactly", amount: 1 },
        modes: [
          {
            id: "mode-1",
            text: "Summon a Powercell token rested.",
            effect: {
              kind: "summon",
              object: "Powercell",
              controller: "controller",
              entersWithStates: ["rested"],
            },
          },
          {
            id: "mode-2",
            text: "Banish a Program card from your hand or memory compiled. If you do, draw a card into your memory.",
            effect: compileAndDraw("memory"),
          },
        ],
      },
    };
  if (
    rules ===
    "On Enter: You may banish a Program card or a card with floating memory from your graveyard. If a Program card was banished this way, it becomes compiled. If a card with floating memory was banished this way, draw a card."
  ) {
    const banished = "banished-card";
    const was = (filter: GrandArchiveCardFilter): GrandArchiveCondition => ({
      kind: "compare",
      comparison: {
        left: { kind: "count", collection: { binding: banished, zones: ["banishment"], filter } },
        operator: "gte",
        right: 1,
      },
    });
    return {
      ...base,
      kind: "triggered",
      trigger: enter,
      effect: {
        kind: "sequence",
        effects: [
          {
            kind: "banish",
            player: "controller",
            selection: {
              id: banished,
              kind: "choice",
              declared: "resolution",
              chooser: "controller",
              count: { kind: "up-to", amount: 1 },
              candidates: {
                kind: "card",
                zones: ["graveyard"],
                player: "controller",
                relationship: "zone-of",
                filter: { kind: "any", filters: [program, floating] },
              },
            },
            bindResultAs: banished,
          },
          {
            kind: "conditional",
            condition: was(program),
            then: {
              kind: "set-object-state",
              subject: { kind: "bound", binding: banished },
              state: "compiled",
              value: true,
            },
          },
          {
            kind: "conditional",
            condition: was(floating),
            then: { kind: "draw", player: "controller", amount: 1 },
          },
        ],
      },
    };
  }
  const cost =
    /^As an additional cost to activate this card, put a compiled (Program )?card from your banishment into your graveyard\.$/u.exec(
      rules,
    );
  if (cost)
    return {
      ...base,
      kind: "static",
      staticKind: "effects",
      effects: [
        {
          kind: "rule-modification",
          action: "activate",
          mode: "add-cost",
          subject: source,
          cost: decompile(Boolean(cost[1])),
          duration: active,
        },
      ],
    };
  if (
    /^If your influence is four or less, draw two cards\.(?: \(A player['’]s influence is equal to the total amount of cards in their hand and memory\.\))?$/u.test(
      rules,
    )
  )
    return {
      ...base,
      kind: "card-resolution",
      effect: {
        kind: "conditional",
        condition: {
          kind: "compare",
          comparison: {
            left: { kind: "player-property", property: "influence", player: "controller" },
            operator: "lte",
            right: 4,
          },
        },
        then: { kind: "draw", player: "controller", amount: 2 },
      },
    };
  if (
    rules ===
    "(2), REST, Put a compiled card from your banishment into your graveyard: Summon two Servitor tokens. Then if you control seven or more Automaton allies, put a buff counter on each Automaton ally you control."
  ) {
    const units = { zones: ["field"], player: "controller", filter: automaton } as const;
    return {
      ...base,
      kind: "activated",
      activation: "ability",
      cost: {
        kind: "all",
        costs: [
          { kind: "pay-reserve", amount: 2 },
          { kind: "rest", subject: source },
          decompile(false),
        ],
      },
      effect: {
        kind: "sequence",
        effects: [
          { kind: "summon", controller: "controller", object: "Servitor", amount: 2 },
          {
            kind: "conditional",
            condition: {
              kind: "compare",
              comparison: { left: { kind: "count", collection: units }, operator: "gte", right: 7 },
            },
            then: {
              kind: "add-counter",
              counter: "buff",
              subject: { kind: "each", collection: units },
              amount: 1,
            },
          },
        ],
      },
    };
  }
  if (
    rules ===
    "REST, Banish Director's Terminal: Return X cards from your memory to your hand, where X is the amount of compiled cards in your banishment."
  )
    return {
      ...base,
      kind: "activated",
      activation: "ability",
      cost: { kind: "all", costs: [{ kind: "rest", subject: source }, { kind: "banish-self" }] },
      effect: {
        kind: "choose",
        selection: {
          id: "memory",
          kind: "choice",
          declared: "resolution",
          chooser: "controller",
          count: { kind: "exactly", amount: compiledCount },
          candidates: {
            kind: "card",
            zones: ["memory"],
            relationship: "zone-of",
            player: "controller",
          },
        },
        effect: {
          kind: "move",
          subject: { kind: "bound", binding: "memory" },
          destination: { zone: "hand" },
        },
      },
    };
  if (
    rules ===
    "(5), Banish Machine Assembler: Scavenge 10 for an Automaton ally card. This ability costs (1) less to activate for each compiled card in your banishment."
  )
    return {
      ...base,
      kind: "activated",
      activation: "ability",
      cost: {
        kind: "all",
        costs: [
          {
            kind: "pay-reserve",
            amount: {
              kind: "calculate",
              operator: "maximum",
              operands: [
                0,
                { kind: "calculate", operator: "subtract", operands: [5, compiledCount] },
              ],
            },
          },
          { kind: "banish-self" },
        ],
      },
      effect: { kind: "keyword-action", action: "scavenge", amount: 10, filter: automaton },
    };
  if (
    rules ===
    "You may sacrifice an object named Neos Essence to activate this card from your material deck."
  )
    return {
      ...base,
      kind: "static",
      staticKind: "effects",
      functionalZones: ["material-deck"],
      effects: [
        {
          kind: "rule-modification",
          mode: "allow",
          action: "activate",
          subject: source,
          fromZone: "material-deck",
          cost: {
            kind: "select-and-sacrifice",
            player: "controller",
            count: { kind: "exactly", amount: 1 },
            filter: { kind: "name", value: "Neos Essence" },
          },
          duration: active,
        },
      ],
    };
  if (
    rules ===
    "REST: Scavenge 3 for a Program card. Banish that card compiled rather than putting it into your hand."
  )
    return {
      ...base,
      kind: "activated",
      activation: "ability",
      cost: { kind: "rest", subject: source },
      effect: {
        kind: "keyword-action",
        action: "scavenge",
        amount: 3,
        filter: program,
        resultDestination: compileTo,
      },
    };
  if (
    rules ===
    "Whenever a Program object becomes linked to Hydrofilter Biroid, scavenge 3 for a card with floating memory. Put that card into your graveyard rather than putting it into your hand."
  )
    return {
      ...base,
      kind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "object-linked",
          subject: { kind: "event-object", filter: program },
          host: source,
        },
      },
      effect: {
        kind: "keyword-action",
        action: "scavenge",
        amount: 3,
        filter: floating,
        resultDestination: { zone: "graveyard" },
      },
    };
  if (rules.startsWith("Scavenge 8 for an Automaton, Elysian, or Program card."))
    return {
      ...base,
      kind: "card-resolution",
      effect: {
        kind: "keyword-action",
        action: "scavenge",
        amount: 8,
        filter: { kind: "subtype", oneOf: ["AUTOMATON", "ELYSIAN", "PROGRAM"] },
      },
    };
  if (
    rules === "As long as Servitor is linked to another object, Servitor gets +1POWER and +1LIFE."
  ) {
    const condition: GrandArchiveCondition = {
      kind: "collection-exists",
      collection: { zones: ["field"], host: source, relationship: "linked-to" },
    };
    return {
      ...base,
      kind: "static",
      staticKind: "effects",
      effects: [
        { ...grant("power", 1), condition },
        { ...grant("life", 1), condition },
      ],
    };
  }
  if (rules === "Linked ally is an Automaton in addition to its other types.")
    return {
      ...base,
      kind: "static",
      staticKind: "effects",
      effects: [
        {
          kind: "continuous",
          subjects: host,
          layer: { layer: "B", modifies: "type" },
          affectedSet: "dynamic",
          duration: active,
          change: {
            kind: "add-characteristic",
            characteristic: { kind: "subtype", value: "AUTOMATON" },
          },
        },
      ],
    };
  if (rules === "As long as Construct Slime is linked to an object, it gets +2POWER and +2LIFE.") {
    const condition = {
      kind: "collection-exists",
      collection: { zones: ["field"], relationship: "linked-to", host: source },
    } as const;
    return {
      ...base,
      kind: "static",
      staticKind: "effects",
      effects: [
        { ...grant("life", 2), condition },
        { ...grant("power", 2), condition },
      ],
    };
  }
  if (
    rules.replace(/ \([^()]*\)$/u, "") ===
    "As long as Modular Armaton is linked to two or more objects, Modular Armaton has cleave."
  )
    return {
      ...base,
      kind: "static",
      staticKind: "effects",
      effects: [
        {
          ...abilityGrant,
          condition: twoLinks,
          change: { kind: "grant-keyword", keyword: { name: "cleave" } },
        },
      ],
    };
  if (
    rules ===
    'As long as DisCorp Retainer is linked to two or more objects, DisCorp Retainer has "On Leave: Draw a card into your memory."'
  )
    return {
      ...base,
      kind: "static",
      staticKind: "effects",
      effects: [
        {
          ...abilityGrant,
          condition: twoLinks,
          change: {
            kind: "grant-ability",
            ability: {
              id: `granted-${id}`,
              kind: "triggered",
              text: "On Leave: Draw a card into your memory.",
              trigger: { kind: "event", event: { name: "object-left-field", subject: source } },
              effect: { kind: "draw", player: "controller", to: "memory", amount: 1 },
            },
          },
        },
      ],
    };
  if (
    rules ===
    "Evil Claw-Malacoda has multistrike X, where X is the amount of Program objects linked to it."
  )
    return {
      ...base,
      kind: "static",
      staticKind: "effects",
      effects: [
        {
          ...abilityGrant,
          change: {
            kind: "grant-keyword",
            keyword: { name: "multistrike", value: linkedProgramCount },
          },
        },
      ],
    };
  if (
    rules ===
    "On Death: Summon X Servitor tokens, where X is the amount of Program objects that was linked to Evil Claw-Malacoda."
  )
    return {
      ...base,
      kind: "triggered",
      trigger: { kind: "event", event: { name: "object-died", subject: source } },
      departureLinkCount: { binding: "previous-program-count", filter: program },
      effect: {
        kind: "summon",
        object: "Servitor",
        amount: { kind: "binding", binding: "previous-program-count" },
        controller: "controller",
      },
    };
  if (
    rules ===
    "Linked ally gets +1LIFE. As long as Protocol/MEMORY is linked to an Automaton ally, Protocol/MEMORY has active memory. (While paying for a memory cost, you may sacrifice an object with active memory to pay for 1 of that cost.)"
  )
    return {
      ...base,
      kind: "static",
      staticKind: "effects",
      effects: [
        grant("life", 1, host),
        {
          kind: "continuous",
          subjects: source,
          condition: {
            kind: "collection-exists",
            collection: {
              zones: ["field"],
              relationship: "linked-to",
              host: source,
              filter: automaton,
            },
          },
          layer: { layer: "D", modifies: "ability" },
          change: { kind: "grant-keyword", keyword: { name: "active-memory" } },
          affectedSet: "dynamic",
          duration: active,
        },
      ],
    };
  if (
    rules ===
    "On Enter: Link any amount of Program phantasias with Automaton ally link to Virgilian Prime. Then put any amount of Program phantasia cards with Automaton ally link from your hand, memory, and/or graveyard onto the field linked to Virgilian Prime."
  ) {
    const filter = {
      kind: "all",
      filters: [
        program,
        { kind: "type", oneOf: ["PHANTASIA"] },
        { kind: "has-link-keyword", target: "automaton-ally" },
      ],
    } as const;
    const choice = {
      kind: "choice",
      declared: "resolution",
      chooser: "controller",
      count: { kind: "any-number" },
      unique: true,
    } as const;
    return {
      ...base,
      kind: "triggered",
      trigger: enter,
      effect: {
        kind: "sequence",
        effects: [
          {
            kind: "choose",
            selection: {
              ...choice,
              id: "field-programs",
              candidates: { kind: "object", zones: ["field"], filter },
            },
            effect: {
              kind: "link",
              subject: { kind: "bound", binding: "field-programs" },
              host: source,
            },
          },
          {
            kind: "choose",
            selection: {
              ...choice,
              id: "other-programs",
              candidates: {
                kind: "card",
                zones: ["hand", "memory", "graveyard"],
                relationship: "zone-of",
                player: "controller",
                filter,
              },
            },
            effect: {
              kind: "move",
              subject: { kind: "bound", binding: "other-programs" },
              destination: { zone: "field", linkTo: source },
            },
          },
        ],
      },
    };
  }
  if (
    /^\(2\), Sacrifice a Program linked to Virgilian Prime:\s+As a Spell, deal 5 damage to target unit\.$/u.test(
      rules,
    )
  )
    return {
      ...base,
      kind: "activated",
      activation: "ability",
      cost: {
        kind: "all",
        costs: [
          { kind: "pay-reserve", amount: 2 },
          {
            kind: "select-and-sacrifice",
            player: "controller",
            count: { kind: "exactly", amount: 1 },
            filter: { kind: "all", filters: [program, { kind: "linked-to", subject: source }] },
          },
        ],
      },
      targets: [damageTarget],
      effect: {
        kind: "perform-as",
        sourceKind: "spell",
        effect: {
          kind: "deal-damage",
          source,
          recipient: { kind: "bound", binding: damageTarget.id },
          amount: 5,
        },
      },
    };
  if (rules === "Sacrifice Protocol/FIREWALL: Linked object gains spellshroud until end of turn.")
    return {
      ...base,
      kind: "activated",
      activation: "ability",
      cost: { kind: "sacrifice", subject: source },
      effect: {
        kind: "continuous",
        subjects: host,
        affectedSet: "locked",
        duration: { kind: "this-turn" },
        layer: { layer: "D", modifies: "ability" },
        change: { kind: "grant-keyword", keyword: { name: "spellshroud" } },
      },
    };
  if (
    rules ===
    "If linked ally would be dealt damage, prevent 2 of that damage. Apply this replacement effect only once each turn."
  )
    return {
      ...base,
      kind: "static",
      staticKind: "effects",
      effects: [
        {
          kind: "replacement",
          event: { name: "damage-dealt", recipient: host },
          operation: { kind: "prevent", amount: 2 },
          duration: { kind: "while-source-on-field" },
          limit: { count: 1, per: "turn" },
        },
      ],
    };
  if (
    rules ===
    "If damage would be dealt to Windshield Crawler while it's linked to one or more Program objects, prevent 1 of that damage."
  )
    return {
      ...base,
      kind: "static",
      staticKind: "effects",
      effects: [
        {
          kind: "replacement",
          condition: { kind: "collection-exists", collection: linkedPrograms },
          event: { name: "damage-dealt", recipient: source },
          operation: { kind: "prevent", amount: 1 },
          duration: { kind: "while-source-on-field" },
        },
      ],
    };
  if (rules === "On Enter: Rest linked ally.")
    return { ...base, kind: "triggered", trigger: enter, effect: { kind: "rest", subject: host } };
  if (rules === "Linked ally gets +4LIFE and can't wake up.")
    return {
      ...base,
      kind: "static",
      staticKind: "effects",
      effects: [
        grant("life", 4, host),
        {
          kind: "rule-modification",
          mode: "forbid",
          action: "wake",
          subject: host,
          duration: active,
        },
      ],
    };
  if (rules === "Combat damage dealt by linked ally is unpreventable.")
    return {
      ...base,
      kind: "static",
      staticKind: "effects",
      effects: [
        {
          kind: "rule-modification",
          mode: "forbid",
          action: "prevent-damage",
          against: host,
          damageKind: "combat",
          duration: active,
        },
      ],
    };
  if (/^\(2\),\s+REST: Destroy linked ally\.$/u.test(rules))
    return {
      ...base,
      kind: "activated",
      activation: "ability",
      cost: {
        kind: "all",
        costs: [
          { kind: "pay-reserve", amount: 2 },
          { kind: "rest", subject: source },
        ],
      },
      effect: { kind: "destroy", subject: host },
    };
  if (
    rules ===
    "(2): Deal 1 damage to target unit. Activate this ability only once each turn. This ability costs (1) less to activate for each Program object linked to Rocketflare Drone."
  )
    return {
      ...base,
      kind: "activated",
      activation: "ability",
      limit: { count: 1, per: "turn" },
      cost: { kind: "pay-reserve", amount: 2 },
      costModifiers: [{ operation: "subtract", amount: linkedProgramCount }],
      targets: [damageTarget],
      effect: {
        kind: "deal-damage",
        source,
        recipient: { kind: "bound", binding: damageTarget.id },
        amount: 1,
      },
    };
  if (
    rules ===
    "On Attack: Summon X Servitor tokens rested, where X is the amount of Program objects linked to Progenerator Overseer."
  )
    return {
      ...base,
      kind: "triggered",
      trigger: { kind: "event", event: { name: "attack-declared", subject: source } },
      effect: {
        kind: "summon",
        amount: linkedProgramCount,
        controller: "controller",
        object: "Servitor",
        entersWithStates: ["rested"],
      },
    };
  if (rules === "On Enter: Linked ally's next attack this turn gets +2POWER.")
    return {
      ...base,
      kind: "triggered",
      trigger: enter,
      effect: {
        kind: "for-each",
        collection: {
          zones: ["field"],
          host: source,
          relationship: "linked-to",
          filter: automaton,
        },
        bindEachAs: "linked-ally",
        effect: {
          kind: "create-delayed-trigger",
          trigger: {
            kind: "event",
            event: {
              name: "attack-declared",
              subject: { kind: "bound-object", binding: "linked-ally" },
            },
          },
          effect: {
            ...grant("power", 2),
            subjects: { kind: "current-attack" },
            duration: { kind: "this-attack" },
            affectedSet: "locked",
          },
          limit: 1,
          expires: { kind: "this-turn" },
        },
      },
    };
  if (
    rules ===
    "Whenever linked ally attacks for the first time each turn, you may sacrifice a Powercell object. If you do, wake up linked ally."
  )
    return {
      ...base,
      kind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "attack-declared",
          subject: host,
          occurrence: { count: 1, window: "this-turn", actorScope: "same-player" },
        },
      },
      effect: {
        kind: "optional",
        player: "controller",
        allOrNothing: true,
        effect: {
          kind: "choose",
          selection: {
            id: "powercell",
            kind: "choice",
            declared: "resolution",
            chooser: "controller",
            count: { kind: "exactly", amount: 1 },
            candidates: {
              kind: "object",
              zones: ["field"],
              relationship: "controlled-by",
              player: "controller",
              filter: { kind: "subtype", oneOf: ["POWERCELL"] },
            },
          },
          effect: {
            kind: "sequence",
            effects: [
              { kind: "sacrifice", subject: { kind: "bound", binding: "powercell" } },
              { kind: "wake", subject: host },
            ],
          },
        },
      },
    };
  if (
    rules ===
    "Choose one—\n• Negate target trigger or action card activation that targets an Automaton ally you control.\n• If your champion or an Automaton ally you control is defending, end the combat phase."
  )
    return {
      ...base,
      kind: "card-resolution",
      effect: {
        kind: "select-modes",
        choose: { kind: "exactly", amount: 1 },
        modes: [
          {
            id: "mode-1",
            text: "Negate target trigger or action card activation that targets an Automaton ally you control.",
            targets: [
              {
                id: "target-activation",
                kind: "target",
                declared: "announcement",
                chooser: "controller",
                count: { kind: "exactly", amount: 1 },
                unique: true,
                candidates: {
                  kind: "stack-item",
                  anyOf: [
                    { itemTypes: ["ability"], abilityKinds: ["triggered"] },
                    {
                      itemTypes: ["card-activation"],
                      sourceFilter: { kind: "type", oneOf: ["ACTION"] },
                    },
                  ],
                  targeting: { player: "controller", filter: automaton },
                },
              },
            ],
            effect: { kind: "negate", subject: { kind: "bound", binding: "target-activation" } },
          },
          {
            id: "mode-2",
            text: "If your champion or an Automaton ally you control is defending, end the combat phase.",
            effect: {
              kind: "conditional",
              condition: {
                kind: "collection-exists",
                collection: {
                  zones: ["field"],
                  player: "controller",
                  filter: {
                    kind: "all",
                    filters: [
                      { kind: "object-state", state: "defending" },
                      { kind: "any", filters: [{ kind: "type", oneOf: ["CHAMPION"] }, automaton] },
                    ],
                  },
                },
              },
              then: { kind: "end-phase", phase: "combat" },
            },
          },
        ],
      },
    };
  if (rules === "On Enter: Summon a token copy of linked ally.")
    return {
      ...base,
      kind: "triggered",
      trigger: enter,
      effect: { kind: "summon", copyOf: host, controller: "controller" },
    };
}
