import type { SwuEffect, SwuAttackModifier } from "@tcg/star-wars-unlimited-types";
import { enqueue } from "./resolution.ts";
import { executeEffects, conditionMet } from "./effects.ts";
import { receivesDamageTrigger } from "./damage.ts";
import { legalDefenders } from "./combat.ts";
import {
  effectiveKeywords,
  keywordValue,
  visibleAbility,
  isUnitInPlay,
  getDefinition,
  logMove,
} from "./state.ts";
import { resolveTarget } from "./targets.ts";
import type {
  MatchState,
  PlayerId,
  RuntimeEvent,
  WaitingAbility,
  ResolutionStep,
  RuntimeCard,
} from "./types.ts";

type Signal = Extract<ResolutionStep, { type: "trigger" }>;

export function collectWindow(state: MatchState, signals: readonly Signal[]) {
  const entries: WaitingAbility[] = [];
  const instructions: WaitingAbility[] = [];
  const defeated = new Map<string, RuntimeEvent>();
  for (const { event } of signals) {
    if (event.defeatedId && event.type === "defeated") defeated.set(event.defeatedId, event);
  }
  for (const { event, playerId } of signals) {
    collectTriggeredAbilities(state, event, playerId, entries, instructions, defeated);
  }
  // An event's own text is an instruction, not a simultaneous When Played
  // ability. Finish it, including any choices, before ordering observers.
  for (const ability of instructions) enqueue(state, { type: "ability", ability });
  if (entries.length) enqueue(state, { type: "order", window: { entries } });
}

