import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { domains, type Power } from "@tcg/riftbound-types";
import { createInstance } from "./setup.ts";
import { recordMoveLog } from "./move-log.ts";
import { shuffle } from "./random.ts";
import type { ActionResult, CardInstance, GameState, Location, PlayerId } from "./types.ts";
export type CorrectionZone =
  | "hand"
  | "board"
  | "trash"
  | "banished"
  | "deck"
  | "runeDeck"
  | "champion";
export type CorrectionEnergyPool = "energy" | "spellEnergy" | "showdownEnergy" | "unitEnergy";
export type CorrectionPowerPool = "power" | "spellPower" | "gearPower" | "permanentPlayPower";
export type RiftboundCorrection =
  | { kind: "score" | "xp"; player: PlayerId; value: number }
  | { kind: "energy"; player: PlayerId; value: number; pool?: CorrectionEnergyPool }
  | { kind: "power"; player: PlayerId; value: number; domain: Power; pool: CorrectionPowerPool }
  | {
      kind: "clearResources" | "readyAll" | "resetPlayerUsage" | "clearPlayerEffects";
      player: PlayerId;
    }
  | {
      kind: "card";
      card: string;
      damage: number;
      buff: number;
      ready: boolean;
      stunned?: boolean;
      empowermentCount?: number;
    }
  | { kind: "might"; card: string; value: number }
  | { kind: "resetUsage" | "detach" | "removeToken" | "clearCardEffects"; card: string }
  | { kind: "location"; card: string; location: Location }
  | {
      kind: "move";
      card: string;
      zone: CorrectionZone;
      location?: Location;
      position: "top" | "bottom";
    }
  | { kind: "draw" | "channel"; player: PlayerId; value: number }
  | {
      kind: "shuffle";
      player: PlayerId;
      zone: "deck" | "runeDeck";
      /** Rule 701.4: the judge selects zero-based slots to randomize after assessing both players' knowledge. */
      remedySlots?: readonly number[];
    }
  | { kind: "control"; card: string; player: PlayerId }
  | { kind: "attach"; card: string; host: string }
  | { kind: "face"; card: string; hidden: boolean; location: Location }
  | { kind: "battlefield"; location: Location; player?: PlayerId }
  | { kind: "token"; cardId: string; player: PlayerId; location: Location }
  | { kind: "clearResolution" }
  | { kind: "turn"; player: PlayerId; priority: PlayerId; value: number };
