import type {
  CardInstance,
  GameState,
  ActivatedAbilityOption,
  TriggeredAbilityOption,
  PendingTrigger,
  TargetRef,
  AbilityId,
  PlayerId,
  Battlefield,
} from "./types.ts";
import {
  attachments,
  board,
  definition,
  keyword,
  rulesTextInstances,
  conditionMet,
  withQueryIndex,
  withUnitedRepeat,
} from "./queries.ts";
import type { ActivatedAbility, Trigger, TriggerEvent } from "@tcg/riftbound-types";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";

export function battlefieldAbilityUsage(
  field: Battlefield,
  option: ActivatedAbilityOption,
): string {
  return `${field.id}:${option.usageId ?? option.id}`;
}
export function battlefieldActivatedAbilities(
  state: GameState,
  player: PlayerId,
  field: Battlefield,
): ActivatedAbilityOption[] {
  return (getGameplayCard(field.cardId).behavior?.activated ?? [])
    .flatMap((ability, index) =>
      activationCostOptions(index, withUnitedRepeat(state, player, ability)),
    )
    .filter(
      (option) =>
        (option.ability.battlefieldAccess === "anyPlayer" || field.controller === player) &&
        conditionMet(state, option.ability.condition, player, undefined, field.id) &&
        (!option.ability.oncePerTurn ||
          !state.players[player].battlefieldAbilitiesUsed?.includes(
            battlefieldAbilityUsage(field, option),
          )),
    );
}

/** Keep an ability's default payment id stable while exposing alternative payments. */
export function activationCostOptions(
  id: AbilityId,
  ability: ActivatedAbility,
): ActivatedAbilityOption[] {
  if (!ability.alternativeCosts?.length) return [{ id, ability }];
  const { alternativeCosts, ...base } = ability;
  return [
    { id, ability: base },
    ...alternativeCosts.map((cost, index) => ({
      id: `${id}:cost:${index}`,
      usageId: id,
      ability: { ...base, cost: cost.cost, cardCosts: cost.cardCosts ?? [] },
    })),
  ];
}

/** Evaluate active exhaust-ability grants once each in timestamp order (478.2, 482). */
export function activatedAbilities(state: GameState, card: CardInstance): ActivatedAbilityOption[] {
  if (!["board", "legend"].includes(card.zone)) return [];
  const available = (source: CardInstance, includeDependent = false): ActivatedAbilityOption[] =>
    [
      ...(source.attachedTo ? [] : (source.grantedActivated ?? [])).map((ability, index) => ({
        id: `temporary:${index}`,
        ability,
      })),
      ...(source.zone === "board" && definition(source).kind === "unit"
        ? state.battlefields.flatMap((field) =>
            field.id === source.location
              ? (getGameplayCard(field.cardId).behavior?.unitAbilities ?? []).map(
                  (ability, index) => ({
                    id: `battlefield:${field.id}:${index}`,
                    ability,
                  }),
                )
              : [],
          )
        : []),
      ...(source.attachedTo ? [] : rulesTextInstances(state, source)).flatMap((text) => [
        ...(text.behavior.activated ?? []).map((ability, index) => ({
          id: text.id ? `${text.id}:${index}` : index,
          ability,
        })),
        ...(source.empowered || includeDependent
          ? (text.behavior.empoweredActivated ?? [])
          : []
        ).map(
          (ability, index): ActivatedAbilityOption => ({
            id: `${text.id ?? "native"}:empowered:${index}`,
            ability: {
              ...ability,
              condition: ability.condition
                ? { all: ["sourceEmpowered", ability.condition] }
                : "sourceEmpowered",
            },
          }),
        ),
      ]),
      ...(source.zone === "legend" && definition(source).kind === "legend"
        ? board(state, source.controller).flatMap((donor) =>
            donor.attachedTo
              ? []
              : rulesTextInstances(state, donor).flatMap((text) =>
                  (text.behavior.friendlyLegendAbilities ?? []).map((ability, index) => ({
                    id: `legendGrant:${donor.id}:${donor.version}:${text.id ?? "native"}:${index}`,
                    ability,
                  })),
                ),
          )
        : []),
      ...(source.zone === "legend" && definition(source).kind === "legend"
        ? state.battlefields.flatMap((field) =>
            field.controller === source.controller
              ? (getGameplayCard(field.cardId).behavior?.legendAbilities ?? []).map(
                  (ability, index) => ({
                    id: `battlefield:${field.id}:${index}`,
                    ability,
                  }),
                )
              : [],
          )
        : []),
    ].flatMap(({ id, ability }) =>
      activationCostOptions(id, withUnitedRepeat(state, card.controller, ability)),
    );
  if (definition(card).behavior?.passive !== "friendlyExhaustAbilities") return available(card);
  const friendly = board(state, card.controller).filter((source) =>
    ["legend", "unit", "gear"].includes(definition(source).kind),
  );
  const effective = new Map(friendly.map((source) => [source.id, available(source, true)]));
  const grants = friendly
    .flatMap((source) =>
      rulesTextInstances(state, source)
        .filter(
          (text) => !source.attachedTo && text.behavior.passive === "friendlyExhaustAbilities",
        )
        .map((text) => ({ receiver: source, text })),
    )
    .sort((a, b) => (a.text.timestamp ?? 0) - (b.text.timestamp ?? 0));
  for (const { receiver, text } of grants) {
    // Snapshot donors before applying this effect. Earlier grants are visible to later ones.
    const borrowed = friendly.flatMap((donor) =>
      (effective.get(donor.id) ?? [])
        .filter(({ ability }) => ability.exhaust)
        .map(({ id, ability, usageId }) => ({
          id: `grant:${receiver.id}:${receiver.version}${text.id ? `/${text.id}` : ""}/${donor.id}:${donor.version}/${id}`,
          ...(usageId === undefined
            ? {}
            : {
                usageId: `grant:${receiver.id}:${receiver.version}${text.id ? `/${text.id}` : ""}/${donor.id}:${donor.version}/${usageId}`,
              }),
          ability,
        })),
    );
    effective.set(receiver.id, [...(effective.get(receiver.id) ?? []), ...borrowed]);
  }
  return effective.get(card.id) ?? [];
}

