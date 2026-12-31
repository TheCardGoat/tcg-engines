import {
  adjacent,
  definition,
  detach,
  discard,
  draw,
  findCard,
  moveInGrid,
  unforge,
  resetCard,
  rival,
  slotName,
  stage,
} from "../table";
import { shuffleInto } from "./zone-choices";
import { districts, type Card, type GameState, type Move, type Seat } from "../types";

import { gridPrompt, gridMoves, applyGridMove, type GridChoice } from "./grid-choices";
export type CipherSlot =
  | "archives"
  | "front"
  | "return"
  | "council"
  | "network"
  | "unforged"
  | "scrap";

import { paymentPrompt, paymentOptions, applyPayment, type PaymentChoice } from "./payments";
import { zonePrompt, zoneOptions, applyZoneChoice, type ZoneChoice } from "./zone-choices";
import {
  privatePrompt,
  privateOptions,
  applyPrivateChoice,
  type PrivateChoice,
} from "./private-choices";
import { searchPrompt, searchOptions, applySearch, type SearchChoice } from "./search";
export type CardChoice =
  | { kind: "payOrAvoid" }
  | SearchChoice
  | PrivateChoice
  | ZoneChoice
  | PaymentChoice
  | GridChoice
  | { kind: "archiveForShift"; owner: Seat; filter: "forged" | "unforged" }
  | { kind: "returnStage" }
  | {
      kind: "stage";
      placements: { cardId: string; slot: number }[];
      handCard?: string;
      max?: 1 | 2 | 3;
      optional?: boolean;
      forged?: boolean;
    }
  | { kind: "archiveToShift" | "shift" | "archiveToRedirect" }
  | { kind: "redirect"; leftRight?: true; gridsOnly?: true }
  | { kind: "scrapToAvoid"; first?: string }
  | { kind: "scrapToRedirect" | "archiveEnds" | "shuffleMoment" }
  | { kind: "bounceRival" | "catwalk" | "gate" | "cool" | "unforge" | "discoverStaged" }
  | { kind: "transferHeat" }
  | { kind: "refund"; shards: number }
  | { kind: "cipher"; requirement: CipherSlot };

export function setChoice(state: GameState, choice: CardChoice, actor: Seat): false {
  if (!state.ability) throw new Error("A card choice requires an ability window");
  state.ability.effect = choice;
  state.actor = actor;
  return false;
}

const move = (id: string, label: string, params: Partial<Move> = {}): Move => ({
  ...params,
  id: `effect:${id}`,
  kind: "effect",
  label,
});

export function cipherSlots(state: GameState, seat: Seat, requirement: CipherSlot) {
  return state.players[seat].grid.flatMap((card, slot) => {
    if (!card) return [];
    if (requirement === "return" || requirement === "scrap") return [slot];
    const inZone =
      requirement === "front"
        ? slot < 3
        : requirement === "unforged"
          ? !card.forged
          : slot % 3 === districts.indexOf(requirement);
    return inZone && !card.exhausted ? [slot] : [];
  });
}

function returnToCouncil(state: GameState, seat: Seat, card: Card) {
  detach(state, seat, card);
  resetCard(card);
  if (state.delve?.barrierBonuses) delete state.delve.barrierBonuses[card.id];
  state.players[seat].council.push(card);
}

function gridChoice(state: GameState, owner: Seat, slot: number, verb: string): Move {
  const card = state.players[owner].grid[slot]!;
  const title = card.forged || owner === state.actor ? definition(card).name : "facedown card";
  return move(`slot:${slot}`, `${verb} ${title} · ${slotName(slot)}`, { slot, targetSeat: owner });
}

function handChoices(cards: Card[]): Move[] {
  return cards.map((card) => move(`hand:${card.id}`, definition(card).name, { cardId: card.id }));
}

