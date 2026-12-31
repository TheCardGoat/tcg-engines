import {
  definition,
  discard,
  draw,
  playerName,
  rememberFaces,
  rival,
  slotName,
  stage,
} from "../table";
import type { Card, GameState, Move, Seat } from "../types";

type CouncilPayment = {
  kind: "councilPayment";
  purpose: "show" | "scrap";
  minimum: number;
  marked: string[];
};
export type PrivateChoice =
  | CouncilPayment
  | { kind: "splitCouncil"; first: string[] }
  | { kind: "pickPile"; first: string[] }
  | { kind: "readPile"; cards: string[] }
  | { kind: "inspectNetwork" }
  | { kind: "seeTop"; owner: Seat; assembly?: true }
  | { kind: "stageTop" };

export function canShowThree(cards: Card[]) {
  return cards.some(
    (c) => cards.filter((other) => definition(other).type === definition(c).type).length >= 3,
  );
}
export function councilWorth(cards: Card[]) {
  return cards.reduce((sum, c) => sum + (definition(c).cost ?? 0), 0);
}
function paymentOptions(cards: Card[], plan: CouncilPayment): Move[] {
  const selected = cards.filter((c) => plan.marked.includes(c.id));
  const options: Move[] = [];
  if (plan.purpose === "show" ? selected.length === 3 : councilWorth(selected) >= plan.minimum) {
    options.push({
      kind: "effect",
      id: "effect:pay",
      label: plan.purpose === "show" ? "Show the three cards" : "Scrap the marked cards",
    });
  }
  for (const card of cards) {
    const type = definition(card).type;
    const marked = plan.marked.includes(card.id);
    if (
      plan.purpose === "show" &&
      !marked &&
      (selected.length >= 3 ||
        (selected.length && definition(selected[0]).type !== type) ||
        cards.filter((c) => definition(c).type === type).length < 3)
    )
      continue;
    options.push({
      kind: "effect",
      id: "effect:council:" + card.id,
      cardId: card.id,
      selected: marked,
      label: (marked ? "Remove " : "Select ") + definition(card).name,
    });
  }
  return options;
}
function toggle(ids: string[], id: string) {
  const i = ids.indexOf(id);
  if (i >= 0) ids.splice(i, 1);
  else ids.push(id);
}

export function privateOptions(state: GameState, plan: PrivateChoice): Move[] {
  const p = state.players[state.actor];
  const owner = rival(state.actor);
  const other = state.players[owner];
  const options: Move[] = [];
  const add = (id: string, label: string, details: Partial<Move> = {}) =>
    options.push({ id: "effect:" + id, kind: "effect", label, ...details });
  switch (plan.kind) {
    case "councilPayment":
      return paymentOptions(p.council, plan);
    case "splitCouncil":
      if (plan.first.length > 0 && (plan.first.length < p.council.length || p.council.length === 1))
        add("divide", "Confirm the piles");
      for (const c of p.council) {
        const marked = plan.first.includes(c.id);
        add(
          "council:" + c.id,
          (marked ? "Move to pile two · " : "Move to pile one · ") + definition(c).name,
          { cardId: c.id, selected: marked },
        );
      }
      break;
    case "pickPile":
      add("one", "First pile · " + plan.first.length);
      if (other.council.length > plan.first.length)
        add("two", "Second pile · " + (other.council.length - plan.first.length));
      break;
    case "readPile":
      for (const [index, id] of plan.cards.entries()) {
        const c = other.council.find((c) => c.id === id)!;
        add("archive:" + index, "Archive " + definition(c).name);
      }
      break;
    case "inspectNetwork":
      for (const targetSeat of [0, 1] as const)
        if (state.players[targetSeat].network.length)
          add("player:" + targetSeat, "Inspect " + playerName(state, targetSeat) + "’s Network", {
            targetSeat,
          });
      break;
    case "seeTop": {
      const card = state.players[plan.owner].network[0];
      add("draw", plan.assembly ? "Draw this card" : "Add this card to the Council");
      if (plan.assembly) {
        add("return", "Leave the card on top");
        if (definition(card).type !== "moment") add("stage", "Stage this card");
      }
      break;
    }
    case "stageTop":
      for (const slot of p.grid.keys())
        add("slot:" + slot, "Stage in " + slotName(slot), { slot, targetSeat: state.actor });
      break;
  }
  return options;
}

export function privatePrompt(state: GameState, plan: PrivateChoice) {
  switch (plan.kind) {
    case "councilPayment":
      return plan.purpose === "show"
        ? "Choose three cards of one type to show."
        : "Select cards to scrap · " +
            councilWorth(
              state.players[state.actor].council.filter((c) => plan.marked.includes(c.id)),
            ) +
            " / " +
            plan.minimum +
            " shards.";
    case "splitCouncil":
      return "Choose the cards for pile one. The rest form pile two.";
    case "pickPile":
      return "Choose a pile to inspect.";
    case "readPile":
      return "Choose one card in this pile to archive.";
    case "inspectNetwork":
      return "Choose a player whose Network to inspect.";
    case "seeTop":
      return "Top of the Network · " + definition(state.players[plan.owner].network[0]).name;
    case "stageTop":
      return "Choose a slot for " + definition(state.players[state.actor].network[0]).name + ".";
  }
}

export function applyPrivateChoice(state: GameState, plan: PrivateChoice, move: Move): boolean {
  const actor = state.actor;
  const p = state.players[actor];
  const other = rival(actor);
  const ability = state.ability!;
  switch (plan.kind) {
    case "councilPayment": {
      if (move.cardId) {
        toggle(plan.marked, move.cardId);
        return false;
      }
      const selected = p.council.filter((c) => plan.marked.includes(c.id));
      if (plan.purpose === "show") {
        state.log.push(
          playerName(state, actor) +
            " showed " +
            selected.map((c) => definition(c).name).join(", ") +
            ".",
        );
        // Record at most the number of copies shown together.
        const known = [...(p.knownDistricts?.council ?? [])];
        for (const c of selected) {
          const i = known.indexOf(c.def);
          if (i >= 0) known.splice(i, 1);
          else rememberFaces(p, "council", [c]);
        }
      } else
        for (const c of selected) {
          discard(state, actor, c, "scrap");
          if (state.winner !== null) break;
        }
      break;
    }
    case "splitCouncil":
      if (move.cardId) {
        toggle(plan.first, move.cardId);
        return false;
      }
      ability.effect = { kind: "pickPile", first: plan.first };
      state.actor = other;
      return false;
    case "pickPile":
      ability.effect = {
        kind: "readPile",
        cards: state.players[other].council
          .filter((c) => plan.first.includes(c.id) === (move.id === "effect:one"))
          .map((c) => c.id),
      };
      return false;
    case "readPile": {
      const chosen = plan.cards[Number(move.id.slice("effect:archive:".length))];
      discard(
        state,
        other,
        state.players[other].council.find((c) => c.id === chosen)!,
        "archive",
      );
      break;
    }
    case "inspectNetwork":
      ability.effect = { kind: "seeTop", owner: move.targetSeat! };
      return false;
    case "seeTop":
      if (move.id === "effect:stage") {
        ability.effect = { kind: "stageTop" };
        return false;
      }
      if (move.id === "effect:draw") draw(state, plan.owner);
      break;
    case "stageTop":
      stage(state, actor, p.network[0], move.slot!);
      break;
  }
  return true;
}