export function triggerMatchesEvent(trigger: Trigger, event: TriggerEvent): boolean {
  return trigger.event === event || !!trigger.additionalEvents?.includes(event);
}
/** Appended Effect Text belongs to the top-most unit, not the equipment controller. */
export function triggeredAbilities(
  state: GameState,
  card: CardInstance,
  event?: TriggerEvent,
): TriggeredAbilityOption[] {
  // All reads share one index; release it before event processing can mutate the board.
  return withQueryIndex(state, () => {
    const options = collectTriggeredAbilities(state, card, event);
    return event === undefined
      ? options
      : options.filter((option) => triggerMatchesEvent(option.trigger, event));
  });
}

function collectTriggeredAbilities(
  state: GameState,
  card: CardInstance,
  event?: TriggerEvent,
): TriggeredAbilityOption[] {
  if (card.attachedTo) return [];
  // Scoring-sharing Equipment can extend hold triggers to conquer and vice versa.
  const scoring = event === undefined || event === "hold" || event === "conquer";
  const play = event === undefined || event === "play";
  const hunt = scoring && definition(card).kind === "unit" ? keyword(state, card, "hunt") : 0;
  const disarm =
    (event === undefined || event === "attack") && definition(card).kind === "unit"
      ? keyword(state, card, "disarm")
      : 0;
  const options: TriggeredAbilityOption[] = [
    ...rulesTextInstances(state, card).flatMap((text): TriggeredAbilityOption[] => {
      const amount = text.behavior.playDamageEachLocation;
      if (amount === undefined) return [];
      const targets: NonNullable<Trigger["targets"]> = [
        { kind: "unit", relation: "enemy", location: "friendlyBase", min: 0 },
        { kind: "unit", relation: "enemy", location: "enemyBase", min: 0 },
        ...state.battlefields.map((field) => ({
          kind: "unit" as const,
          relation: "enemy" as const,
          location: { battlefield: Number(field.id.split(":")[1]) },
          min: 0,
        })),
      ];
      return [
        {
          id: `${text.id ?? "native"}:playDamageEachLocation`,
          grantedBy: text.grantedBy,
          rulesTextId: text.id,
          trigger: {
            event: "play",
            targets,
            effects: [
              { type: "damage", amount, to: { targets: targets.map((_, index) => index) } },
            ],
          },
        },
      ];
    }),
    ...(disarm > 0
      ? [
          {
            id: "disarm",
            trigger: {
              event: "attack" as const,
              targets: [{ kind: "unit" as const, relation: "enemy" as const, here: true }],
              effects: [{ type: "modify" as const, to: { target: 0 }, amount: -disarm }],
            },
          },
        ]
      : []),
    ...(scoring && keyword(state, card, "deploy") > 0
      ? [
          {
            id: "deploy",
            trigger: {
              event: "hold" as const,
              scope: "enemy" as const,
              eventHere: true,
              effects: [{ type: "kill" as const, to: "self" as const }],
            },
          },
        ]
      : []),
    ...(hunt > 0
      ? [
          {
            id: "hunt",
            trigger: {
              event: "conquer" as const,
              additionalEvents: ["hold" as const],
              effects: [{ type: "gainXp" as const, amount: hunt }],
            },
          },
        ]
      : []),
    ...Array.from(
      { length: play && keyword(state, card, "quickDraw") > 0 ? 1 : 0 },
      (): TriggeredAbilityOption => ({
        id: "quickDraw",
        trigger: {
          event: "play",
          targets: [{ kind: "unit", relation: "friendly" }],
          effects: [{ type: "attach", to: "self", unit: { target: 0 } }],
        },
      }),
    ),
    ...Array.from(
      {
        length: play && definition(card).kind === "unit" ? keyword(state, card, "weaponmaster") : 0,
      },
      (_, index): TriggeredAbilityOption => ({
        id: `weaponmaster:${index}`,
        trigger: {
          event: "play",
          optional: true,
          targets: [{ kind: "card", tag: "Equipment", relation: "friendly" }],
          effects: [{ type: "weaponmaster", to: { target: 0 } }],
        },
      }),
    ),
    ...(card.empowered ? rulesTextInstances(state, card) : []).flatMap((text) =>
      (text.behavior.empoweredTriggers ?? []).map((trigger, index) => ({
        id: `${text.id ?? "native"}:empowered:${index}`,
        trigger,
        grantedBy: text.grantedBy,
        rulesTextId: text.id,
      })),
    ),
    ...(card.grantedTriggers ?? []).map((trigger, index) => ({ id: `granted:${index}`, trigger })),
    ...rulesTextInstances(state, card).flatMap((text) =>
      (text.behavior.triggers ?? []).map((trigger, index) => ({
        id: text.id ? `${text.id}:${index}` : index,
        trigger,
        grantedBy: text.grantedBy,
        rulesTextId: text.id,
      })),
    ),
    ...attachments(state, card).flatMap((gear) =>
      (definition(gear).behavior?.attachment?.triggers ?? []).map((trigger, index) => ({
        id: `attachment:${gear.id}:${gear.version}:${index}`,
        grantedBy: { id: gear.id, version: gear.version },
        trigger,
      })),
    ),
  ];
  if (
    !attachments(state, card).some(
      (gear) => definition(gear).behavior?.attachment?.shareScoringEffects,
    )
  )
    return options;
  return options.map((option) => {
    const { trigger } = option;
    if (!triggerMatchesEvent(trigger, "hold") && !triggerMatchesEvent(trigger, "conquer"))
      return option;
    return {
      ...option,
      trigger: {
        ...trigger,
        additionalEvents: [
          ...new Set([...(trigger.additionalEvents ?? []), "hold" as const, "conquer" as const]),
        ].filter((event) => event !== trigger.event),
      },
    };
  });
}

