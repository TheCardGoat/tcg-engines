import { effectiveShardCost } from "./cards/modifiers";
import { implementedCards } from "./cards/implemented";
import {
  type Knowledge,
  activeAbilities,
  abilityChoiceMoves,
  applyAbilityChoice,
  canFulfillCipher,
  canUseAbility,
  collectShards,
  effectiveBarrier,
  effectiveScrap,
  payCipher,
  reactionEligible,
  resolveAbility,
} from "./effects";
import {
  advanceTrigger,
  beginEngagement,
  closeWindow,
  confrontedSlot,
  confirmMulligan,
  discoverNext,
  startDiscovery,
  endDelve,
  finishAction,
  finishEngagement,
  refreshAfterReset,
  finishRefresh,
  newDelve,
  passGridSlot,
  openWindow,
} from "./flow";
import {
  adjacent,
  definition,
  detach,
  discard,
  draw,
  forge,
  finishMoment,
  moveInGrid,
  queueEvent,
  notePublicAction,
  rival,
  slotName,
  stage,
} from "./table";
import {
  districts,
  type AbilityWindow,
  type Card,
  type GameEvent,
  type GameState,
  type Move,
  type PublicTarget,
  type Seat,
  type Timing,
} from "./types";

type Choice = Move & { run: () => void };
type Add = (kind: string, label: string, run: () => void, fields?: Partial<Move>) => void;
const name = (card: Card) => definition(card).name;
function abilityCards(state: GameState, seat: Seat): Card[] {
  const p = state.players[seat];
  return [
    p.seeker,
    ...p.grid.filter((c): c is Card => c?.forged === true),
    ...p.council.filter((c) => definition(c).type === "moment"),
  ];
}
function affordable(
  state: GameState,
  seat: Seat,
  card: Card,
  index: number,
  knowledge: Knowledge = "controller",
): boolean {
  const p = state.players[seat];
  const def = definition(card);
  const a = def.abilities![index];
  return (
    (a.timing !== "action" || p.actions >= (a.actions ?? 1)) &&
    (def.type !== "moment" || p.shards >= (def.cost ?? 0)) &&
    canUseAbility(state, seat, card, index, knowledge)
  );
}

function afterAbility(state: GameState): void {
  const a = state.ability!;
  if (state.winner !== null) return;
  state.ability = null;
  const request = state.effectRequest;
  const target =
    request?.type === "discover"
      ? state.players[request.owner].grid.find((c) => c?.id === request.cardId)
      : null;
  if (request?.type === "repeat") {
    delete state.effectRequest;
    state.actor = a.resumeActor;
    queueEvent(state, {
      type: "trigger",
      seat: a.controller,
      cardId: state.delve!.engaged!.id,
      abilityIndex: request.index,
      repeat: true,
      resolvingMoment: a.resolvingMoment,
    });
    return;
  }
  if (a.resolvingMoment && !target && request?.type !== "discoverCouncil")
    finishMoment(state, a.controller, a.resolvingMoment);
  state.actor = a.resumeActor;
  if (a.resume === "action") finishAction(state);
  if (
    (a.resume === "trigger" || a.resume === "repeat") &&
    !state.delve!.confront &&
    !state.delve!.engagementMoved
  ) {
    queueEvent(state, {
      type: "discovered",
      seat: a.controller,
      cardId: a.source,
      abilityIndex: a.abilityIndex,
    });
  }
  if (a.resume === "trigger") {
    state.delve!.triggerIndex++;
    advanceTrigger(state);
  }
  if (a.resume === "cipher" || a.resume === "refund") {
    if (a.resume === "cipher") finishPayment(state, a.resumeActor, state.delve!.engaged!);
    else finishEngagement(state, true);
    return;
  }
  delete state.effectRequest;
  if (!request) return;
  if (request.type === "avoid" && state.delve) {
    passGridSlot(state);
    if (state.reactions.length) {
      state.reactions[0].resumeActor = state.actor;
      state.actor = a.resumeActor;
    }
  } else if (request.type === "endDelve" && state.delve) {
    endDelve(state);
  } else if (request.type === "redirect" && state.delve) {
    state.delve.engaged = null;
    state.delve.confront = false;
    state.delve.triggerIndex = 0;
    state.delve.district = request.district;
    state.delve.row = request.row;
    openWindow(state, "approach");
    // A redirect skips the old step. Resume at the new instant priority
    // after any outstanding reaction windows have closed.
    if (state.reactions.length) {
      state.reactions[0].resumeActor = state.actor;
      state.actor = a.resumeActor;
    }
  } else if ((request.type === "discover" && target) || request.type === "discoverCouncil") {
    const slot = target ? state.players[request.owner].grid.indexOf(target) : -1;
    const d = newDelve(rival(request.owner), slot < 0 ? "council" : districts[slot % 3]);
    d.row = slot < 0 ? 3 : Math.floor(slot / 3);
    d.outside = {
      momentOwner: a.controller,
      resolvingMoment: a.resolvingMoment,
      phase: state.phase,
      actor: state.actor,
      delve: state.delve,
      reactions: state.reactions,
      pendingEvents: state.pendingEvents,
    };
    state.reactions = [];
    state.pendingEvents = [];
    delete state.event;
    state.delve = d;
    if (request.type === "discoverCouncil") startDiscovery(state, request.count);
    else beginEngagement(state, target!, false);
  }
}