export function abilityChoiceMoves(state: GameState): Move[] {
  const ability = state.ability;
  if (!ability?.effect) return [];
  const effect = ability.effect;
  const seat = ability.controller;
  const player = state.players[seat];
  const other = rival(seat);
  switch (effect.kind) {
    case "grid":
      return gridMoves(state, effect);
    case "returnStage":
      return player.grid.flatMap((c, i) => (c ? [gridChoice(state, seat, i, "Return")] : []));
    case "archiveForShift":
      return handChoices(player.council);
    case "exhaust":
    case "exhaustTotal":
    case "drawFor":
    case "spendAction":
    case "archiveOrDraw":
      return paymentOptions(state, effect);
    case "archiveGrid":
    case "archiveCouncil":
    case "recover":
    case "shuffleInto":
    case "scrapArchive":
    case "showAgent":
    case "payForUnforge":
      return zoneOptions(state, effect);
    case "archiveEnds":
      return state.players.flatMap((p, index) =>
        p.network.length
          ? [move("player:" + index, "Archive from " + p.name, { targetSeat: index === 0 ? 0 : 1 })]
          : [],
      );
    case "scrapToRedirect":
    case "scrapToAvoid":
      return handChoices(
        player.archives.filter((c) => effect.kind !== "scrapToAvoid" || c.id !== effect.first),
      );
    case "shuffleMoment":
      return handChoices(player.scrap.filter((c) => definition(c).type === "moment"));
    case "councilPayment":
    case "splitCouncil":
    case "pickPile":
    case "readPile":
    case "inspectNetwork":
    case "seeTop":
    case "stageTop":
      return privateOptions(state, effect);
    case "search":
    case "stageFound":
    case "stageDiscovered":
      return searchOptions(state, effect);
    case "payOrAvoid":
      return [
        ...(state.players[state.actor].shards >= 3 ? [move("pay", "Spend 3 shards")] : []),
        move("decline", "Allow the attacker to avoid the card"),
      ];
    case "refund":
      return [
        move("refund", "Gain " + effect.shards + " refund"),
        move("decline", "Decline refund"),
      ];
    case "transferHeat":
      return player.grid.flatMap((card, i) =>
        i % 3 === 1 && card && !card.exhausted ? [gridChoice(state, seat, i, "Exhaust")] : [],
      );
    case "stage":
      if (effect.handCard)
        return player.grid.flatMap((_, slot) =>
          effect.placements.some((p) => p.slot === slot)
            ? []
            : [move(`slot:${slot}`, `Stage in ${slotName(slot)}`, { slot, targetSeat: seat })],
        );
      return [
        ...(effect.placements.length || effect.optional ? [move("done", "Finish staging")] : []),
        ...handChoices(
          player.council.filter(
            (c) =>
              definition(c).type !== "moment" && !effect.placements.some((p) => p.cardId === c.id),
          ),
        ),
      ];
    case "archiveToShift":
    case "archiveToRedirect":
      return handChoices(player.council);
    case "shift": {
      const from = player.grid.findIndex((c) => c?.id === ability.source);
      return player.grid.flatMap((_, slot) =>
        adjacent(from, slot)
          ? [move(`slot:${slot}`, `Shift to ${slotName(slot)}`, { from, slot, targetSeat: seat })]
          : [],
      );
    }
    case "redirect": {
      const delve = state.delve!;
      const position = delve.row * 3 + districts.indexOf(delve.district);
      return Array.from({ length: 12 }, (_, slot) => slot)
        .filter(
          (slot) =>
            adjacent(slot, position) &&
            (!effect.gridsOnly || slot < 9) &&
            (!effect.leftRight || Math.floor(slot / 3) === delve.row),
        )
        .map((slot) => {
          const district = districts[slot % 3];
          const place = slot >= 9 ? `${district} district` : slotName(slot);
          return move(`slot:${slot}`, `Approach ${place}`, {
            district,
            targetSeat: rival(delve.attacker),
            ...(slot < 9 ? { slot } : {}),
          });
        });
    }
    case "bounceRival":
      return state.players[other].grid.flatMap((c, i) =>
        c ? [gridChoice(state, other, i, "Return")] : [],
      );
    case "catwalk": {
      const card = state.players[other].network[0];
      const moves = [move("done", "Leave on top")];
      if (card && definition(card).type === "moment")
        moves.push(move("archive", "Archive the moment"));
      return moves;
    }
    case "gate":
      return [
        move("decline", "Decline · defender gains 2 shards"),
        ...state.players[other].grid.flatMap((c, i) =>
          c?.forged && !c.exhausted ? [gridChoice(state, other, i, "Exhaust")] : [],
        ),
      ];
    case "cool":
      // Choosing a player is the bold requirement. After choosing, at least
      // one part of the unbolded effect must still be able to change the game.
      // https://rules.hubworldaidalon.com/docs/glossary/G/game-state/
      // https://rules.hubworldaidalon.com/docs/glossary/C/choosing/
      return state.players.flatMap((p, index) =>
        p.heat > 0 || p.network.length > 0
          ? [move(`player:${index}`, p.name, { targetSeat: index === 0 ? 0 : 1 })]
          : [],
      );
    case "unforge":
      return player.grid.flatMap((c, i) =>
        c?.forged ? [gridChoice(state, seat, i, "Unforge")] : [],
      );
    case "discoverStaged":
      return [
        move("discover", "Discover the staged card", {
          targetSeat: seat,
          slot: player.grid.findIndex((c) => c?.id === state.event?.cardId),
        }),
        move("decline", "Decline · opponent gains 3 shards"),
      ];
    case "cipher":
      return cipherSlots(state, state.actor, effect.requirement).map((slot) =>
        gridChoice(
          state,
          state.actor,
          slot,
          effect.requirement === "return"
            ? "Return"
            : effect.requirement === "scrap"
              ? "Scrap"
              : "Exhaust",
        ),
      );
  }
}