/** Mode restrictions belong to one ability instance, not a card name or controller. */
export function availableTriggerModes(state: GameState, trigger: PendingTrigger): number[] {
  const used = trigger.ability.modesOncePerTurn
    ? (state.chosenTriggerModes ?? [])
        .filter(
          (entry) =>
            entry.source.id === trigger.source.id &&
            entry.source.version === trigger.source.version &&
            entry.ability === trigger.abilityId &&
            entry.turn === state.turn,
        )
        .flatMap((entry) => entry.modes)
    : [];
  return (trigger.ability.modes ?? []).flatMap((_, index) => (used.includes(index) ? [] : [index]));
}

/** Once-per-turn usage belongs to an ability instance, even after its source departs. */
export function triggerPerformed(
  state: GameState,
  source: TargetRef,
  ability: AbilityId | undefined,
): boolean {
  return !!state.performedTriggers?.some(
    (entry) =>
      entry.turn === state.turn &&
      entry.source.id === source.id &&
      entry.source.version === source.version &&
      entry.ability === ability,
  );
}
export function performTrigger(state: GameState, trigger: PendingTrigger): void {
  if (!trigger.ability.oncePerTurn && !trigger.ability.countPlays) return;
  if (trigger.ability.countPlays) {
    trigger.triggerPlay =
      1 +
      (state.performedTriggers ?? []).filter(
        (entry) =>
          entry.turn === state.turn &&
          entry.source.id === trigger.source.id &&
          entry.source.version === trigger.source.version &&
          entry.ability === trigger.abilityId,
      ).length;
  }
  if (trigger.abilityId === undefined) throw new Error("Missing limited trigger identity");
  (state.performedTriggers ??= []).push({
    source: { id: trigger.source.id, version: trigger.source.version },
    ability: trigger.abilityId,
    turn: state.turn,
  });
}