function useAbility(
  state: GameState,
  seat: Seat,
  card: Card,
  index: number,
  resume: AbilityWindow["resume"],
  repeatMoment?: Card,
): void {
  const p = state.players[seat];
  const def = definition(card);
  const ability = activeAbilities(state, seat, card)[index];
  if (resume === "action") {
    p.actions -= ability.actions ?? 1;
    p.actionsTaken++;
  }
  if (resume === "instant") state.passes = -1;
  if (resume === "reaction") {
    state.event!.used.push(`${card.id}:${index}`);
    state.reactions.at(-1)!.passes = -1;
  }
  if (def.type === "moment") {
    p.shards -= def.cost ?? 0;
    detach(state, seat, card, true);
  }
  // An engaged card is private knowledge if it returns to a hidden district.
  if (resume !== "trigger" && resume !== "repeat") {
    const slot = p.grid.indexOf(card);
    notePublicAction(
      state,
      seat,
      def.type === "moment" ? `played ${def.name}` : `used ${def.name}`,
      slot < 0 ? undefined : { seat, slot },
    );
  }
  state.ability = {
    controller: seat,
    resolvingMoment: def.type === "moment" ? card : repeatMoment,
    abilityIndex: index,
    resumeActor: state.actor,
    source: card.id,
    text: ability.text,
    resume,
  };
  if (resolveAbility(state, seat, card, index)) afterAbility(state);
}

function addAbilities(state: GameState, seat: Seat, timing: Timing, add: Add): void {
  for (const card of abilityCards(state, seat)) {
    const def = definition(card);
    for (const [i, a] of (def.abilities ?? []).entries()) {
      if (a.timing !== timing || !affordable(state, seat, card, i)) continue;
      if (
        timing === "reaction" &&
        (!state.event ||
          state.event.used.includes(`${card.id}:${i}`) ||
          !reactionEligible(state, seat, card, i))
      )
        continue;
      const resume =
        timing === "reaction" ? "reaction" : timing === "action" ? "action" : "instant";
      add("ability", `${def.name} · ${a.text}`, () => useAbility(state, seat, card, i, resume), {
        id: `ability:${card.id}:${i}`,
        cardId: card.id,
      });
    }
  }
}