function collectTriggeredAbilities(
  state: MatchState,
  event: RuntimeEvent,
  playerId: PlayerId,
  entries: WaitingAbility[],
  instructions: WaitingAbility[],
  defeated: ReadonlyMap<string, RuntimeEvent>,
): void {
  if (
    (event.type === "created" || event.type === "deployed" || event.type === "played") &&
    event.sourceId
  ) {
    const entered = state.cards[event.sourceId];
    if (entered && isUnitInPlay(state, entered)) {
      const owner = state.players[entered.controller];
      owner.unitsEnteredThisPhase = (owner.unitsEnteredThisPhase ?? 0) + 1;
      const keywords = effectiveKeywords(state, entered);
      const entry = {
        sourceId: entered.instanceId,
        playerId: entered.controller,
        event: event.type,
      };
      if (keywords.includes("shielded"))
        entries.push({
          ...entry,
          label: "Shielded",
          effects: [{ type: "createToken", token: "shield", target: { type: "self" } }],
        });
      if (keywords.includes("ambush") && legalDefenders(state, entered, true).length)
        entries.push({ ...entry, label: "Ambush", keyword: "ambush" });
      if (keywords.includes("support") && supportAttackers(state, entered).length)
        entries.push({ ...entry, label: "Support", keyword: "support" });
    }
  }
  if (event.type === "attack" && event.attackerId) {
    const attacker = state.cards[event.attackerId];
    const restore = keywordValue(state, attacker, "restore");
    const entry = { sourceId: event.attackerId, playerId, event: event.type };
    if (restore)
      entries.push({
        ...entry,
        label: "Restore " + restore,
        effects: [
          { type: "heal", target: { type: "base", controller: "friendly" }, amount: restore },
        ],
      });
    if (
      event.defenderId &&
      state.cards[event.defenderId].zone !== "base" &&
      effectiveKeywords(state, attacker).includes("saboteur")
    ) {
      entries.push({
        ...entry,
        label: "Saboteur",
        keyword: "saboteur",
        choices: { defender: event.defenderId },
      });
    }
  }
  const choices = {
    damaged: event.damage?.recipientId ?? "",
    healed: String(event.healed ?? 0),
    entered: event.sourceId ?? "",
    attacker: event.attackerId ?? "",
    defender: event.defenderId ?? "",
    defeated: event.defeatedId ?? "",
    defeatedPower: String(event.defeatedPower ?? 0),
    defeatedExperience: String(event.defeatedExperience ?? 0),
    defeatedController: event.defeatedController ?? "",
    hadWeakness: String(!!event.hadWeakness),
    defenderDefeated: String(!!event.defenderDefeated),
    damagedDefender: String(!!event.damagedDefender),
  };
  // CR 3.3.6. Resolve an event's own instructions before the triggered
  // abilities that watch its play, regardless of instance creation order.
  const source =
    event.type === "played" && event.sourceId ? state.cards[event.sourceId] : undefined;
  const cards = Object.values(state.cards);
  const eventFirst =
    source && getDefinition(state, source.instanceId).cardType === "event"
      ? [source, ...cards.filter((c) => c !== source)]
      : cards;
  for (const card of eventFirst) {
    const isEventSource = card.instanceId === event.sourceId;
    const isDefeatedSource = card.instanceId === event.defeatedId;
    // CR 7.6.3–4. Simultaneously defeated units can still see the
    // other defeats, damage and the end of the attack.
    const departed = ["defeated", "damaged", "attackEnds"].includes(event.type)
      ? defeated.get(card.instanceId)
      : undefined;
    const controller = departed?.defeatedController ?? card.controller;
    if (
      !isEventSource &&
      !departed &&
      !(event.type === "attackEnds" && event.attackerId === card.instanceId) &&
      card.zone !== "base" &&
      card.zone !== "leader" &&
      card.zone !== "groundArena" &&
      card.zone !== "spaceArena"
    ) {
      continue;
    }
    const definition = state.definitions[card.definitionId];
    if (!definition) continue;
    const attachments = departed?.attachments ?? card.upgrades;
    const granted = attachments.flatMap(
      (id) => getDefinition(state, id).abilities?.filter((a) => a.grantedToHost) ?? [],
    );
    for (const ability of [
      ...(definition.abilities ?? []).filter((a) => !a.grantedToHost),
      ...(card.copiedWhenPlayed ?? []).flatMap(
        (id) =>
          state.definitions[id].abilities?.filter(
            (a) => a.trigger?.event === "played" && /^When Played/i.test(a.text),
          ) ?? [],
      ),
      ...granted,
      ...((state.combat?.attackerId === card.instanceId
        ? state.combat.modifier?.support
        : event.attackerId === card.instanceId || isDefeatedSource
          ? event.support
          : undefined
      )?.abilities ?? []),
    ]) {
      if (
        (event.type === "initiativeTaken" || event.type === "resourced") &&
        playerId !== controller
      )
        continue;
      if (event.type === "baseHealed" && playerId !== controller) continue;
      if (event.type === "opponentDrawInAction" && playerId === controller) continue;
      if (
        ability.trigger?.event === "damaged" &&
        !receivesDamageTrigger(ability.trigger, event.damage, card, playerId)
      )
        continue;
      if (event.type === "discarded" && !isEventSource) continue;
      if (event.type === "defeated" && event.lostWhenDefeated && isDefeatedSource) continue;
      if (event.type === "created" && !ability.watch && !isEventSource) continue;
      if (!visibleAbility(card, ability)) continue;
      // The first authored event definitions use action for the sole event
      // instruction. Playing the event resolves it from discard, once.
      const eventInstruction =
        event.type === "played" &&
        isEventSource &&
        definition.cardType === "event" &&
        ability.kind === "action";
      if (!eventInstruction && ability.trigger?.event !== event.type) continue;
      if (
        ability.grantedToHost &&
        ((event.type === "attack" && event.attackerId !== card.instanceId) ||
          (event.type === "defeated" && !isDefeatedSource))
      )
        continue;
      if (ability.watch) {
        const subject = event.sourceId ?? event.defeatedId ?? event.attackerId;
        if (
          !subject ||
          !resolveTarget(ability.watch, {
            state,
            playerId: controller,
            sourceId: card.instanceId,
          }).some((c) => c.instanceId === subject)
        )
          continue;
      }

      if (event.type === "deployed" && /^When Deployed\b/i.test(ability.text) && !isEventSource)
        continue;
      if (
        event.type === "deployed" &&
        /^When deployed as an upgrade\b/i.test(ability.text) &&
        !Object.values(state.cards).some((host) => host.upgrades.includes(card.instanceId))
      )
        continue;
      if (
        event.type === "deployed" &&
        /^When you deploy\b/i.test(ability.text) &&
        playerId !== controller
      )
        continue;
      // CR 7.6.1–3. Personal triggers belong to this card, in contrast
      // to conditions watching another unit or a friendly player.
      if (event.type === "played" && !isEventSource && /^When Played\b/i.test(ability.text))
        continue;
      if (
        event.type === "defeated" &&
        !isDefeatedSource &&
        /^(?:When Played\/)?(?:On Attack\/)?When Defeated\b/i.test(ability.text)
      )
        continue;
      if (
        event.type === "attack" &&
        card.instanceId !== event.attackerId &&
        /^(?:When Played\/)?On Attack\b/i.test(ability.text)
      )
        continue;
      if (
        event.type === "attackEnds" &&
        card.instanceId !== event.attackerId &&
        /^When (?:Attack Ends|this unit completes an attack)\b/i.test(ability.text)
      )
        continue;
      if (ability.trigger?.event === "attacked" && card.instanceId !== event.defenderId) {
        continue;
      }
      if (
        ability.kind === "keyword" ||
        ability.kind === "constant" ||
        !(ability.conditions ?? []).every((condition) =>
          conditionMet(condition, {
            state,
            playerId: controller,
            sourceId: card.instanceId,
            choices,
          }),
        )
      )
        continue;
      const triggerIndex = definition.abilities?.indexOf(ability) ?? -1;
      const limited = ability.limit === "oncePerPhase" || ability.limit === "oncePerRound";
      const roundLimit = ability.limit === "oncePerRound";
      if (limited && (roundLimit ? card.usedThisRound : card.usedThisPhase)?.includes(triggerIndex))
        continue;
      const sourcePlayerId = controller;
      const triggerEffects = ability.effects ?? [];
      const consume: SwuEffect = {
        type: "consumeTrigger",
        duration: roundLimit ? "round" : "phase",
        index: triggerIndex,
      };
      const first = triggerEffects[0];
      // An optional trigger spends its limit only when accepted.
      const effects: readonly SwuEffect[] = !limited
        ? triggerEffects
        : first?.type === "optional"
          ? [{ ...first, effects: [consume, ...first.effects] }, ...triggerEffects.slice(1)]
          : [consume, ...triggerEffects];
      if (!effects.length) continue;
      const instruction =
        event.type === "played" && isEventSource && definition.cardType === "event";
      (instruction ? instructions : entries).push({
        sourceId: card.instanceId,
        playerId: sourcePlayerId,
        event: event.type,
        label:
          definition.title +
          " — " +
          ability.text +
          (ability.watch && event.sourceId ? " (" + event.sourceId + ")" : ""),
        effects,
        choices,
        ...(limited && {
          limit: { index: triggerIndex, duration: roundLimit ? "round" : "phase" },
        }),
      });
    }
  }
  const due = state.delayedEffects.filter((d) => d.event === event.type);
  state.delayedEffects = state.delayedEffects.filter((d) => d.event !== event.type);
  for (const delayed of due) {
    if (
      delayed.playNumber !== undefined &&
      state.cards[delayed.choices?.played ?? ""]?.playNumber !== delayed.playNumber
    )
      continue;
    entries.push({
      sourceId: delayed.sourceId,
      playerId: delayed.playerId,
      label: getDefinition(state, delayed.sourceId).title + " — delayed effect",
      event: event.type,
      effects: delayed.effects,
      choices: delayed.choices,
    });
  }
}

