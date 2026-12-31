import { applyAction, inspectActionPayment } from "./reducer.ts";
import { board, definition } from "./queries.ts";
import type { Action, GameState, PlayerId } from "./types.ts";

type PaidAction = Extract<Action, { type: "play" | "activate" | "hide" }>;
export type PaymentPlanResult =
  | { status: "ready"; actions: Action[]; state: GameState; probes: number }
  | { status: "unavailable" | "incomplete"; reason: string; probes: number };

// An instructed play can belong to a different player than the priority holder.
// Funding must leave the same decision open for its owner.
function stillFunding(before: GameState, after: GameState, player: PlayerId) {
  return (
    !after.winner &&
    (after.prompt?.player ?? after.priority) === player &&
    before.priority === after.priority &&
    JSON.stringify(after.prompt) === JSON.stringify(before.prompt)
  );
}

/** Plan only native rune funding for the exact action chosen by the caller.
 * Never select a target, optional cost, replacement or opponent response.
 * A bounded search reports incomplete rather than claiming a card is unaffordable.
 */
export function planRunePayment(
  initial: GameState,
  player: PlayerId,
  action: PaidAction,
  maxProbes = 256,
): PaymentPlanResult {
  if (!Number.isSafeInteger(maxProbes) || maxProbes < 1)
    throw new Error("A positive payment probe limit is required");
  let probes = 0;
  let incomplete = false;
  let reason = "No legal rune payment plan";
  const visit = (state: GameState, prefix: Action[]): PaymentPlanResult | undefined => {
    if (probes >= maxProbes) {
      incomplete = true;
      return;
    }
    probes++;
    const { result, shortfall, preferredPowerDomains } = inspectActionPayment(
      state,
      player,
      action,
      { includeActionMetadata: true },
    );
    if (result.ok)
      return { status: "ready", actions: [...prefix, action], state: result.state, probes };
    reason = result.error;
    if (!shortfall) return;
    if (prefix.length >= 63) {
      incomplete = true;
      return;
    }
    const bank = board(state, player).filter(
      (card) => definition(card).kind === "rune" && card.zone === "board",
    );
    const edge = (card: (typeof bank)[number]) => {
      const sameType = bank.filter((other) => other.cardId === card.cardId);
      return sameType[0]?.id === card.id || sameType.at(-1)?.id === card.id;
    };
    const runes = [...bank].sort((a, b) => {
      // Native cost diagnostics guide ordering only. Keep every funding branch:
      // flexible costs and rune effects still use the native reducer as authority.
      const preferred = (card: typeof a) =>
        shortfall === "power" &&
        definition(card).domains.some((domain) => preferredPowerDomains?.includes(domain));
      return (
        Number(preferred(b)) - Number(preferred(a)) ||
        // Automatic recycling prefers an end of each printed rune type.
        (shortfall === "power" ? Number(edge(b)) - Number(edge(a)) : 0) ||
        Number(a.ready) - Number(b.ready)
      );
    });
    for (const rune of runes) {
      if (shortfall === "energy" && !rune.ready) continue;
      if (probes >= maxProbes) {
        incomplete = true;
        return;
      }
      const funding: Action = { type: "rune", card: rune.id, mode: shortfall };
      probes++;
      const funded = applyAction(state, player, funding);
      if (!funded.ok) continue;
      // Funding must not silently resolve a new choice, even for the same player.
      if (!stillFunding(state, funded.state, player)) {
        incomplete = true;
        continue;
      }
      const plan = visit(funded.state, [...prefix, funding]);
      if (plan) return plan;
      if (probes >= maxProbes) return;
    }
  };
  let plan = visit(initial, []);
  if (!plan || plan.status !== "ready")
    return { status: incomplete ? "incomplete" : "unavailable", reason, probes };
  // A legal path can contain unused Power from an earlier domain probe. Remove
  // funding only when the complete shorter plan still succeeds natively.
  let changed = true;
  while (changed) {
    changed = false;
    for (let omit = 0; omit < plan.actions.length - 1; omit++) {
      const actions: Action[] = plan.actions.filter((_, index) => index !== omit);
      let state = initial;
      let valid = true;
      for (const [index, step] of actions.entries()) {
        if (probes >= maxProbes)
          return {
            status: "incomplete",
            reason: "Payment refinement reached its probe limit",
            probes,
          };
        probes++;
        const next = applyAction(state, player, step);
        if (!next.ok || (index < actions.length - 1 && !stillFunding(state, next.state, player))) {
          valid = false;
          break;
        }
        state = next.state;
      }
      if (valid) {
        plan = { status: "ready", actions, state, probes };
        changed = true;
        break;
      }
    }
  }
  return { ...plan, probes };
}