function spendAction(state: GameState, seat: Seat, message: string, target?: PublicTarget): void {
  state.players[seat].actions--;
  state.players[seat].actionsTaken++;
  notePublicAction(state, seat, message, target);
}
function stageMoves(state: GameState, seat: Seat, card: Card, rush: boolean, add: Add): void {
  for (let slot = 0; slot < 9; slot++) {
    add(
      rush ? "rush" : "stage",
      `${rush ? "Rush" : "Stage"} ${name(card)} into ${slotName(slot)}`,
      () => {
        if (rush) {
          state.players[seat].shards -= definition(card).rush!;
          state.passes = -1;
          notePublicAction(state, seat, `staged ${name(card)} forged in ${slotName(slot)}`, {
            seat,
            slot,
          });
        } else
          spendAction(state, seat, `staged a facedown card in ${slotName(slot)}`, { seat, slot });
        stage(state, seat, card, slot, rush);
        if (!rush) finishAction(state);
      },
      {
        id: `${rush ? "rush" : "stage"}:${card.id}:${slot}`,
        cardId: card.id,
        slot,
        targetSeat: seat,
      },
    );
  }
}
function actionMoves(state: GameState, seat: Seat, add: Add): void {
  const p = state.players[seat];
  add("gain", "Gain 1 shard", () => {
    spendAction(state, seat, "gained a shard");
    p.shards++;
    finishAction(state);
  });
  if (p.network.length)
    add("draw", "Draw a card", () => {
      spendAction(state, seat, "drew a card from Network");
      draw(state, seat);
      finishAction(state);
    });
  for (const card of p.council)
    if (definition(card).type !== "moment") stageMoves(state, seat, card, false, add);
  p.grid.forEach((card, from) => {
    if (!card) return;
    p.grid.forEach((_, slot) => {
      if (!adjacent(from, slot)) return;
      add(
        "shift",
        `Shift ${name(card)} to ${slotName(slot)}`,
        () => {
          spendAction(state, seat, `shifted a card from ${slotName(from)} to ${slotName(slot)}`, {
            seat,
            slot,
          });
          moveInGrid(state, seat, from, slot, "shift");
          finishAction(state);
        },
        { id: `shift:${from}:${slot}`, cardId: card.id, from, slot, targetSeat: seat },
      );
    });
  });
  if (p.actionsTaken > 0)
    for (const district of districts) {
      add(
        "delve",
        `Delve into ${district}`,
        () => {
          spendAction(state, seat, `started a delve into ${district}`, {
            seat: rival(seat),
            district,
          });
          state.delve = newDelve(seat, district);
          openWindow(state, "approach");
        },
        { id: `delve:${district}`, district, targetSeat: rival(seat) },
      );
    }
  addAbilities(state, seat, "action", add);
}

function instantMoves(state: GameState, seat: Seat, add: Add): void {
  const p = state.players[seat];
  add("pass", state.passes < 0 ? "Finish using instants" : "Pass instant priority", () => {
    // After acting, finishing this opportunity does not count as a pass.
    // https://rules.hubworldaidalon.com/docs/glossary/I/instant-window/
    state.passes++;
    if (state.passes >= 2) closeWindow(state);
    else state.actor = rival(seat);
  });
  for (const card of [p.seeker, ...p.grid]) {
    if (!card) continue;
    const def = definition(card);
    const seeker = def.type === "seeker";
    const cost = effectiveShardCost(state, seat, card);
    if (!seeker && !card.forged && p.shards >= cost) {
      add(
        "forge",
        `Forge ${def.name} · ${cost} shards`,
        () => {
          p.shards -= cost;
          state.passes = -1;
          const slot = p.grid.indexOf(card);
          notePublicAction(state, seat, `forged ${def.name} in ${slotName(slot)}`, { seat, slot });
          forge(state, seat, card, slot);
        },
        { id: `forge:${card.id}`, cardId: card.id },
      );
    }
    const shards = collectShards(state, seat, card);
    const count = def.collectCards ?? 0;
    if (
      (seeker || card.forged) &&
      !card.exhausted &&
      (shards > 0 || (count > 0 && p.network.length > 0))
    ) {
      add(
        "collect",
        `Collect with ${def.name}`,
        () => {
          p.shards += shards;
          draw(state, seat, count);
          card.exhausted = true;
          state.passes = -1;
          const slot = p.grid.indexOf(card);
          notePublicAction(
            state,
            seat,
            `collected with ${def.name}`,
            slot < 0 ? undefined : { seat, slot },
          );
        },
        { id: `collect:${card.id}`, cardId: card.id },
      );
    }
  }
  for (const card of p.council) {
    const rush = definition(card).rush;
    if (rush !== undefined && p.shards >= rush) stageMoves(state, seat, card, true, add);
  }
  addAbilities(state, seat, "instant", add);
}

// Inkoid Redactors adds a cost to the Archives take itself. It is not a
// printed scrap cost and does not trigger Refund. Reserve a distinct Network
// card for each payment, including any cards required by a cipher.
function redactors(state: GameState, seat: Seat) {
  return state.players[rival(seat)].grid.filter((c) => c?.forged && c.def === "PRC-079").length;
}

function takeEngaged(state: GameState, seat: Seat, card: Card): void {
  if (definition(card).cipher) {
    state.ability = {
      controller: seat,
      resumeActor: seat,
      source: card.id,
      text: definition(card).cipher!,
      resume: "cipher",
    };
    if (payCipher(state, seat, card)) afterAbility(state);
  } else finishPayment(state, seat, card);
}