export { RIFTBOUND_CORRECTION_MOVE_TYPES } from "./correction-types.ts";
export function canCorrectRiftbound(s: GameState): boolean {
  return ["main", "start", "end"].includes(s.phase) && !s.winner;
}
export function correctionBoardSettled(s: GameState): boolean {
  return (
    !s.prompt &&
    !s.resolution &&
    !s.suspendedAction &&
    !s.chain.length &&
    !s.triggers.length &&
    !s.tasks.length &&
    !s.showdown &&
    !s.pendingPlays?.length
  );
}
function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message);
}
/** Trusted runtimes gate permission; edits are atomic and emit no gameplay triggers. */
export function applyRiftboundCorrection(
  state: GameState,
  actor: PlayerId,
  command: RiftboundCorrection,
): ActionResult {
  const reject = (error: string): ActionResult => ({ ok: false, state, error });
  if ((actor !== "p1" && actor !== "p2") || !canCorrectRiftbound(state))
    return reject("Corrections require an active game.");
  if (command.kind !== "clearResolution" && !correctionBoardSettled(state))
    return reject("Clear the pending resolution before editing this board.");
  const next = structuredClone(state);
  const number = (v: number, min = 0, max = 99) => {
    check(
      Number.isSafeInteger(v) && v >= min && v <= max,
      `Use a whole number from ${min} to ${max}.`,
    );
    return v;
  };
  const player = (id: PlayerId) => {
    check(id === "p1" || id === "p2", "Unknown player.");
    return next.players[id];
  };
  const known = (id: string) => {
    const c = next.cards[id];
    check(
      c &&
        (["board", "trash", "banished", "champion", "legend"].includes(c.zone) ||
          (c.zone === "hand" && c.owner === actor) ||
          (c.zone === "hidden" && c.controller === actor)),
      "Choose a public card or your own private card.",
    );
    return c;
  };
  const board = (id: string) => {
    const c = known(id);
    check(c.zone === "board", "Choose a public board card.");
    return c;
  };
  const location = (id: Location, controller: PlayerId) => {
    check(
      id === `${controller}:base` || next.battlefields.some((f) => f.id === id),
      "Use an existing battlefield or the controller's base.",
    );
    return id;
  };
  const children = (c: CardInstance) =>
    Object.values(next.cards).filter(
      (g) => g.zone === "board" && g.attachedTo?.id === c.id && g.attachedTo.version === c.version,
    );
  const detach = (c: CardInstance) => {
    if (!c.attachedTo) return;
    const host = next.cards[c.attachedTo.id];
    if (host?.version === c.attachedTo.version && host.copyLayers) {
      host.copyLayers = host.copyLayers.filter(
        (layer) => layer.attachment?.id !== c.id || layer.attachment.version !== c.version,
      );
      const latest = host.copyLayers.at(-1);
      host.copiedCard = latest ? { cardId: latest.cardId, instance: latest.instance } : undefined;
      host.abilityTimestamp = latest?.instance ?? host.preCopyAbilityTimestamp;
    }
    delete c.attachedTo;
    delete c.copiedText;
  };
  const move = (
    c: CardInstance,
    zone: CorrectionZone | "removed",
    destination?: Location,
    order: "top" | "bottom" = "top",
  ) => {
    const d = getGameplayCard(c.cardId);
    check(d.kind !== "legend", "The registered legend cannot change zones.");
    check(zone !== "runeDeck" || d.kind === "rune", "Only runes can enter the rune deck.");
    check(
      zone !== "deck" || (d.kind !== "rune" && !d.token),
      "This card cannot enter the main deck.",
    );
    check(
      zone !== "champion" ||
        (next.players[c.owner].chosenChampion === c.id &&
          !Object.values(next.cards).some(
            (o) => o.id !== c.id && o.owner === c.owner && o.zone === "champion",
          )),
      "Return only the registered champion to its empty zone.",
    );
    check(
      !d.token || zone === "board" || zone === "removed",
      "Remove a token instead of putting it into a pile.",
    );
    check(zone !== "board" || d.kind !== "spell", "A spell cannot be placed on the board.");
    detach(c);
    children(c).forEach((g) => {
      detach(g);
      g.location = `${g.controller}:base`;
    });
    for (const seat of ["p1", "p2"] as const)
      for (const pile of ["deck", "runeDeck", "hand", "trash"] as const)
        next.players[seat][pile] = next.players[seat][pile].filter((id) => id !== c.id);
    const fresh = createInstance(next, c.cardId, c.owner, zone);
    delete next.cards[fresh.id];
    fresh.id = c.id;
    fresh.version = c.version + 1;
    fresh.controller = zone === "board" ? c.controller : c.owner;
    if (zone === "board" && d.kind !== "rune")
      fresh.location = location(destination ?? `${fresh.controller}:base`, fresh.controller);
    next.cards[c.id] = fresh;
    if (zone === "deck" || zone === "runeDeck" || zone === "hand" || zone === "trash") {
      if (order === "top") next.players[c.owner][zone].unshift(c.id);
      else next.players[c.owner][zone].push(c.id);
    }
  };
  try {
    switch (command.kind) {
      case "score":
        player(command.player).points = number(command.value);
        break;
      case "xp":
        player(command.player).xp = number(command.value);
        break;
      case "energy": {
        const pool = command.pool ?? "energy";
        check(
          ["energy", "spellEnergy", "showdownEnergy", "unitEnergy"].includes(pool),
          "Unknown Energy pool.",
        );
        player(command.player)[pool] = number(command.value);
        break;
      }
      case "power": {
        check(
          [...domains, "universal"].includes(command.domain) &&
            ["power", "spellPower", "gearPower", "permanentPlayPower"].includes(command.pool),
          "Unknown Power pool/domain.",
        );
        const p = player(command.player);
        (p[command.pool] ??= {})[command.domain] = number(command.value);
        break;
      }
      case "clearResources": {
        const p = player(command.player);
        p.energy = p.spellEnergy = p.showdownEnergy = p.unitEnergy = 0;
        p.power = {};
        p.spellPower = {};
        p.gearPower = {};
        p.permanentPlayPower = {};
        break;
      }
      case "card": {
        const c = board(command.card);
        check(
          typeof command.ready === "boolean" &&
            (command.stunned === undefined || typeof command.stunned === "boolean"),
          "Invalid readiness/stun value.",
        );
        c.damage = number(command.damage);
        delete c.damageBy;
        c.buff = number(command.buff);
        c.ready = command.ready;
        if (command.stunned !== undefined) c.stunned = command.stunned;
        if (command.empowermentCount !== undefined) {
          c.empowermentCount = number(command.empowermentCount);
          c.empowered = c.empowermentCount > 0;
        }
        break;
      }
      case "might":
        board(command.card).modifiers = [{ amount: number(command.value, -99) }];
        break;
      case "readyAll":
        player(command.player);
        Object.values(next.cards)
          .filter((c) => c.controller === command.player && c.zone === "board")
          .forEach((c) => {
            c.ready = true;
          });
        break;
      case "resetUsage": {
        const c = known(command.card);
        check(c.zone === "board" || c.zone === "legend", "Choose a board card or legend.");
        c.usedAbilities = [];
        c.movesThisTurn = 0;
        c.conqueredThisTurn = false;
        next.performedTriggers = next.performedTriggers?.filter((t) => t.source.id !== c.id);
        break;
      }
      case "resetPlayerUsage": {
        const p = player(command.player);
        p.played = 0;
        p.playedTags = [];
        p.finalizedKinds = [];
        p.nonTokenGearPlayedThisTurn = 0;
        p.gearAbilitiesFinalizedThisTurn = 0;
        p.finalized = 0;
        p.finalizedCards = [];
        p.finalizedSpells = [];
        p.friendlySpellTargetLocations = [];
        p.nonTokenUnitPlayLocations = [];
        p.unitOrGearPlayLocations = [];
        p.unitOrGearFinalizationLocations = [];
        p.nonTokenUnitDeathLocations = [];
        p.battlefieldAbilitiesUsed = [];
        p.unitOrGearPlayedToBattlefield = false;
        p.enemyTargetsThisTurn = 0;
        p.enemyUnitTargetsThisTurn = 0;
        p.discardedThisTurn = 0;
        p.burnedThisTurn = 0;
        p.cardsDrawnThisTurn = 0;
        p.powerSpentThisTurn = 0;
        p.maximumSpellEnergySpentThisTurn = 0;
        p.xpGainedThisTurn = 0;
        p.unitsDiedThisTurn = 0;
        p.gearDiedThisTurn = 0;
        p.tokensDiedThisTurn = 0;
        p.unitsOrGearDiedThisTurn = 0;
        p.unitsDiedInBeginningThisTurn = 0;
        p.scored = [];
        p.conqueredThisTurn = [];
        p.holdPointsThisTurn = 0;
        break;
      }
      case "location": {
        const c = board(command.card);
        check(
          ["unit", "gear"].includes(getGameplayCard(c.cardId).kind) && !c.attachedTo,
          "Move a unit or unattached gear.",
        );
        c.location = location(command.location, c.controller);
        children(c).forEach((g) => {
          g.location = c.location;
        });
        break;
      }
      case "move":
        check(
          ["hand", "board", "trash", "banished", "deck", "runeDeck", "champion"].includes(
            command.zone,
          ) && ["top", "bottom"].includes(command.position),
          "Invalid destination.",
        );
        move(known(command.card), command.zone, command.location, command.position);
        break;
      case "draw":
      case "channel": {
        const p = player(command.player),
          amount = number(command.value, 1),
          pile = command.kind === "draw" ? "deck" : "runeDeck";
        check(p[pile].length >= amount, "Not enough cards in that deck.");
        p[pile]
          .slice(0, amount)
          .forEach((id) =>
            move(next.cards[id]!, command.kind === "draw" ? "hand" : "board", undefined, "bottom"),
          );
        break;
      }
      case "shuffle": {
        const p = player(command.player);
        check(command.zone === "deck" || command.zone === "runeDeck", "Choose a deck.");
        const deck = p[command.zone];
        if (command.remedySlots === undefined) {
          p[command.zone] = shuffle(next, deck);
          break;
        }
        const slots = command.remedySlots;
        check(
          Array.isArray(slots) &&
            new Set(slots).size === slots.length &&
            Array.from(slots).every((i) => Number.isInteger(i) && i >= 0 && i < deck.length),
          "Choose distinct positions in the current deck.",
        );
        const positions = [...slots].sort((a, b) => a - b);
        const randomized = shuffle(
          next,
          positions.map((i) => deck[i]),
        );
        positions.forEach((i, index) => {
          deck[i] = randomized[index];
        });
        break;
      }
      case "control": {
        player(command.player);
        const c = board(command.card);
        check(!c.attachedTo, "Change the host's controller.");
        for (const entry of [c, ...children(c)]) {
          entry.controller = command.player;
          delete entry.controlBase;
          delete entry.controlEffects;
          if (entry.location?.endsWith(":base")) entry.location = `${command.player}:base`;
        }
        break;
      }
      case "attach": {
        const c = board(command.card),
          host = board(command.host);
        check(
          getGameplayCard(c.cardId).kind === "gear" &&
            getGameplayCard(host.cardId).kind === "unit" &&
            c.id !== host.id &&
            c.controller === host.controller,
          "Attach friendly gear to a friendly unit.",
        );
        detach(c);
        c.attachedTo = { id: host.id, version: host.version, turn: next.turn };
        c.location = host.location;
        break;
      }
      case "detach": {
        const c = board(command.card);
        check(!!c.attachedTo, "This card is not attached.");
        detach(c);
        break;
      }
      case "face": {
        const c = known(command.card);
        check(
          typeof command.hidden === "boolean" && getGameplayCard(c.cardId).kind === "unit",
          "Choose a unit and face.",
        );
        check(
          next.battlefields.some((f) => f.id === command.location),
          "Hidden units require an existing battlefield.",
        );
        check(
          c.zone === "board" || (c.zone === "hidden" && c.controller === actor),
          "Only the controller can reveal a hidden card.",
        );
        check(!c.attachedTo && !children(c).length, "Detach gear before changing a unit's face.");
        c.zone = command.hidden ? "hidden" : "board";
        c.location = command.location;
        c.hiddenTurn = command.hidden ? next.turn : undefined;
        break;
      }
      case "battlefield": {
        const f = next.battlefields.find((f) => f.id === command.location);
        check(f, "Unknown battlefield.");
        if (command.player) player(command.player);
        f.controller = command.player;
        delete f.contested;
        break;
      }
      case "token": {
        player(command.player);
        const d = getGameplayCard(command.cardId);
        check(
          d.token && d.behavior && ["unit", "gear"].includes(d.kind),
          "Choose an implemented unit or gear token.",
        );
        const c = createInstance(next, command.cardId, command.player, "board");
        c.location = location(command.location, command.player);
        break;
      }
      case "removeToken": {
        const c = board(command.card);
        check(getGameplayCard(c.cardId).token, "Only tokens can be removed.");
        move(c, "removed");
        break;
      }
      case "clearCardEffects": {
        const c = board(command.card);
        c.modifiers = [];
        c.granted = {};
        c.persistentGranted = {};
        c.combatGranted = {};
        delete c.baseMightThisTurn;
        delete c.grantedTriggers;
        delete c.grantedActivated;
        delete c.enemyUntargetableThisTurn;
        delete c.nextDamagePreventions;
        delete c.deathReplacements;
        delete c.damageDoublings;
        delete c.cannotMoveThisTurn;
        delete c.cannotMoveBy;
        delete c.grantedFlow;
        delete c.assaultFromShield;
        delete c.baseMightSetAt;
        delete c.skipMoves;
        delete c.addedTags;
        break;
      }
      case "clearPlayerEffects": {
        const p = player(command.player);
        delete p.playAllowances;
        delete p.nextUnitPlays;
        delete p.nextCardDiscounts;
        delete p.nextSpellDiscount;
        delete p.nextSpellDamage;
        delete p.nextSpellRepeat;
        delete p.buffBonus;
        delete p.nonTokenUnitCostIncrease;
        delete p.cannotPlay;
        delete p.cannotPlaySpells;
        delete p.freeHide;
        delete p.enterReadyThisTurn;
        delete p.skipConquerPoints;
        delete p.visibleHiddenOf;
        p.enterReady = false;
        break;
      }
      case "clearResolution": {
        Object.values(next.cards)
          .filter((c) => c.zone === "chain")
          .forEach((c) => move(c, "trash"));
        next.chain = [];
        next.triggers = [];
        next.tasks = [];
        next.orderedTriggers = [];
        next.pendingPlays = [];
        delete next.prompt;
        delete next.resolution;
        delete next.suspendedAction;
        delete next.showdown;
        delete next.chainOrigin;
        delete next.expiration;
        Object.values(next.cards).forEach((c) => {
          c.modifiers = c.modifiers.filter((m) => m.duration !== "combat");
          if (c.combatGranted) c.combatGranted = {};
        });
        next.phase = "main";
        delete next.startPhase;
        next.passes = 0;
        next.priority = next.turnPlayer;
        break;
      }
      case "turn":
        player(command.player);
        player(command.priority);
        next.turnPlayer = command.player;
        next.priority = command.priority;
        next.turn = number(command.value, 1, 10000);
        next.phase = "main";
        delete next.startPhase;
        next.passes = 0;
        break;
      default:
        return reject("Unsupported correction.");
    }
  } catch (error) {
    return reject(error instanceof Error ? error.message : "Invalid correction.");
  }
  // References to departed incarnations must not keep derived objects/effects alive.
  for (const c of Object.values(next.cards)) {
    if (c.createdBy && c.zone !== "removed") {
      const source = next.cards[c.createdBy.id];
      if (source?.zone !== "board" || source.version !== c.createdBy.version) {
        c.zone = "removed";
        c.version++;
      }
    }
    if (c.zone === "board" && c.controlEffects?.some((e) => e.untilSourceLeaves)) {
      const active = c.controlEffects.filter((e) => {
        const ref = e.untilSourceLeaves;
        return (
          !ref ||
          (next.cards[ref.id]?.zone === "board" && next.cards[ref.id]?.version === ref.version)
        );
      });
      if (active.length !== c.controlEffects.length) {
        c.controlEffects = active;
        const controller = active.at(-1)?.controller ?? c.controlBase ?? c.owner;
        for (const entry of [c, ...children(c)]) {
          entry.controller = controller;
          if (entry.location?.endsWith(":base")) entry.location = `${controller}:base`;
        }
      }
    }
  }
  if (command.kind === "shuffle" && command.remedySlots === undefined)
    next.events.push({
      sequence: next.events.length + 1,
      type: "shuffled",
      player: command.player,
      deck: command.zone,
    });
  next.events.push({ sequence: next.events.length + 1, type: "manual_correction", actor });
  recordMoveLog(next, state, actor, { type: "manualCorrection", command });
  return { ok: true, state: next };
}