// CR 6.3.1, 7.1.8, 7.5.20. The recipient gains the other
// abilities in time to check attack restrictions. Their self references
// now refer to the attacking unit. Do not copy the other leader face.
function supportModifier(state: MatchState, source: RuntimeCard): SwuAttackModifier {
  const definition = getDefinition(state, source.instanceId);
  const printed = (definition.abilities ?? []).filter(
    (a) => a.kind !== "keyword" && !a.grantedToHost && visibleAbility(source, a),
  );
  const granted = source.upgrades.flatMap(
    (id) => getDefinition(state, id).abilities?.filter((a) => a.grantedToHost) ?? [],
  );
  const keywords = effectiveKeywords(state, source)
    .filter((k) => k !== "support")
    .map((keyword) => ({
      keyword,
      amount:
        keyword === "raid" || keyword === "restore" ? keywordValue(state, source, keyword) : 1,
    }));
  return {
    support: {
      abilities: [...printed, ...granted].map(
        ({ face: _face, grantedToHost: _granted, ...a }) => a,
      ),
      keywords,
    },
  };
}

function supportAttackers(state: MatchState, source: RuntimeCard) {
  const modifier = supportModifier(state, source);
  return Object.values(state.cards).filter(
    (card) =>
      card.controller === source.controller &&
      card.instanceId !== source.instanceId &&
      isUnitInPlay(state, card) &&
      !card.exhausted &&
      legalDefenders(state, card, false, modifier).length,
  );
}

export function resolveWaitingAbility(state: MatchState, entry: WaitingAbility) {
  const { sourceId, playerId, effects, choices } = entry;
  const source = state.cards[sourceId];
  if (entry.keyword === "ambush") return offerAmbush(state, sourceId);
  if (entry.keyword === "support") {
    if (!supportAttackers(state, source).length) return;
    state.pendingChoices.push({
      id: "choice-" + state.nextChoiceNumber++,
      playerId,
      sourceId,
      prompt: "Resolve Support?",
      options: [
        {
          id: "yes",
          label: "Support",
          effects: [
            {
              type: "attack",
              mode: "choose",
              modifier: supportModifier(state, source),
              attacker: {
                type: "card",
                controller: "friendly",
                zones: ["groundArena", "spaceArena"],
                cardTypes: ["unit", "token", "leader"],
                exhausted: false,
                excludeSelf: true,
              },
            },
          ],
        },
        { id: "no", label: "Decline", effects: [] },
      ],
    });
    return;
  }
  if (entry.keyword === "saboteur") {
    const defender = choices?.defender && state.cards[choices.defender];
    if (defender && isUnitInPlay(state, defender)) defender.shield = 0;
  }
  if (effects) executeEffects(effects, { state, playerId, sourceId, choices });
  logMove(state, {
    playerId,
    type: "trigger.resolve",
    message: getDefinition(state, sourceId).title + " resolves " + entry.event + ".",
    public: true,
  });
}

function offerAmbush(state: MatchState, sourceId: string) {
  const source = state.cards[sourceId];
  if (
    !source ||
    !isUnitInPlay(state, source) ||
    !effectiveKeywords(state, source).includes("ambush") ||
    !legalDefenders(state, source, true).length
  )
    return;
  state.pendingChoices.push({
    id: `choice-${state.nextChoiceNumber++}`,
    sourceId,
    playerId: source.controller,
    prompt: "Resolve Ambush?",
    options: [
      {
        id: "yes",
        label: "Ambush",
        effects: [{ type: "attack", mode: "ambush", attacker: { type: "self" } }],
      },
      { id: "no", label: "Decline", effects: [] },
    ],
  });
}