// A free scrap from Archives skips payment. A printed zero is still a cost.
function finishPayment(state: GameState, seat: Seat, card: Card): void {
  const d = state.delve!;
  const archives = d.row === 3 && d.district === "archives";
  const p = state.players[seat];
  if (archives) {
    const count = redactors(state, seat);
    p.shards -= count;
    for (let i = 0; i < count; i++) discard(state, seat, p.network.at(-1)!, "archive");
  } else p.shards -= effectiveScrap(state, rival(seat), card);
  const shards = definition(card).refund;
  if (shards && !(d.row === 3 && d.district === "archives")) {
    const controller = rival(seat);
    state.ability = {
      controller,
      source: card.id,
      resumeActor: seat,
      text: "Refund " + shards,
      resume: "refund",
      effect: { kind: "refund", shards },
    };
    state.actor = controller;
    return;
  }
  finishEngagement(state, true);
}

function delveMoves(state: GameState, seat: Seat, add: Add): void {
  const d = state.delve!;
  const defender = rival(d.attacker);
  const card = d.engaged;
  if (state.phase === "encounter") {
    const occupied = confrontedSlot(state)!;
    if (!occupied.forged || occupied.exhausted)
      add("avoid", "Avoid the card", () => {
        passGridSlot(state);
      });
    add(
      occupied.forged ? "confront" : "discover",
      occupied.forged ? `Confront ${name(occupied)}` : "Discover the card",
      () => beginEngagement(state, occupied, occupied.forged),
    );
  } else if (state.phase === "passSlot") {
    add("continue", d.row === 2 ? "Approach the district" : "Approach the next row", () => {
      d.row++;
      openWindow(state, "approach");
    });
    add("retreat", "Retreat and end the delve", () => endDelve(state, true));
  } else if (state.phase === "heat") {
    const cost = state.players[defender].heat + 1;
    const breach = (increase: boolean) => {
      if (increase) {
        state.players[seat].shards -= cost;
        state.players[defender].heat++;
      }
      startDiscovery(state, state.players[defender].heat);
    };
    if (state.players[seat].shards >= cost)
      add("heat", `Generate heat · ${cost} shards`, () => breach(true));
    add("skipHeat", "Breach without generating heat", () => breach(false));
  } else if (state.phase === "engage" && card) {
    const a = activeAbilities(state, seat, card)[d.triggerIndex];
    if (canUseAbility(state, seat, card, d.triggerIndex))
      add("trigger", `${name(card)} · ${a.text}`, () =>
        queueEvent(state, { type: "trigger", seat, cardId: card.id, abilityIndex: d.triggerIndex }),
      );
    add("skipTrigger", `Skip ${a.timing} ability`, () => {
      d.triggerIndex++;
      advanceTrigger(state);
    });
  } else if (state.phase === "barrier" && card) {
    const barrier = effectiveBarrier(state, defender, card);
    if (state.players[seat].shards >= barrier)
      add("payBarrier", `Pay barrier · ${barrier} shards`, () => {
        state.players[seat].shards -= barrier;
        state.phase = "scrap";
      });
    add("retreat", "End the delve at the barrier", () => endDelve(state, true));
  } else if (state.phase === "scrap" && card) {
    const archives = d.row === 3 && d.district === "archives";
    const def = definition(card);
    const cost = archives ? redactors(state, seat) : effectiveScrap(state, defender, card);
    const reserved = archives ? cost : 0;
    if (
      (archives || def.scrap !== undefined) &&
      state.players[seat].shards >= cost &&
      state.players[seat].network.length >= reserved + (card.def === "PRC-053" ? 3 : 0) &&
      canFulfillCipher(state, seat, card)
    ) {
      const verb = def.type === "agent" ? "Secure" : "Scrap";
      add(
        "take",
        `${verb} ${name(card)} · ${cost} shards${reserved ? " + " + reserved + " Network cards" : ""}${def.cipher ? " + cipher" : ""}`,
        () => takeEngaged(state, seat, card),
      );
    }
    add("leave", `Leave ${name(card)}`, () => finishEngagement(state, false));
  }
}

// Only public information may decide whether to offer or skip a handoff.
// Probe every potential response in this format. A face, slot or card ID
// in the player's actual Council must not affect this decision.
function possibleResponses(registered: boolean) {
  return implementedCards(registered).filter(
    (card) => card.rush !== undefined || card.type === "moment",
  );
}
const starterResponses = possibleResponses(false);
const registeredResponses = possibleResponses(true);

