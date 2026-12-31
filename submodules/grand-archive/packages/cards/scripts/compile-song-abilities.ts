import { GRAND_ARCHIVE_ELEMENTS } from "@tcg/grand-archive-types";
import type {
  GrandArchiveAbilityDefinition,
  GrandArchiveCardFilter,
  GrandArchiveAbilityRestriction,
  GrandArchiveAmount,
  GrandArchiveCondition,
  GrandArchiveEffect,
  GrandArchiveTargetDeclaration,
  GrandArchiveVariableDeclaration,
} from "@tcg/grand-archive-types";

type Instruction = {
  readonly effect: GrandArchiveEffect;
  readonly targets?: readonly GrandArchiveTargetDeclaration[];
  readonly variables?: readonly GrandArchiveVariableDeclaration[];
};

const faceUpSongs: GrandArchiveAmount = {
  kind: "count",
  collection: {
    player: "controller",
    zones: ["song-deck"],
    filter: { kind: "facing", value: "face-up" },
  },
};
const banishedArcane: GrandArchiveAmount = {
  kind: "count",
  collection: {
    player: "controller",
    zones: ["banishment"],
    filter: { kind: "element", oneOf: ["ARCANE"] },
  },
};
const finale: GrandArchiveCondition = {
  kind: "compare",
  comparison: { left: faceUpSongs, operator: "gte", right: 4 },
};

/** Repeat a fresh, private choice for every instruction to sing, including the same Song. */
function sing(): GrandArchiveEffect {
  return {
    kind: "choose",
    selection: {
      id: "chosen-song",
      kind: "choice",
      declared: "resolution",
      chooser: "controller",
      count: { kind: "up-to", amount: 1 },
      candidates: {
        kind: "card",
        zones: ["song-deck"],
        relationship: "zone-of",
        player: "controller",
      },
    },
    effect: {
      kind: "activate-card",
      subject: { kind: "bound", binding: "chosen-song" },
      asSongCopy: true,
    },
  };
}

/** Keep reminder text with the ability it introduces. Registration and Aria are already typed on the face. */
export function songReminder(text: string): boolean {
  return (
    text === "(Unlockable — This card can only be registered in an unlockable deck.)" ||
    text === "(Remove two aria counters from your champion to pay for this card's aria cost.)"
  );
}

