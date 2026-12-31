import { canShowThree, councilWorth } from "./private-choices";
import { combinedScrap, paymentTotal } from "./payments";
import { gridTargets } from "./grid-choices";
import { cipherSlots, setChoice, type CipherSlot } from "./choices";
import { archiveTop, rival } from "../table";
import type { Card, GameState, Seat } from "../types";

function gridCipher(card: Card): CipherSlot | undefined {
  switch (card.def) {
    case "PRC-035":
    case "PRC-013":
      return "archives";
    case "PRC-019":
      return "front";
    case "PRC-024":
      return "council";
    case "PRC-104":
      return "unforged";
    case "PRC-094":
      return "network";
    case "PRC-098":
      return "scrap";
    case "PRC-112":
      return "return";
  }
}

export function canFulfillCipher(state: GameState, attacker: Seat, card: Card): boolean {
  switch (card.def) {
    case "PRC-021":
    case "PRC-063":
      return state.players[attacker].actions > 0;
    case "PRC-076":
    case "PRC-119":
      return paymentTotal(state, attacker, "scrap") >= 4;
    case "PRC-053":
      return state.players[attacker].network.length >= 3;
    case "PRC-080":
      return state.players[attacker].archives.length > 0;
    case "PRC-084":
      return state.players[attacker].council.length > 0;
    case "PRC-010":
      return councilWorth(state.players[attacker].council) >= 2;
    case "PRC-040":
      return canShowThree(state.players[attacker].council);
    case "PRC-087":
      return councilWorth(state.players[attacker].council) >= 3;
    case "PRC-031":
      return state.players[rival(attacker)].heat > 0;
    case "PRC-032":
      return (
        gridTargets(state, attacker, "front").length > 0 &&
        gridTargets(state, attacker, "back").length > 0
      );
    case "PRC-106":
      return gridTargets(state, attacker, "highest").length > 0;
  }
  const requirement = gridCipher(card);
  if (requirement) return cipherSlots(state, attacker, requirement).length > 0;
  return card.def !== "PRC-016" || !state.players[attacker].seeker.exhausted;
}

export function payCipher(state: GameState, attacker: Seat, card: Card): boolean {
  if (!canFulfillCipher(state, attacker, card)) throw new Error("Cannot fulfil this cipher");
  switch (card.def) {
    case "PRC-021":
    case "PRC-063":
      state.players[attacker].actions--;
      return true;
    case "PRC-068":
      state.players[attacker].heat++;
      return true;
    case "PRC-076":
    case "PRC-119":
      return setChoice(state, combinedScrap(), attacker);
    case "PRC-053":
      archiveTop(state, attacker, 3);
      return true;
    case "PRC-080":
      return setChoice(state, { kind: "scrapArchive" }, attacker);
    case "PRC-084":
      return setChoice(state, { kind: "archiveCouncil", follow: "none" }, attacker);
    case "PRC-010":
    case "PRC-087":
      return setChoice(
        state,
        {
          kind: "councilPayment",
          purpose: "scrap",
          minimum: card.def === "PRC-010" ? 2 : 3,
          marked: [],
        },
        attacker,
      );
    case "PRC-040":
      return setChoice(
        state,
        { kind: "councilPayment", purpose: "show", minimum: 3, marked: [] },
        attacker,
      );
    case "PRC-031":
      state.players[rival(attacker)].heat--;
      state.players[attacker].heat++;
      return true;
    case "PRC-032":
      return setChoice(
        state,
        { kind: "grid", order: "swap", owner: attacker, filter: "front", back: true },
        attacker,
      );
    case "PRC-106":
      return setChoice(
        state,
        { kind: "grid", order: "unforge", owner: attacker, filter: "highest" },
        attacker,
      );
  }
  const requirement = gridCipher(card);
  if (requirement) return setChoice(state, { kind: "cipher", requirement }, attacker);
  if (card.def === "PRC-016") state.players[attacker].seeker.exhausted = true;
  return true;
}