export function abilityPrompt(state: GameState): string | null {
  const ability = state.ability;
  if (!ability?.effect) return null;
  const effect = ability.effect;
  switch (effect.kind) {
    case "grid":
      return gridPrompt(effect);
    case "returnStage":
      return "Return a grid card to your Council.";
    case "archiveForShift":
      return "Archive a Council card before shifting.";
    case "exhaust":
    case "exhaustTotal":
    case "drawFor":
    case "spendAction":
    case "archiveOrDraw":
      return paymentPrompt(state, effect);
    case "archiveGrid":
    case "archiveCouncil":
    case "recover":
    case "shuffleInto":
    case "scrapArchive":
    case "showAgent":
    case "payForUnforge":
      return zonePrompt(effect);
    case "archiveEnds":
      return "Choose a player to archive the top and bottom Network cards.";
    case "scrapToAvoid":
      return effect.first
        ? "Scrap the second Archives card."
        : "Choose two cards in your Archives to scrap.";
    case "scrapToRedirect":
      return "Scrap a card from your Archives.";
    case "shuffleMoment":
      return "Shuffle a moment from your Scrap into your Network.";
    case "councilPayment":
    case "splitCouncil":
    case "pickPile":
    case "readPile":
    case "inspectNetwork":
    case "seeTop":
    case "stageTop":
      return privatePrompt(state, effect);
    case "search":
    case "stageFound":
    case "stageDiscovered":
      return searchPrompt(effect);
    case "payOrAvoid":
      return "Spend 3 shards to prevent avoidance?";
    case "refund":
      return "Take the refund for the paid scrap cost?";
    case "transferHeat":
      return "Exhaust a card in your Council path to transfer 1 heat.";
    case "catwalk": {
      const card = state.players[rival(ability.controller)].network[0];
      return card
        ? `Top of Network: ${definition(card).name} (${definition(card).type}).`
        : "The Network is empty.";
    }
    case "stage":
      if (effect.handCard) return "Choose a grid slot.";
      return effect.placements.length || effect.optional
        ? "Stage one more card or finish."
        : "Choose the first card to stage.";
    case "archiveToShift":
    case "archiveToRedirect":
      return "Choose one Council card to archive.";
    case "shift":
      return "Choose an adjacent slot for this card.";
    case "redirect":
      return "Choose an adjacent delve position.";
    case "bounceRival":
      return "Return one rival grid card to their Council.";
    case "gate":
      return "Exhaust a forged grid card or let the defender gain 2 shards.";
    case "cool":
      return "Choose a player to lose 1 heat and draw one card.";
    case "unforge":
      return "Choose your forged card to turn facedown.";
    case "discoverStaged":
      return "Discover the staged card or let its owner gain 3 shards.";
    case "cipher":
      return `Pay the cipher. ${ability.text}`;
  }
}

