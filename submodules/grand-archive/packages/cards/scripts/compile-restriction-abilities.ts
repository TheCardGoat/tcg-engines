import type {
  GrandArchiveAbilityDefinition,
  GrandArchiveAbilityRestriction,
  GrandArchiveCardFilter,
  GrandArchiveEffect,
  GrandArchiveRelativePlayer,
  GrandArchiveTargetDeclaration,
} from "@tcg/grand-archive-types";

const source = { kind: "source" } as const;
const enter = { kind: "event", event: { name: "object-entered-field", subject: source } } as const;
const control = { kind: "player", player: "controller" } as const;
const champion = { kind: "champion", player: "controller" } as const;
const active = { kind: "while-source-in-functional-zone" } as const;
const turn = { kind: "this-turn" } as const;
const action = { kind: "type", oneOf: ["ACTION"] } as const;
const opponent: GrandArchiveTargetDeclaration = {
  kind: "target",
  id: "target-opponent",
  declared: "announcement",
  chooser: "controller",
  unique: true,
  count: { kind: "exactly", amount: 1 },
  candidates: { kind: "player", players: "each-opponent" },
};
const basicChampion: GrandArchiveCardFilter = {
  kind: "all",
  filters: [
    { kind: "type", oneOf: ["CHAMPION"] },
    { kind: "element-category", value: "basic" },
  ],
};
function reduceRecollection(player: GrandArchiveRelativePlayer): GrandArchiveEffect {
  return {
    kind: "rule-modification",
    mode: "modify-limit",
    action: "recollect",
    subject: { kind: "player", player },
    costOperation: "subtract",
    amount: 2,
    duration: { kind: "until-end-of-next-phase", phase: "recollection", whose: player },
  };
}

/** Restrictions on activation, field abilities, and the next Recollection Phase. */
export function compileRestrictionAbility(
  id: GrandArchiveAbilityDefinition["id"],
  text: string,
  body: string,
  restrictions: readonly GrandArchiveAbilityRestriction[],
): GrandArchiveAbilityDefinition | undefined {
  const base = { id, text, ...(restrictions.length ? { restrictions } : {}) };
  const passive = { ...base, kind: "static", staticKind: "effects" } as const;
  const resolution = { ...base, kind: "card-resolution" } as const;
  const rules = body.trim().replaceAll("’", "'");
  if (
    rules ===
    "You may ignore this card's elemental requirements as you activate it. As an additional cost to activate this card this way, banish a neos element card from your hand."
  )
    return {
      ...passive,
      effects: [
        {
          kind: "rule-modification",
          mode: "allow",
          action: "ignore-element-requirement",
          activationKind: "card",
          subject: source,
          cost: {
            kind: "select-and-move",
            player: "controller",
            from: "hand",
            to: "banishment",
            count: { kind: "exactly", amount: 1 },
            filter: { kind: "element", oneOf: ["NEOS"] },
          },
          duration: active,
        },
      ],
    };
  if (rules === "Activate this card only if you haven't activated an action card this turn.")
    return {
      ...passive,
      effects: [
        {
          kind: "rule-modification",
          mode: "require",
          action: "activate",
          subject: source,
          duration: active,
          condition: {
            kind: "not",
            condition: {
              kind: "history",
              window: "this-turn",
              event: "card-activated",
              actor: "controller",
              filter: action,
              minimum: 1,
            },
          },
        },
      ],
    };
  if (
    rules ===
    "Your champion gets +4 level until end of turn. Until end of turn, you can't activate action cards."
  )
    return {
      ...resolution,
      effect: {
        kind: "sequence",
        effects: [
          {
            kind: "continuous",
            subjects: champion,
            affectedSet: "locked",
            duration: turn,
            layer: { layer: "E", modifies: "stat", sublayer: "modifier" },
            change: { kind: "numeric", property: "level", operation: "add", amount: 4 },
          },
          {
            kind: "rule-modification",
            mode: "forbid",
            action: "activate",
            activationKind: "card",
            subject: control,
            filter: action,
            duration: turn,
          },
        ],
      },
    };
  if (
    rules ===
    "Activated abilities of other regalia objects without divine relic cost (3) more to activate."
  )
    return {
      ...passive,
      effects: [
        {
          kind: "rule-modification",
          mode: "modify-cost",
          action: "activate",
          activationKind: "ability",
          subject: { kind: "player", player: "each-player" },
          filter: {
            kind: "all",
            filters: [
              { kind: "supertype", oneOf: ["REGALIA"] },
              { kind: "not-source" },
              { kind: "not", filter: { kind: "has-keyword", keyword: "divine-relic" } },
            ],
          },
          costKind: "reserve",
          costOperation: "add",
          amount: 3,
          duration: active,
        },
      ],
    };
  const recollect =
    /^(On Champion Hit: The hit|Target) opponent recollects two less cards during the resolution of their next recollection phase\. \(They choose which cards to recollect\.\)$/u.exec(
      rules,
    );
  if (recollect) {
    if (recollect[1] === "Target")
      return {
        ...resolution,
        targets: [opponent],
        effect: reduceRecollection({ binding: opponent.id }),
      };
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
      effect: reduceRecollection("event-recipient-controller"),
    };
  }
  if (
    rules ===
    "On Enter: If your champion's lineage has no basic element champion cards in it, put a buff counter on Ciacco."
  )
    return {
      ...base,
      kind: "triggered",
      trigger: enter,
      effect: {
        kind: "conditional",
        // Lineage includes the champion on top and the cards in the inner lineage.
        condition: {
          kind: "not",
          condition: {
            kind: "any",
            conditions: [
              { kind: "subject-matches", subject: champion, filter: basicChampion },
              {
                kind: "collection-exists",
                collection: {
                  zones: ["inner-lineage"],
                  host: champion,
                  relationship: "lineage-of",
                  filter: basicChampion,
                },
              },
            ],
          },
        },
        then: { kind: "add-counter", subject: source, counter: "buff", amount: 1 },
      },
    };
  if (rules === "Powercell objects you control lose all activated abilities.")
    return {
      ...passive,
      effects: [
        {
          kind: "continuous",
          subjects: {
            kind: "each",
            collection: {
              player: "controller",
              zones: ["field"],
              filter: { kind: "subtype", oneOf: ["POWERCELL"] },
            },
          },
          duration: active,
          affectedSet: "dynamic",
          layer: { layer: "D", modifies: "ability" },
          change: { kind: "remove-abilities", filter: { abilityKinds: ["activated"] } },
        },
      ],
    };
  if (
    rules ===
    "On Enter: Summon two Powercell tokens. If you control an ally named Sordelle, Unmoored Exception, draw a card into your memory."
  )
    return {
      ...base,
      kind: "triggered",
      trigger: enter,
      effect: {
        kind: "sequence",
        effects: [
          { kind: "summon", object: "Powercell", controller: "controller", amount: 2 },
          {
            kind: "conditional",
            condition: {
              kind: "controls",
              player: "controller",
              filter: {
                kind: "all",
                filters: [
                  { kind: "type", oneOf: ["ALLY"] },
                  { kind: "name", value: "Sordelle, Unmoored Exception" },
                ],
              },
            },
            then: { kind: "draw", amount: 1, player: "controller", to: "memory" },
          },
        ],
      },
    };
  return undefined;
}