export function compileSongAbility(
  id: GrandArchiveAbilityDefinition["id"],
  name: string,
  text: string,
  body: string,
  restrictions: readonly GrandArchiveAbilityRestriction[],
  instruction: (raw: string, name?: string) => Instruction | null,
): GrandArchiveAbilityDefinition | undefined {
  const base = { id, text, ...(restrictions.length ? { restrictions } : {}) };
  const source = { kind: "source" } as const;
  const enter = {
    kind: "event",
    event: { name: "object-entered-field", subject: source },
  } as const;
  const turn = { kind: "this-turn" } as const;
  const music = { kind: "subtype", oneOf: ["HARMONY", "MELODY"] } as const;
  const performance = {
    name: "card-activated",
    actor: "controller",
    subject: { kind: "event-object", filter: music },
  } as const;
  const played: GrandArchiveCondition = {
    kind: "history",
    window: "this-turn",
    event: "card-activated",
    actor: "controller",
    filter: music,
    minimum: 1,
  };
  const rules = body.trim().replaceAll("’", "'");
  const discount = (
    filter: GrandArchiveCardFilter,
    count: number,
    amount: number,
  ): GrandArchiveEffect => ({
    kind: "rule-modification",
    mode: "modify-cost",
    action: "activate",
    activationKind: "card",
    subject: { kind: "player", player: "controller" },
    filter,
    costKind: "reserve",
    costOperation: "subtract",
    amount,
    occurrence: { count, window: "this-turn", actorScope: "same-player" },
    duration: turn,
  });
  if (
    rules ===
    "On Enter: The next three Harmony and/or Melody cards you activate this turn cost 2 less to activate. Until end of turn, you may activate Harmony and/or Melody cards from your memory."
  ) {
    return {
      ...base,
      kind: "triggered",
      trigger: enter,
      effect: {
        kind: "sequence",
        effects: [
          discount(music, 3, 2),
          {
            kind: "rule-modification",
            mode: "allow",
            action: "activate",
            activationKind: "card",
            subject: { kind: "player", player: "controller" },
            filter: music,
            fromZone: "memory",
            duration: turn,
          },
        ],
      },
    };
  }
  if (
    rules ===
    "Banish DisCorp Administrator Card: The next two DisCorp cards you activate this turn cost 1 less to activate."
  ) {
    return {
      ...base,
      kind: "activated",
      activation: "ability",
      cost: { kind: "banish-self" },
      effect: discount({ kind: "subtype", oneOf: ["DISCORP"] }, 2, 1),
    };
  }
  if (
    rules ===
    "On Enter: If Enthusiastic Concertgoers isn't a token, summon two token copies of Enthusiastic Concertgoers."
  ) {
    return {
      ...base,
      kind: "triggered",
      trigger: enter,
      interveningCondition: {
        kind: "subject-matches",
        subject: source,
        filter: { kind: "token", value: false },
      },
      effect: { kind: "summon", amount: 2, controller: "controller", copyOf: source },
    };
  }
  if (
    rules ===
    "At the beginning of your end phase and whenever you activate a Harmony or Melody card, you may put the top card of your deck into your graveyard."
  ) {
    return {
      ...base,
      kind: "triggered",
      trigger: {
        kind: "event",
        event: {
          anyOf: [{ name: "phase-begins", phase: "end", actor: "controller" }, performance],
        },
      },
      effect: {
        kind: "optional",
        player: "controller",
        allOrNothing: true,
        effect: { kind: "mill", player: "controller", amount: 1 },
      },
    };
  }
  if (
    rules ===
    "(4): Return Twirling Performer to your hand. This ability costs (3) less to activate as long as you've activated a Harmony or Melody card this turn."
  ) {
    return {
      ...base,
      kind: "activated",
      activation: "ability",
      cost: { kind: "pay-reserve", amount: 4 },
      costModifiers: [{ operation: "subtract", amount: 3, condition: played }],
      effect: { kind: "move", subject: source, destination: { zone: "hand" } },
    };
  }
  if (
    rules ===
    "(2), REST: Empower 1. This ability costs (2) less to activate if you've activated a Harmony or Melody card this turn."
  ) {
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
      costModifiers: [{ operation: "subtract", amount: 2, condition: played }],
      effect: { kind: "keyword-action", action: "empower", amount: 1 },
    };
  }
  if (
    rules ===
    "Whenever you activate a Harmony or Melody card, you may rest Libero Shredder. If you do, trigger each of Libero Shredder's on enter abilities."
  ) {
    return {
      ...base,
      kind: "triggered",
      trigger: { kind: "event", event: performance },
      effect: {
        kind: "optional",
        player: "controller",
        allOrNothing: true,
        effect: {
          kind: "sequence",
          effects: [
            { kind: "rest", subject: source, bindResultAs: "rested" },
            {
              kind: "conditional",
              condition: { kind: "effect-succeeded", binding: "rested" },
              then: {
                kind: "trigger-abilities",
                subject: source,
                triggerName: "on-enter",
                count: "each",
              },
            },
          ],
        },
      },
    };
  }
  if (
    rules ===
    "Whenever a Fractal object enters the field under your control, trigger each of Charon's on enter abilities."
  ) {
    return {
      ...base,
      kind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "object-entered-field",
          subject: {
            kind: "event-object",
            controller: "controller",
            filter: { kind: "subtype", oneOf: ["FRACTAL"] },
          },
        },
      },
      effect: {
        kind: "trigger-abilities",
        subject: source,
        triggerName: "on-enter",
        count: "each",
      },
    };
  }
  if (
    rules ===
      "You may activate an ally card from your hand with reserve cost 3 or less without paying its reserve cost." ||
    rules ===
      "Recover 1. Then you may activate an Elysian ally card from your hand or memory, ignoring its elemental requirements. (You still pay for its costs.)"
  ) {
    const free = rules.startsWith("You may");
    const selection: GrandArchiveEffect = {
      kind: "choose",
      selection: {
        id: "ally",
        kind: "choice",
        declared: "resolution",
        chooser: "controller",
        count: { kind: "up-to", amount: 1 },
        candidates: {
          kind: "card",
          zones: free ? ["hand"] : ["hand", "memory"],
          relationship: "zone-of",
          player: "controller",
          filter: {
            kind: "all",
            filters: [
              { kind: "type", oneOf: ["ALLY"] },
              free
                ? {
                    kind: "numeric",
                    comparison: {
                      left: {
                        kind: "property",
                        subject: { kind: "candidate" },
                        property: "reserve-cost",
                        basis: "base",
                      },
                      operator: "lte",
                      right: 3,
                    },
                  }
                : { kind: "subtype", oneOf: ["ELYSIAN"] },
            ],
          },
        },
      },
      effect: {
        kind: "activate-card",
        subject: { kind: "bound", binding: "ally" },
        ...(free ? { waiveReserveCost: true } : { ignoreElementRequirements: true }),
      },
    };
    return {
      ...base,
      kind: "card-resolution",
      effect: free
        ? selection
        : {
            kind: "sequence",
            effects: [{ kind: "recover", player: "controller", amount: 1 }, selection],
          },
    };
  }
  if (
    rules ===
    "Whenever you activate a Harmony or Melody card, cascade—\n1— Linked ally gets +1POWER until end of turn.\n2— Put a buff counter on linked ally.\n3— Sacrifice Glittering Penlight and draw a card into your memory.\n(This ability changes each cascade.)"
  ) {
    const linked = { kind: "linked-object" } as const;
    return {
      ...base,
      kind: "triggered",
      trigger: { kind: "event", event: performance },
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
            counts: [1],
            text: "Linked ally gets +1POWER until end of turn.",
            effect: {
              kind: "continuous",
              subjects: linked,
              affectedSet: "locked",
              duration: turn,
              layer: { layer: "E", modifies: "stat", sublayer: "modifier" },
              change: { kind: "numeric", property: "power", operation: "add", amount: 1 },
            },
          },
          {
            id: "cascade-2",
            counts: [2],
            text: "Put a buff counter on linked ally.",
            effect: { kind: "add-counter", subject: linked, counter: "buff", amount: 1 },
          },
          {
            id: "cascade-3",
            counts: [3],
            text: "Sacrifice Glittering Penlight and draw a card into your memory.",
            effect: {
              kind: "sequence",
              effects: [
                { kind: "sacrifice", subject: source },
                { kind: "draw", player: "controller", amount: 1, to: "memory" },
              ],
            },
          },
        ],
      },
    };
  }
  const cycle =
    /^Whenever you activate your second Harmony or Melody card each turn, choose one that hasn['’]t been chosen since the last time all modes have been chosen—\n(•[^]+)$/u.exec(
      body,
    );
  if (cycle) {
    const modal = instruction(`Choose one that hasn't been chosen—\n${cycle[1]}`, name);
    if (
      modal?.effect.kind === "select-modes" &&
      modal.effect.declared !== "resolution" &&
      modal.effect.trackChosenAs
    )
      return {
        ...base,
        kind: "triggered",
        trigger: {
          kind: "event",
          event: {
            name: "card-activated",
            actor: "controller",
            subject: {
              kind: "event-object",
              filter: { kind: "subtype", oneOf: ["HARMONY", "MELODY"] },
            },
            occurrence: { count: 2, window: "this-turn" },
          },
        },
        effect: { ...modal.effect, resetAfterAllChosen: true },
      };
  }
  const singText = body.replace(
    / \(You may copy a Song card from your Song deck and activate that copy\. If you do, turn the copied card face up if it['’]s face down\.\)$/u,
    "",
  );
  if (singText === "Casella sings.") return { ...base, kind: "card-resolution", effect: sing() };
  if (singText === "On Enter: Casella sings.")
    return {
      ...base,
      kind: "triggered",
      trigger: {
        kind: "event",
        event: { name: "object-entered-field", subject: { kind: "source" } },
      },
      effect: sing(),
    };
  if (singText === "If you control an ally named Forese, Fervid Cantor, Casella sings.")
    return {
      ...base,
      kind: "card-resolution",
      effect: {
        kind: "conditional",
        condition: {
          kind: "compare",
          comparison: {
            left: {
              kind: "count",
              collection: {
                zones: ["field"],
                player: "controller",
                filter: {
                  kind: "all",
                  filters: [
                    { kind: "type", oneOf: ["ALLY"] },
                    { kind: "name", value: "Forese, Fervid Cantor" },
                  ],
                },
              },
            },
            operator: "gte",
            right: 1,
          },
        },
        then: sing(),
      },
    };
  if (
    body === "(3), Banish a non-Spirit champion card from Casella's inner lineage: Casella sings."
  )
    return {
      ...base,
      kind: "activated",
      activation: "ability",
      cost: {
        kind: "all",
        costs: [
          { kind: "pay-reserve", amount: 3 },
          {
            kind: "select-and-move",
            player: "controller",
            from: "inner-lineage",
            to: "banishment",
            count: { kind: "exactly", amount: 1 },
            relationship: "lineage-of",
            host: { kind: "source" },
            filter: {
              kind: "all",
              filters: [
                { kind: "type", oneOf: ["CHAMPION"] },
                { kind: "not", filter: { kind: "subtype", oneOf: ["SPIRIT"] } },
              ],
            },
          },
        ],
      },
      effect: sing(),
    };
  if (body === "(2), Banish this card from hand: Empower 1 and draw a card into your memory.")
    return {
      ...base,
      kind: "activated",
      activation: "ability",
      functionalZones: ["hand"],
      cost: {
        kind: "all",
        costs: [
          { kind: "pay-reserve", amount: 2 },
          { kind: "move-self", from: "hand", to: "banishment" },
        ],
      },
      effect: {
        kind: "sequence",
        effects: [
          { kind: "keyword-action", action: "empower", amount: 1 },
          { kind: "draw", player: "controller", amount: 1, to: "memory" },
        ],
      },
    };
  if (body === "Return up to one target ally you control to its owner's hand.")
    return {
      ...base,
      kind: "card-resolution",
      targets: [
        {
          id: "ally",
          kind: "target",
          declared: "announcement",
          chooser: "controller",
          count: { kind: "up-to", amount: 1 },
          unique: true,
          candidates: {
            kind: "object",
            zones: ["field"],
            relationship: "controlled-by",
            player: "controller",
            filter: { kind: "type", oneOf: ["ALLY"] },
          },
        },
      ],
      effect: {
        kind: "move",
        subject: { kind: "bound", binding: "ally" },
        destination: { zone: "hand" },
      },
    };
  if (body === "This card costs 2 less to activate for each face up card in your Song deck.")
    return {
      ...base,
      kind: "static",
      staticKind: "effects",
      effects: [
        {
          kind: "rule-modification",
          mode: "modify-cost",
          action: "activate",
          subject: { kind: "source" },
          costKind: "reserve",
          costOperation: "subtract",
          amount: { kind: "calculate", operator: "multiply", operands: [2, faceUpSongs] },
          duration: { kind: "while-source-in-functional-zone" },
        },
      ],
    };
  if (
    body ===
    "For each arcane element card in your banishment, put four aria counters on your champion. Then Casella sings four times."
  )
    return {
      ...base,
      kind: "card-resolution",
      effect: {
        kind: "sequence",
        effects: [
          {
            kind: "add-counter",
            subject: { kind: "champion", player: "controller" },
            counter: "aria",
            amount: { kind: "calculate", operator: "multiply", operands: [4, banishedArcane] },
          },
          sing(),
          sing(),
          sing(),
          sing(),
        ],
      },
    };
  if (
    body ===
    "Inherited Effect — If you would empower an amount, you may put that many aria counters on Casella instead."
  )
    return {
      ...base,
      kind: "static",
      staticKind: "effects",
      functionalZones: ["inner-lineage"],
      executionSource: "lineage-host",
      label: { name: "Inherited Effect" },
      effects: [
        {
          kind: "replacement",
          optionalFor: "controller",
          duration: { kind: "while-source-in-functional-zone" },
          event: { name: "keyword-action-performed", actor: "controller", action: "empower" },
          operation: {
            kind: "replace-with",
            effect: {
              kind: "add-counter",
              subject: { kind: "ability-bearer" },
              counter: "aria",
              amount: { kind: "event-amount" },
            },
          },
        },
      ],
    };
  if (
    body ===
    "On Enter: Empower 2. Then if there are five or more aria counters on Casella, draw a card."
  )
    return {
      ...base,
      kind: "triggered",
      trigger: {
        kind: "event",
        event: { name: "object-entered-field", subject: { kind: "source" } },
      },
      effect: {
        kind: "sequence",
        effects: [
          { kind: "keyword-action", action: "empower", amount: 2 },
          {
            kind: "conditional",
            condition: {
              kind: "compare",
              comparison: {
                left: { kind: "counter-count", subject: { kind: "source" }, counter: "aria" },
                operator: "gte",
                right: 5,
              },
            },
            then: { kind: "draw", player: "controller", amount: 1 },
          },
        ],
      },
    };
  const ballad =
    /^Harmonize — If you['’]ve activated a Melody card this turn, deal 2\+Y damage to each champion you don['’]t control, where Y is the amount of fire element cards in your graveyard\.$/u.test(
      body,
    );
  if (
    ballad ||
    /^Harmonize — If you['’]ve activated a Melody card this turn, empower 2\. \(The next Spell card you activate this turn activates and resolves as if your champion got \+2 level\.\)$/u.test(
      body,
    )
  )
    return {
      ...base,
      kind: "card-resolution",
      effect: {
        kind: "conditional",
        condition: {
          kind: "history",
          window: "this-turn",
          event: "card-activated",
          actor: "controller",
          filter: { kind: "subtype", oneOf: ["MELODY"] },
          minimum: 1,
        },
        then: ballad
          ? {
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
              // Count after the preceding paragraph's discard.
              amount: {
                kind: "calculate",
                operator: "add",
                operands: [
                  2,
                  {
                    kind: "count",
                    collection: {
                      zones: ["graveyard"],
                      player: "controller",
                      filter: { kind: "element", oneOf: ["FIRE"] },
                    },
                  },
                ],
              },
            }
          : { kind: "keyword-action", action: "empower", amount: 2 },
      },
    };

  if (
    body ===
    "Deal 3 damage to target unit X times, where X is the amount of face up Song cards in your Song deck."
  ) {
    const target = instruction("Deal 3 damage to target unit.", name);
    if (target?.effect.kind === "deal-damage")
      return {
        ...base,
        kind: "card-resolution",
        targets: target.targets,
        effect: { kind: "repeat", count: faceUpSongs, effect: target.effect },
      };
  }
  if (
    body ===
    "Draw X cards, then discard X cards, where X is the amount of face up Song cards in your Song deck."
  )
    return {
      ...base,
      kind: "card-resolution",
      effect: {
        kind: "sequence",
        effects: [
          { kind: "draw", player: "controller", amount: faceUpSongs },
          {
            kind: "discard",
            player: "controller",
            selection: {
              id: "discarded-card",
              kind: "choice",
              declared: "resolution",
              chooser: "controller",
              count: { kind: "exactly", amount: faceUpSongs },
              candidates: {
                kind: "card",
                zones: ["hand"],
                relationship: "zone-of",
                player: "controller",
              },
            },
          },
        ],
      },
    };
  if (
    body ===
    "Amped Bandmate gets +XPOWER, where X is the amount of face up Song cards in your Song deck."
  )
    return {
      ...base,
      kind: "static",
      staticKind: "effects",
      effects: [
        {
          kind: "continuous",
          subjects: { kind: "source" },
          affectedSet: "dynamic",
          duration: { kind: "while-source-in-functional-zone" },
          layer: { layer: "E", modifies: "stat", sublayer: "modifier" },
          change: { kind: "numeric", property: "power", operation: "add", amount: faceUpSongs },
        },
      ],
    };
  if (
    body ===
    "As long as there are four or more face up cards in your Song deck, Shockbreaker Escort gets +3POWER and has vigor."
  )
    return {
      ...base,
      kind: "static",
      staticKind: "effects",
      condition: finale,
      effects: [
        {
          kind: "continuous",
          subjects: { kind: "source" },
          affectedSet: "dynamic",
          duration: { kind: "while-source-in-functional-zone" },
          layer: { layer: "E", modifies: "stat", sublayer: "modifier" },
          change: { kind: "numeric", property: "power", operation: "add", amount: 3 },
        },
        {
          kind: "continuous",
          subjects: { kind: "source" },
          affectedSet: "dynamic",
          duration: { kind: "while-source-in-functional-zone" },
          layer: { layer: "D", modifies: "ability" },
          change: { kind: "grant-keyword", keyword: { name: "vigor" } },
        },
      ],
    };
  if (
    body ===
    "Whenever you activate an unlockable Song card, if that card's aria cost is greater than the amount of buff counters on Kizuna AI, put a buff counter on Kizuna AI."
  )
    return {
      ...base,
      kind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "card-activated",
          actor: "controller",
          subject: {
            kind: "event-object",
            filter: {
              kind: "all",
              filters: [
                { kind: "supertype", oneOf: ["UNLOCKABLE"] },
                { kind: "subtype", oneOf: ["SONG"] },
              ],
            },
          },
        },
      },
      interveningCondition: {
        kind: "compare",
        comparison: {
          left: {
            kind: "property",
            subject: { kind: "event-subject" },
            property: "aria-cost",
            basis: "base",
          },
          operator: "gt",
          right: { kind: "counter-count", subject: { kind: "source" }, counter: "buff" },
        },
      },
      effect: { kind: "add-counter", subject: { kind: "source" }, counter: "buff", amount: 1 },
    };
  if (
    body ===
    "(4), Banish Half Angel's Echo: Draw a card into your memory. This ability costs (1) less to activate for each face up card in your Song deck."
  )
    return {
      ...base,
      kind: "activated",
      activation: "ability",
      cost: { kind: "all", costs: [{ kind: "pay-reserve", amount: 4 }, { kind: "banish-self" }] },
      costModifiers: [{ operation: "subtract", amount: faceUpSongs }],
      effect: { kind: "draw", player: "controller", amount: 1, to: "memory" },
    };
  if (
    body ===
    "Banish Coruscant IEM: Deal 3 damage to your champion. Casella sings. Activate this ability only if there are one or more face up fire element cards in your Song deck."
  )
    return {
      ...base,
      kind: "activated",
      activation: "ability",
      cost: { kind: "banish-self" },
      condition: {
        kind: "collection-exists",
        collection: {
          zones: ["song-deck"],
          player: "controller",
          filter: {
            kind: "all",
            filters: [
              { kind: "element", oneOf: ["FIRE"] },
              { kind: "facing", value: "face-up" },
            ],
          },
        },
      },
      effect: {
        kind: "sequence",
        effects: [
          {
            kind: "deal-damage",
            source: { kind: "source" },
            recipient: { kind: "champion", player: "controller" },
            amount: 3,
          },
          sing(),
        ],
      },
    };
  if (
    body ===
    "Prevent the next 2+X damage that would be dealt to your champion this turn, where X is the amount of aria counters on your champion. X is capped at 4."
  )
    return {
      ...base,
      kind: "card-resolution",
      effect: {
        kind: "replacement",
        event: {
          name: "damage-dealt",
          recipient: {
            kind: "event-object",
            controller: "controller",
            filter: { kind: "type", oneOf: ["CHAMPION"] },
          },
        },
        operation: { kind: "prevent" },
        duration: { kind: "this-turn" },
        capacity: {
          scope: "replacement-instance",
          amount: {
            kind: "calculate",
            operator: "add",
            operands: [
              2,
              {
                kind: "calculate",
                operator: "minimum",
                operands: [
                  4,
                  {
                    kind: "counter-count",
                    subject: { kind: "champion", player: "controller" },
                    counter: "aria",
                  },
                ],
              },
            ],
          },
        },
      },
    };
  if (
    body ===
    "Finale — If there are four or more face up cards in your Song deck, each ally you control gets +XPOWER until end of turn, where X is the amount of arcane element cards in your banishment. X is capped at 6."
  ) {
    return {
      ...base,
      kind: "card-resolution",
      effect: {
        kind: "conditional",
        condition: finale,
        then: {
          kind: "continuous",
          subjects: {
            kind: "each",
            collection: {
              zones: ["field"],
              player: "controller",
              filter: { kind: "type", oneOf: ["ALLY"] },
            },
          },
          affectedSet: "locked",
          duration: { kind: "this-turn" },
          layer: { layer: "E", modifies: "stat", sublayer: "modifier" },
          change: {
            kind: "numeric",
            property: "power",
            operation: "add",
            amount: { kind: "calculate", operator: "minimum", operands: [6, banishedArcane] },
          },
        },
      },
    };
  }
  if (body === "Prevent the next 3 damage that would be dealt to up to one target ally this turn.")
    return {
      ...base,
      kind: "card-resolution",
      targets: [
        {
          id: "protected-ally",
          kind: "target",
          declared: "announcement",
          chooser: "controller",
          count: { kind: "up-to", amount: 1 },
          unique: true,
          candidates: {
            kind: "object",
            zones: ["field"],
            filter: { kind: "type", oneOf: ["ALLY"] },
          },
        },
      ],
      effect: {
        kind: "conditional",
        condition: { kind: "collection-exists", collection: { binding: "protected-ally" } },
        then: {
          kind: "replacement",
          event: {
            name: "damage-dealt",
            recipient: { kind: "bound-object", binding: "protected-ally" },
          },
          operation: { kind: "prevent" },
          duration: { kind: "this-turn" },
          capacity: { scope: "replacement-instance", amount: 3 },
        },
      },
    };
  if (
    body ===
    "Up to one target opponent chooses a Food item you control and gains control of it. If they do, you draw a card into your memory."
  ) {
    const food: GrandArchiveCardFilter = {
      kind: "all",
      filters: [
        { kind: "type", oneOf: ["ITEM"] },
        { kind: "subtype", oneOf: ["FOOD"] },
      ],
    };
    return {
      ...base,
      kind: "card-resolution",
      targets: [
        {
          id: "diner",
          kind: "target",
          declared: "announcement",
          chooser: "controller",
          count: { kind: "up-to", amount: 1 },
          unique: true,
          candidates: { kind: "player", players: ["opponent"] },
        },
      ],
      effect: {
        kind: "conditional",
        condition: { kind: "controls", player: "controller", filter: food },
        then: {
          kind: "for-each-player",
          players: { binding: "diner" },
          bindEachAs: "guest",
          effect: {
            kind: "choose",
            selection: {
              id: "dessert",
              kind: "choice",
              declared: "resolution",
              chooser: { binding: "guest" },
              count: { kind: "exactly", amount: 1 },
              candidates: {
                kind: "object",
                zones: ["field"],
                relationship: "controlled-by",
                player: "controller",
                filter: food,
              },
            },
            effect: {
              kind: "sequence",
              effects: [
                {
                  kind: "change-control",
                  subject: { kind: "bound", binding: "dessert" },
                  controller: { binding: "guest" },
                },
                {
                  kind: "conditional",
                  condition: {
                    kind: "controls-subject",
                    player: { binding: "guest" },
                    subject: { kind: "bound", binding: "dessert" },
                  },
                  then: { kind: "draw", player: "controller", amount: 1, to: "memory" },
                },
              ],
            },
          },
        },
      },
    };
  }
  if (
    body ===
    "Casella sings. For each aria counter removed from your champion to pay for that card's activation, choose an ally and put a buff counter on it."
  )
    return {
      ...base,
      kind: "card-resolution",
      effect: {
        kind: "sequence",
        effects: [
          sing(),
          {
            kind: "repeat",
            count: {
              kind: "event-total",
              metric: "event-amount",
              window: "this-resolution",
              event: {
                name: "counter-removed",
                actor: "controller",
                counter: "aria",
                asPayment: true,
                subject: {
                  kind: "event-object",
                  controller: "controller",
                  filter: { kind: "type", oneOf: ["CHAMPION"] },
                },
              },
            },
            effect: {
              kind: "choose",
              selection: {
                id: "vivace-ally",
                kind: "choice",
                declared: "resolution",
                chooser: "controller",
                count: { kind: "exactly", amount: 1 },
                candidates: {
                  kind: "object",
                  zones: ["field"],
                  filter: { kind: "type", oneOf: ["ALLY"] },
                },
              },
              effect: {
                kind: "add-counter",
                subject: { kind: "bound", binding: "vivace-ally" },
                counter: "buff",
                amount: 1,
              },
            },
          },
        ],
      },
    };
  if (
    body ===
    "Banish Angelic Barrette: Each opponent draws a card into their memory. Then if two or more opponents drew a card this way, Casella sings."
  )
    return {
      ...base,
      kind: "activated",
      activation: "ability",
      cost: { kind: "banish-self" },
      effect: {
        kind: "sequence",
        effects: [
          { kind: "draw", player: "each-opponent", amount: 1, to: "memory" },
          {
            kind: "conditional",
            condition: {
              kind: "history",
              window: "this-resolution",
              event: "card-drawn",
              actor: "opponent",
              minimum: 2,
            },
            then: sing(),
          },
        ],
      },
    };
  if (
    body ===
    "As long as it's not your turn and an ally you controlled died this turn, you may pay (3) to activate this card from your material deck at fast speed."
  ) {
    const condition: GrandArchiveCondition = {
      kind: "all",
      conditions: [
        { kind: "not", condition: { kind: "turn-player", player: "controller" } },
        {
          kind: "history",
          event: "object-died",
          window: "this-turn",
          subjectController: "controller",
          filter: { kind: "type", oneOf: ["ALLY"] },
          minimum: 1,
        },
      ],
    };
    return {
      ...base,
      kind: "static",
      staticKind: "effects",
      functionalZones: ["material-deck"],
      condition,
      effects: [
        {
          kind: "rule-modification",
          mode: "allow",
          action: "activate",
          fromZone: "material-deck",
          subject: { kind: "source" },
          cost: { kind: "pay-reserve", amount: 3 },
          duration: { kind: "while-source-in-functional-zone" },
        },
        {
          kind: "rule-modification",
          mode: "allow",
          action: "activate-fast",
          fromZone: "material-deck",
          subject: { kind: "source" },
          duration: { kind: "while-source-in-functional-zone" },
        },
      ],
    };
  }
  if (body === "Banish Electra: Choose one—\n• Draw a card into your memory.\n• Casella sings.")
    return {
      ...base,
      kind: "activated",
      activation: "ability",
      cost: { kind: "banish-self" },
      effect: {
        kind: "select-modes",
        choose: { kind: "exactly", amount: 1 },
        modes: [
          {
            id: "draw",
            text: "Draw a card into your memory.",
            effect: { kind: "draw", amount: 1, player: "controller", to: "memory" },
          },
          { id: "sing", text: "Casella sings.", effect: sing() },
        ],
      },
    };
  if (
    body ===
    "Until the beginning of your next turn, champion cards can't leave your opponents' material decks unless by being materialized. Also until the beginning of your next turn, champion cards your opponents materialize cost 1 more to materialize."
  )
    return {
      ...base,
      kind: "card-resolution",
      effect: {
        kind: "sequence",
        effects: [
          {
            kind: "rule-modification",
            mode: "forbid",
            action: "move",
            fromZone: "material-deck",
            exceptMaterialization: true,
            subject: { kind: "player", player: "each-opponent" },
            filter: { kind: "type", oneOf: ["CHAMPION"] },
            duration: { kind: "until-start-of-turn", whose: "controller" },
          },
          {
            kind: "rule-modification",
            mode: "modify-cost",
            action: "materialize",
            costKind: "memory",
            costOperation: "add",
            amount: 1,
            subject: { kind: "player", player: "each-opponent" },
            filter: { kind: "type", oneOf: ["CHAMPION"] },
            duration: { kind: "until-start-of-turn", whose: "controller" },
          },
        ],
      },
    };
  if (
    body ===
    "Whenever one or more aria counters are removed from your champion, deal 1+X damage to target champion you don't control, where X is the amount of counters removed this way."
  )
    return {
      ...base,
      kind: "triggered",
      trigger: {
        kind: "event",
        cardinality: "one-or-more",
        event: {
          name: "counter-removed",
          counter: "aria",
          subject: {
            kind: "event-object",
            controller: "controller",
            filter: { kind: "type", oneOf: ["CHAMPION"] },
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
        source: { kind: "source" },
        recipient: { kind: "bound", binding: "target-1" },
        amount: { kind: "calculate", operator: "add", operands: [1, { kind: "event-amount" }] },
      },
    };
  const paragraphs = body.split("\n\n");
  const premiere = paragraphs.length === 2 && songReminder(paragraphs[0]!) ? paragraphs[1]! : body;
  if (premiere.startsWith("On Premiere: ")) {
    const ability = premiere
      .slice("On Premiere: ".length)
      .replace(
        / \(Trigger this ability when you activate "[^"]+" for the first time each game\.\)$/u,
        "",
      );
    const onPremiere = {
      ...base,
      kind: "triggered" as const,
      functionalZones: ["effects-stack"] as const,
      trigger: {
        kind: "event" as const,
        event: {
          name: "card-activated" as const,
          actor: "controller" as const,
          subject: { kind: "source" as const },
          byName: { name, first: true as const },
        },
      },
    };
    if (
      ability ===
      "Banish up to three cards from your memory. For each card banished this way, draw a card."
    )
      return {
        ...onPremiere,
        effect: {
          kind: "sequence",
          effects: [
            {
              kind: "banish",
              player: "controller",
              selection: {
                id: "banished-memory",
                kind: "choice",
                declared: "resolution",
                chooser: "controller",
                count: { kind: "up-to", amount: 3 },
                candidates: {
                  kind: "card",
                  zones: ["memory"],
                  relationship: "zone-of",
                  player: "controller",
                },
              },
              bindResultAs: "banished",
            },
            {
              kind: "draw",
              player: "controller",
              amount: { kind: "binding-count", binding: "banished" },
            },
          ],
        },
      };
    if (
      ability ===
      "As a Spell, return up to one target regalia object you don't control with memory cost 1 or less to its owner's material deck. If an object with memory cost 1 was returned this way, its controller draws a card into their memory."
    ) {
      const move: GrandArchiveEffect = {
        kind: "move",
        subject: { kind: "bound", binding: "regalia" },
        from: "field",
        destination: { zone: "material-deck" },
        bindResultAs: "returned",
      };
      return {
        ...onPremiere,
        resolutionAs: "spell",
        targets: [
          {
            id: "regalia",
            kind: "target",
            declared: "announcement",
            chooser: "controller",
            count: { kind: "up-to", amount: 1 },
            unique: true,
            candidates: {
              kind: "object",
              zones: ["field"],
              relationship: "controlled-by",
              player: "opponent",
              filter: {
                kind: "all",
                filters: [
                  { kind: "supertype", oneOf: ["REGALIA"] },
                  {
                    kind: "numeric",
                    comparison: {
                      left: {
                        kind: "property",
                        subject: { kind: "candidate" },
                        property: "memory-cost",
                        basis: "base",
                      },
                      operator: "lte",
                      right: 1,
                    },
                  },
                ],
              },
            },
          },
        ],
        // Capture the controller before the Regalia reverts to its owner in a private deck.
        effect: {
          kind: "for-each-player",
          players: { controllerOf: "regalia" },
          bindEachAs: "former-controller",
          effect: {
            kind: "conditional",
            condition: {
              kind: "compare",
              comparison: {
                left: {
                  kind: "property",
                  subject: { kind: "bound", binding: "regalia" },
                  property: "memory-cost",
                  basis: "base",
                },
                operator: "eq",
                right: 1,
              },
            },
            then: {
              kind: "sequence",
              effects: [
                move,
                {
                  kind: "conditional",
                  condition: {
                    kind: "collection-exists",
                    collection: { binding: "returned", zones: ["material-deck"] },
                  },
                  then: {
                    kind: "draw",
                    player: { binding: "former-controller" },
                    amount: 1,
                    to: "memory",
                  },
                },
              ],
            },
            else: move,
          },
        },
      };
    }
    if (
      ability ===
      "For each non-exalted element, put a buff counter on up to one ally of that element."
    ) {
      // Choices occur on resolution, independently for each matching element.
      const perElement = GRAND_ARCHIVE_ELEMENTS.filter((element) => element !== "EXALTED").map(
        (element): GrandArchiveEffect => {
          const binding = `ally-${element.toLowerCase()}`;
          const filter: GrandArchiveCardFilter = {
            kind: "all",
            filters: [
              { kind: "type", oneOf: ["ALLY"] },
              { kind: "element", oneOf: [element] },
            ],
          };
          return {
            kind: "conditional",
            condition: { kind: "collection-exists", collection: { zones: ["field"], filter } },
            then: {
              kind: "choose",
              selection: {
                id: binding,
                kind: "choice",
                declared: "resolution",
                chooser: "controller",
                count: { kind: "up-to", amount: 1 },
                candidates: { kind: "object", zones: ["field"], filter },
              },
              effect: {
                kind: "add-counter",
                subject: { kind: "bound", binding },
                counter: "buff",
                amount: 1,
              },
            },
          };
        },
      );
      return {
        ...onPremiere,
        effect: {
          kind: "sequence",
          effects: [perElement[0]!, perElement[1]!, ...perElement.slice(2)],
        },
      };
    }
    // Match only the supported instructions. Never let a partial parser swallow a second sentence.
    if (
      [
        "Empower 2.",
        "Draw a card, then discard a card.",
        "The next ally card you activate this turn costs (2) less to activate.",
        "Banish up to two target cards from a single graveyard.",
      ].includes(ability)
    ) {
      const compiled = instruction(ability, name);
      if (compiled) return { ...onPremiere, ...compiled };
    }
  }
  if (
    /^If your influence is seven or less, scavenge 7 for an ally card\. \(A player['’]s influence is equal to the total amount of cards in their hand and memory\.\)$/u.test(
      body,
    )
  ) {
    const compiled = instruction(
      "If your influence is seven or less, scavenge 7 for an ally card.",
      name,
    );
    if (compiled) return { ...base, kind: "card-resolution", ...compiled };
  }
  if (
    body ===
    `Deal 2+X damage to target champion, where X is the amount of times you've activated a card named ${name} this game. X is capped at 3.`
  ) {
    const target = instruction("Deal 2 damage to target champion.", name);
    if (target?.effect.kind === "deal-damage")
      return {
        ...base,
        kind: "card-resolution",
        targets: target.targets,
        effect: {
          ...target.effect,
          amount: {
            kind: "calculate",
            operator: "add",
            operands: [
              2,
              {
                kind: "calculate",
                operator: "minimum",
                operands: [
                  3,
                  {
                    kind: "event-total",
                    metric: "event-count",
                    window: "game",
                    event: { name: "card-activated", actor: "controller", byName: { name } },
                  },
                ],
              },
            ],
          },
        },
      };
  }
  if (body === "Finale — If there are four or more face up cards in your Song deck, recover 4.")
    return {
      ...base,
      kind: "card-resolution",
      effect: {
        kind: "conditional",
        condition: finale,
        then: { kind: "recover", player: "controller", amount: 4 },
      },
    };
  return undefined;
}