function councilMayRespond(state: GameState, seat: Seat): boolean {
  const player = state.players[seat];
  if (!player.council.length) return false;
  const pool = state.cardPool === "registered" ? registeredResponses : starterResponses;
  for (const def of pool) {
    if (!state.event && def.rush !== undefined && player.shards >= def.rush) return true;
    if (def.type !== "moment") continue;
    const probe: Card = {
      def: def.id,
      id: "possible-hidden-card",
      forged: false,
      exhausted: false,
      tokens: 0,
    };
    for (const [i, a] of (def.abilities ?? []).entries()) {
      if (a.timing !== (state.event ? "reaction" : "instant")) continue;
      if (!affordable(state, seat, probe, i, "public")) continue;
      if (!state.event || reactionEligible(state, seat, probe, i, "public")) return true;
    }
  }
  return false;
}

function hasPublicReaction(state: GameState, event: GameEvent): boolean {
  if (event.type === "stage" || event.type === "breach") return true;
  if (councilMayRespond(state, 0) || councilMayRespond(state, 1)) return true;
  return state.players.some((p, seat) =>
    [p.seeker, ...p.grid].some(
      (card) =>
        card &&
        (card === p.seeker || card.forged) &&
        definition(card).abilities?.some(
          (a, i) =>
            a.timing === "reaction" &&
            reactionEligible(state, seat === 0 ? 0 : 1, card, i, "public"),
        ),
    ),
  );
}

/** The same continuation runs whether a reaction window was public or empty. */
function completeEvent(state: GameState, event: GameEvent) {
  if (state.winner !== null) return;
  if (event.type === "trigger") {
    const d = state.delve;
    const source = d?.engaged;
    const i = event.abilityIndex;
    if (!d || !source || source.id !== event.cardId || i === undefined)
      throw new Error("Missing engaged card for a declared ability");
    // A printed "resolve this card's confront ability" is a second
    // declaration. It does not turn the discovery into a confrontation.
    if (
      !event.canceled &&
      !event.asConfront &&
      definition(source).abilities?.[i]?.resolveConfront
    ) {
      state.pendingEvents.unshift({ ...event, asConfront: true, used: [] });
      return;
    }
    if (event.canceled || !canUseAbility(state, event.seat, source, i)) {
      if (event.resolvingMoment) finishMoment(state, event.seat, event.resolvingMoment);
      if (event.asConfront && !d.engagementMoved) {
        queueEvent(state, {
          type: "discovered",
          seat: event.seat,
          cardId: source.id,
          abilityIndex: i,
        });
      }
      if (!event.repeat) {
        d.triggerIndex++;
        advanceTrigger(state);
      }
    } else {
      useAbility(
        state,
        event.seat,
        source,
        i,
        event.repeat ? "repeat" : "trigger",
        event.resolvingMoment,
      );
    }
    return;
  }
  if (event.type === "startDiscovery") discoverNext(state);
  if (event.type === "engagement" && state.delve?.engaged?.id === event.cardId)
    advanceTrigger(state);
}

function settle(state: GameState): void {
  if (state.winner !== null || state.ability) return;
  if (state.delve?.engagementMoved && !state.reactions.length) finishEngagement(state, false);
  while (state.pendingEvents.length) {
    const event = state.pendingEvents.shift()!;
    const previous = state.event;
    state.event = event;
    if (!hasPublicReaction(state, event)) {
      state.event = previous;
      completeEvent(state, event);
      if (state.ability || state.winner !== null) return;
      continue;
    }
    // A card can cause a discovery without starting a new delve. The
    // original defender keeps priority until that delve has ended.
    let outer = state.delve;
    while (outer?.outside) outer = outer.outside.delve;
    const priority = outer ? rival(outer.attacker) : state.firstPlayer;
    state.reactions.push({
      event,
      priority,
      resumeActor: state.actor,
      passes: 0,
      following: state.pendingEvents,
    });
    state.pendingEvents = [];
    state.actor = priority;
    return;
  }
  if (state.reactions.length) return;
  if (state.awaitingRefreshDraw) {
    refreshAfterReset(state);
    settle(state);
  } else if (state.phase === "breachComplete") endDelve(state);
}