export function applyAbilityChoice(state: GameState, id: string): boolean {
  const ability = state.ability;
  const chosen = abilityChoiceMoves(state).find((choice) => choice.id === id);
  if (!ability?.effect || !chosen) throw new Error("Illegal card choice");
  const effect = ability.effect;
  const seat = ability.controller;
  const other = rival(seat);
  const player = state.players[seat];
  const slot = Number(id.slice("effect:slot:".length));
  const selected = id.startsWith("effect:hand:")
    ? player.council.find((c) => c.id === id.slice("effect:hand:".length))
    : undefined;
  switch (effect.kind) {
    case "grid":
      return applyGridMove(state, effect, chosen);
    case "returnStage":
      returnToCouncil(state, seat, player.grid[slot]!);
      return setChoice(state, { kind: "stage", placements: [], max: 1 }, seat);
    case "archiveForShift":
      discard(state, seat, selected!, "archive");
      return setChoice(
        state,
        { kind: "grid", order: "shift", owner: effect.owner, filter: effect.filter },
        seat,
      );
    case "exhaust":
    case "exhaustTotal":
    case "drawFor":
    case "spendAction":
    case "archiveOrDraw":
      return applyPayment(state, effect, chosen);
    case "archiveGrid":
    case "archiveCouncil":
    case "recover":
    case "shuffleInto":
    case "scrapArchive":
    case "showAgent":
    case "payForUnforge":
      return applyZoneChoice(state, effect, chosen);
    case "archiveEnds": {
      const target = chosen.targetSeat!;
      const { network } = state.players[target];
      discard(state, target, network[0], "archive");
      if (network.length) discard(state, target, network.at(-1)!, "archive");
      return true;
    }
    case "scrapToRedirect":
      discard(
        state,
        seat,
        player.archives.find((c) => c.id === chosen.cardId)!,
        "scrap",
      );
      if (state.winner !== null) return true;
      return setChoice(state, { kind: "redirect", leftRight: true }, seat);
    case "scrapToAvoid":
      if (!effect.first) return setChoice(state, { ...effect, first: chosen.cardId }, seat);
      for (const id of [effect.first, chosen.cardId]) {
        discard(
          state,
          seat,
          player.archives.find((c) => c.id === id)!,
          "scrap",
        );
        if (state.winner !== null) return true;
      }
      state.effectRequest = { type: "avoid" };
      return true;
    case "shuffleMoment":
      shuffleInto(state, seat, [player.scrap.find((c) => c.id === chosen.cardId)!]);
      return true;
    case "councilPayment":
    case "splitCouncil":
    case "pickPile":
    case "readPile":
    case "inspectNetwork":
    case "seeTop":
    case "stageTop":
      return applyPrivateChoice(state, effect, chosen);
    case "search":
    case "stageFound":
    case "stageDiscovered":
      return applySearch(state, effect, chosen);
    case "payOrAvoid":
      if (id === "effect:pay") state.players[state.actor].shards -= 3;
      else state.effectRequest = { type: "avoid" };
      return true;
    case "refund":
      if (id === "effect:refund") player.shards += effect.shards;
      return true;
    case "transferHeat":
      player.grid[slot]!.exhausted = true;
      player.heat--;
      state.players[other].heat++;
      return true;
    case "stage": {
      if (selected) return setChoice(state, { ...effect, handCard: selected.id }, seat);
      const placements = [...effect.placements];
      if (effect.handCard) placements.push({ cardId: effect.handCard, slot });
      if (id !== "effect:done" && placements.length < (effect.max ?? 2))
        return setChoice(state, { ...effect, handCard: undefined, placements }, seat);
      for (const placement of placements) {
        stage(state, seat, findCard(state, placement.cardId)!, placement.slot, effect.forged);
        if (state.winner !== null) break;
      }
      break;
    }
    case "archiveToShift":
    case "archiveToRedirect":
      discard(state, seat, selected!, "archive");
      return setChoice(
        state,
        { kind: effect.kind === "archiveToShift" ? "shift" : "redirect" },
        seat,
      );
    case "shift": {
      const from = player.grid.findIndex((c) => c?.id === ability.source);
      moveInGrid(state, seat, from, slot, "shift");
      break;
    }
    case "redirect":
      state.effectRequest = {
        type: "redirect",
        district: districts[slot % 3],
        row: Math.floor(slot / 3),
      };
      break;
    case "bounceRival":
      returnToCouncil(state, other, state.players[other].grid[slot]!);
      break;
    case "catwalk":
      if (id === "effect:archive")
        discard(state, other, state.players[other].network[0], "archive");
      break;
    case "gate":
      if (id === "effect:decline") player.shards += 2;
      else state.players[other].grid[slot]!.exhausted = true;
      break;
    case "cool": {
      const target = id === "effect:player:0" ? 0 : 1;
      state.players[target].heat = Math.max(0, state.players[target].heat - 1);
      draw(state, target);
      break;
    }
    case "unforge":
      const card = player.grid[slot]!;
      unforge(state, card);
      draw(state, seat);
      break;
    case "discoverStaged":
      if (id === "effect:decline") player.shards += 3;
      else state.effectRequest = { type: "discover", owner: seat, cardId: state.event!.cardId! };
      break;
    case "cipher": {
      const card = state.players[state.actor].grid[slot]!;
      if (effect.requirement === "scrap") discard(state, state.actor, card, "scrap");
      else if (effect.requirement === "return") returnToCouncil(state, state.actor, card);
      else card.exhausted = true;
      break;
    }
  }
  return true;
}
