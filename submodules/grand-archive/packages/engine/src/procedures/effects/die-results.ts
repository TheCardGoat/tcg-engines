import type {
  GrandArchiveEffect,
  GrandArchiveAmount,
  GrandArchiveResolutionChoice,
} from "@tcg/grand-archive-types";
import type { GrandArchivePlayerId } from "../../game/identity.ts";
import type {
  GrandArchiveRandomState,
  GrandArchiveResolutionFrame,
  GrandArchiveDecision,
} from "../../game/model.ts";
import { rollGrandArchiveDice } from "../../game/random.ts";
import { collectGrandArchivePlayerActionRules } from "../../rules/state/rule-modifications.ts";
import type { GrandArchiveEvaluationContext } from "./evaluation.ts";

type EffectFrame = Extract<GrandArchiveResolutionFrame, { kind: "effect" }>;
type Modifier = { readonly id: string; readonly playerId: GrandArchivePlayerId };
type Die = Extract<GrandArchiveAmount, { kind: "die" }>;
type Choice = Extract<GrandArchiveDecision, { kind: "resolve-effect-choice" }>;
export interface GrandArchiveDiceProgress {
  readonly random: GrandArchiveRandomState;
  readonly rolled: readonly number[];
  readonly results: readonly number[];
  readonly index: number;
  readonly modifiers: readonly Modifier[];
  readonly remaining: readonly Modifier[];
  readonly awaiting: { readonly id: string; readonly kind: "order" | "adjust" };
}

type Step =
  | {
      kind: "choose";
      selection: GrandArchiveResolutionChoice;
      playerId: GrandArchivePlayerId;
      die: NonNullable<Choice["die"]>;
      dice: GrandArchiveDiceProgress;
    }
  | {
      kind: "complete";
      random: GrandArchiveRandomState;
      effect: GrandArchiveEffect;
      result: {
        kind: "die-roll";
        sides: number;
        rolled: readonly number[];
        results: readonly number[];
        total: number;
      };
    };

/**
 * Visit only the numeric expression being executed. Nested effects must wait until their
 * branch is actually taken, and an effect granted to another object must not roll here.
 */
function numericInstruction(effect: GrandArchiveEffect):
  | {
      die: Die;
      apply: (value: GrandArchiveAmount) => GrandArchiveEffect;
      amount: GrandArchiveAmount;
    }
  | undefined {
  switch (effect.kind) {
    case "branch-on-value":
    case "bind-value": {
      const die = firstDie(effect.value);
      return die
        ? { die, amount: effect.value, apply: (value) => ({ ...effect, value }) }
        : undefined;
    }
    case "draw":
    case "mill":
    case "recover":
    case "deal-damage":
    case "add-counter":
    case "remove-counter": {
      if (effect.kind === "remove-counter" && effect.counterScope !== undefined) return;
      const die = firstDie(effect.amount);
      return die
        ? { die, amount: effect.amount, apply: (amount) => ({ ...effect, amount }) }
        : undefined;
    }
    case "repeat": {
      const die = firstDie(effect.count);
      return die
        ? { die, amount: effect.count, apply: (count) => ({ ...effect, count }) }
        : undefined;
    }
    default:
      return;
  }
}

function firstDie(amount: GrandArchiveAmount): Die | undefined {
  if (typeof amount === "number") return;
  if (amount.kind === "die") return amount;
  if (amount.kind === "calculate")
    for (const a of amount.operands) {
      const die = firstDie(a);
      if (die) return die;
    }
  return;
}

function resolveFirstDie(expression: GrandArchiveAmount, value: number): GrandArchiveAmount {
  let replaced = false;
  function replace(amount: GrandArchiveAmount): GrandArchiveAmount {
    if (typeof amount === "number" || replaced) return amount;
    if (amount.kind === "die") {
      replaced = true;
      return value;
    }
    if (amount.kind !== "calculate") return amount;
    const [a, b, ...rest] = amount.operands;
    return { ...amount, operands: [replace(a), replace(b), ...rest.map(replace)] };
  }
  return replace(expression);
}

/** CR Die Results 2.1, Replacement Effects 2–3. The roller orders replacements
 * one at a time. Each replacement's controller sees the current (unclamped)
 * value, and can leave it unchanged. Only the final values produce observations. */
export function advanceGrandArchiveDie(
  frame: EffectFrame,
  context: GrandArchiveEvaluationContext,
): Step | undefined {
  const instruction = numericInstruction(frame.effect);
  if (!instruction) return;
  const { sides, count = 1 } = instruction.die;
  const { state, controllerId } = context;
  const pending = frame.dice;
  const modifiers =
    pending?.modifiers ??
    collectGrandArchivePlayerActionRules({
      action: "adjust-die-result",
      playerId: controllerId,
      evaluation: context,
    }).flatMap((rule) =>
      rule.effect.mode === "allow" && !state.players[rule.evaluation.controllerId]?.lost
        ? [{ id: rule.id, playerId: rule.evaluation.controllerId }]
        : [],
    );
  if (!modifiers.length) return;
  const initial = pending ?? start();
  function start() {
    const { random, value } = rollGrandArchiveDice(state.random, sides, count);
    return {
      rolled: value.results,
      random,
      results: value.results,
      index: 0,
      remaining: modifiers,
    };
  }
  const { rolled, random } = initial;
  const results = [...initial.results];
  let { index, remaining } = initial;
  let next: Modifier | undefined;
  if (pending) {
    const answer = context.bindings[pending.awaiting.id];
    if (pending.awaiting.kind === "order") {
      const id = Array.isArray(answer) ? answer[0] : answer;
      next = remaining.find((rule) => rule.id === id);
      if (!next) throw new Error("Missing die modifier chosen by roller");
    } else {
      if (
        typeof answer !== "number" ||
        !Number.isSafeInteger(answer) ||
        Math.abs(results[index]! - answer) > 1
      )
        throw new Error("Invalid modified die result");
      results[index] = answer;
      if (remaining.length === 0) {
        index++;
        remaining = modifiers;
      }
    }
  }
  if (index === results.length) {
    const total = results.reduce((a, b) => a + b, 0);
    return {
      kind: "complete",
      random,
      effect: instruction.apply(resolveFirstDie(instruction.amount, total)),
      result: { kind: "die-roll", rolled, sides, results, total },
    };
  }
  const ordering = !next && remaining.length > 1;
  const current = results[index]!;
  const modifier = next ?? remaining[0]!;
  const kind = ordering ? "order" : "adjust";
  const id = `die-${kind}-${state.nextDecisionOrdinal}`;
  const selection: GrandArchiveResolutionChoice = {
    id,
    kind: "choice",
    declared: "resolution",
    chooser: "controller",
    count: { kind: "exactly", amount: 1 },
    candidates: ordering
      ? {
          kind: "option",
          options: [remaining[0]!.id, remaining[1]!.id, ...remaining.slice(2).map((r) => r.id)],
        }
      : { kind: "number", minimum: current - 1, maximum: current + 1 },
  };
  return {
    kind: "choose",
    selection,
    playerId: ordering ? controllerId : modifier.playerId,
    die: { sides, index, count: rolled.length, current, rolled: rolled[index]! },
    dice: {
      rolled,
      results,
      modifiers,
      index,
      random,
      remaining: ordering ? remaining : remaining.filter((rule) => rule.id !== modifier.id),
      awaiting: { id, kind },
    },
  };
}