function reactionMoves(state: GameState, seat: Seat, add: Add): void {
  const frame = state.reactions.at(-1)!;
  add(
    "passReaction",
    frame.passes < 0 ? "Finish using reactions" : "Pass reaction priority",
    () => {
      frame.passes++;
      if (frame.passes >= 2) {
        state.reactions.pop();
        state.pendingEvents.push(...frame.following);
        state.actor = frame.resumeActor;
        state.event = state.reactions.at(-1)?.event;
        completeEvent(state, frame.event);
      } else {
        frame.priority = rival(seat);
        state.actor = frame.priority;
      }
    },
  );
  addAbilities(state, seat, "reaction", add);
}

function choices(state: GameState, seat: Seat): Choice[] {
  if (state.winner !== null || state.actor !== seat) return [];
  const result: Choice[] = [];
  const add: Add = (kind, label, run, fields = {}) =>
    result.push({ kind, label, id: kind, ...fields, run });
  if (state.ability) {
    for (const move of abilityChoiceMoves(state))
      add(
        move.kind,
        move.label,
        () => {
          if (applyAbilityChoice(state, move.id)) afterAbility(state);
        },
        move,
      );
  } else if (state.reactions.length) reactionMoves(state, seat, add);
  else if (state.phase === "mulligan") {
    for (const card of state.players[seat].council) {
      const selected = state.selected.includes(card.id);
      add(
        "mulliganToggle",
        `${selected ? "Keep" : "Set aside"} ${name(card)}`,
        () => {
          if (selected) state.selected = state.selected.filter((id) => id !== card.id);
          else state.selected.push(card.id);
        },
        { selected, cardId: card.id, id: `mulligan:${card.id}` },
      );
    }
    add(
      "mulliganConfirm",
      state.selected.length
        ? `Replace ${state.selected.length} ${state.selected.length === 1 ? "card" : "cards"}`
        : "Keep opening hand",
      () => confirmMulligan(state),
    );
  } else if (state.phase === "refresh") {
    for (const card of state.players[seat].council) {
      add(
        "archive",
        `Archive ${name(card)}`,
        () => {
          discard(state, seat, card, "archive");
          finishRefresh(state);
        },
        { cardId: card.id, id: `archive:${card.id}` },
      );
    }
  } else if (state.phase === "action") actionMoves(state, seat, add);
  else if (state.phase === "instant") instantMoves(state, seat, add);
  else if (state.delve) delveMoves(state, seat, add);
  return result;
}

export function getLegalMoves(state: GameState, seat: Seat): Move[] {
  return choices(state, seat).map(({ run: _run, ...move }) => move);
}

export function applyMove(state: GameState, seat: Seat, moveId: string): GameState {
  if (seat !== state.actor || state.winner !== null)
    throw new RangeError("This player cannot act now.");
  const next = structuredClone(state);
  // Serialized practice saves do not preserve references shared by cards or events.
  if (next.reactions.length) next.event = next.reactions.at(-1)!.event;
  for (let d = next.delve; d; d = d.outside?.delve ?? null) {
    if (!d.engaged) continue;
    const id = d.engaged.id;
    d.engaged =
      next.players[rival(d.attacker)].grid.find((c) => c?.id === id) ??
      d.aside.find((c) => c.id === id) ??
      d.engaged;
  }
  const choice = choices(next, seat).find((m) => m.id === moveId);
  if (!choice) throw new RangeError("This move is unavailable.");
  choice.run();
  settle(next);
  return next;
}

/** A local table can skip a handoff only if both seats can prove this pass is forced. */
export function getAutomaticPass(state: GameState): Move | undefined {
  if (state.ability || state.winner !== null || (!state.event && state.phase !== "instant")) return;
  const seat = state.actor;
  const player = state.players[seat];
  if (!state.event && player.grid.some((card) => card && !card.forged)) return;
  // A public card can also depend on a hidden hand. For example, forging
  // Telemail Cluster must not tell another seat if a Council is all moments.
  for (const card of [player.seeker, ...player.grid]) {
    if (!card || (card !== player.seeker && !card.forged)) continue;
    for (const [i, a] of (definition(card).abilities ?? []).entries()) {
      if (
        state.event
          ? reactionEligible(state, seat, card, i, "public")
          : a.timing === "instant" && affordable(state, seat, card, i, "public")
      )
        return;
    }
  }
  if (councilMayRespond(state, seat)) return;
  const moves = getLegalMoves(state, seat);
  return moves.length === 1 && (moves[0].kind === "pass" || moves[0].kind === "passReaction")
    ? moves[0]
    : undefined;
}
