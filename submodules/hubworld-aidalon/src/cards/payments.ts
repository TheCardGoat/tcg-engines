import { definition, discard, draw, randomIndex, rival, slotName } from "../table";
import type { GameState, Move, Seat } from "../types";
import { effectiveBarrier, effectiveScrap } from "./modifiers";

export type ExhaustTarget =
  | "front"
  | "back"
  | "network"
  | "source"
  | "obstacle"
  | "unforged"
  | "any";
type Decline = "end" | "heat";
export type PaymentChoice =
  | {
      kind: "exhaust";
      filter: ExhaustTarget;
      owner: Seat;
      decline?: Decline;
      reward?: "giveHeat" | "cool" | "threeShards" | "fourShards";
    }
  | {
      kind: "exhaustTotal";
      value: "scrap" | "barrier" | "count";
      minimum: number;
      marked: number[];
      decline?: "end";
    }
  | { kind: "spendAction" | "archiveOrDraw" }
  | { kind: "drawFor"; count: number };

export function exhaustible(state: GameState, owner: Seat, filter: ExhaustTarget) {
  return state.players[owner].grid.flatMap((c, i) => {
    if (!c || c.exhausted) return [];
    switch (filter) {
      case "front":
        return i < 3 ? [i] : [];
      case "back":
        return i >= 6 ? [i] : [];
      case "network":
        return i % 3 === 2 ? [i] : [];
      case "unforged":
        return !c.forged ? [i] : [];
      case "obstacle":
      case "source":
        return c.forged && definition(c).type === filter ? [i] : [];
      case "any":
        return [i];
    }
  });
}

type TotalChoice = Extract<PaymentChoice, { kind: "exhaustTotal" }>;
export function paymentTotal(
  state: GameState,
  seat: Seat,
  value: TotalChoice["value"],
  marked?: number[],
) {
  return state.players[seat].grid.reduce((sum, c, i) => {
    if (!c || c.exhausted || (marked && !marked.includes(i))) return sum;
    if (value === "count") return sum + 1;
    if (!c.forged) return sum;
    return (
      sum + (value === "scrap" ? effectiveScrap(state, seat, c) : effectiveBarrier(state, seat, c))
    );
  }, 0);
}
function slotOption(state: GameState, seat: Seat, slot: number, marked?: boolean): Move {
  const c = state.players[seat].grid[slot]!;
  const name = seat === state.actor || c.forged ? definition(c).name : "facedown card";
  return {
    id: "effect:slot:" + slot,
    slot,
    kind: "effect",
    targetSeat: seat,
    selected: marked,
    label: (marked ? "Remove " : "Exhaust ") + name + " · " + slotName(slot),
  };
}

export function paymentOptions(state: GameState, plan: PaymentChoice): Move[] {
  const seat = state.actor;
  const p = state.players[seat];
  const options: Move[] = [];
  const add = (id: string, label: string) =>
    options.push({ id: "effect:" + id, label, kind: "effect" });
  switch (plan.kind) {
    case "drawFor":
      for (const s of [0, 1] as const)
        if (state.players[s].network.length)
          options.push({
            id: "effect:player:" + s,
            kind: "effect",
            targetSeat: s,
            label: s === seat ? "Draw for yourself" : "Draw for your opponent",
          });
      break;
    case "archiveOrDraw":
      if (p.council.length >= 2) add("archive", "Archive two random Council cards");
      add("decline", "Draw up to four cards");
      break;
    case "spendAction":
      if (p.actions > 0) add("pay", "Spend one action");
      add("decline", "Let your opponent gain an action");
      break;
    case "exhaust":
      for (const slot of exhaustible(state, plan.owner, plan.filter))
        options.push(slotOption(state, plan.owner, slot));
      if (plan.decline) add("decline", plan.decline === "end" ? "End the delve" : "Gain one heat");
      break;
    case "exhaustTotal": {
      const current = paymentTotal(state, seat, plan.value, plan.marked);
      const enough = plan.value === "count" ? current === plan.minimum : current >= plan.minimum;
      if (enough) add("pay", "Exhaust the selected cards");
      if (paymentTotal(state, seat, plan.value) >= plan.minimum) {
        for (const [slot, c] of p.grid.entries()) {
          const selected = plan.marked.includes(slot);
          if (
            !c ||
            c.exhausted ||
            (plan.value !== "count" && !c.forged) ||
            (plan.value === "count" && enough && !selected)
          )
            continue;
          options.push(slotOption(state, seat, slot, selected));
        }
      }
      if (plan.decline) add("decline", "End the delve");
      break;
    }
  }
  return options;
}

export function paymentPrompt(state: GameState, plan: PaymentChoice): string {
  switch (plan.kind) {
    case "drawFor":
      return "Choose the player who draws " + plan.count + ".";
    case "archiveOrDraw":
      return "Archive two random Council cards or draw four cards?";
    case "spendAction":
      return "Spend one action or let the defender gain one?";
    case "exhaust":
      return plan.decline ? "Exhaust an eligible card or decline." : "Choose a card to exhaust.";
    case "exhaustTotal":
      return (
        "Select cards to exhaust · " +
        plan.value +
        " " +
        paymentTotal(state, state.actor, plan.value, plan.marked) +
        " / " +
        plan.minimum
      );
  }
}

export function applyPayment(state: GameState, plan: PaymentChoice, move: Move): boolean {
  const actor = state.actor;
  const player = state.players[actor];
  const other = state.players[rival(actor)];
  const decline = move.id === "effect:decline";
  switch (plan.kind) {
    case "drawFor":
      draw(state, move.targetSeat!, plan.count);
      break;
    case "archiveOrDraw":
      if (decline) draw(state, actor, 4);
      else
        for (let n = 0; n < 2; n++)
          discard(
            state,
            actor,
            player.council[randomIndex(state, player.council.length)],
            "archive",
          );
      break;
    case "spendAction":
      if (decline) other.actions++;
      else player.actions--;
      break;
    case "exhaust":
      if (decline) {
        if (plan.decline === "end") state.effectRequest = { type: "endDelve" };
        else player.heat++;
      } else {
        state.players[plan.owner].grid[move.slot!]!.exhausted = true;
        switch (plan.reward) {
          case "giveHeat":
            other.heat++;
            break;
          case "cool":
            player.heat--;
            break;
          case "threeShards":
            player.shards += 3;
            break;
          case "fourShards":
            player.shards += 4;
            break;
        }
      }
      break;
    case "exhaustTotal":
      if (decline) {
        state.effectRequest = { type: "endDelve" };
        break;
      }
      if (move.slot !== undefined) {
        const index = plan.marked.indexOf(move.slot);
        if (index < 0) plan.marked.push(move.slot);
        else plan.marked.splice(index, 1);
        return false;
      }
      for (const slot of plan.marked) player.grid[slot]!.exhausted = true;
      if (plan.value === "barrier")
        discard(state, rival(actor), other.grid[state.event!.slot!]!, "archive");
      if (plan.value === "count") {
        player.shards += 3;
        draw(state, actor);
      }
      break;
  }
  return true;
}

export function combinedScrap(decline?: "end"): PaymentChoice {
  return { kind: "exhaustTotal", value: "scrap", minimum: 4, marked: [], decline };
}
