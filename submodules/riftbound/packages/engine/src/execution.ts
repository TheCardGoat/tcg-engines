import type { Action, GameState, PlayerId, Prompt } from "./types.ts";
import { requireLegal, resolveEffects } from "./runtime.ts";

export class ExecutionPaused extends Error {}
type Input = { player: PlayerId; action: Action };
type ResourceAction = Extract<Action, { type: "rune" | "activate" | "payEnergy" | "payPower" }>;
const executions = new WeakMap<
  GameState,
  {
    inputs: Input[];
    cursor: number;
    resource: (state: GameState, player: PlayerId, action: ResourceAction) => void;
  }
>();

/** The journal restores a synchronous call stack deterministically, including cost/cleanup callers.
 * Only the checkpoint and accepted inputs are serialized; no closures or global game data persist.
 */
export function beginExecution(
  state: GameState,
  inputs: Input[],
  resource: (state: GameState, player: PlayerId, action: ResourceAction) => void,
): void {
  executions.set(state, { inputs, cursor: 0, resource });
}
export function endExecution(state: GameState): void {
  executions.delete(state);
}
export function finishExecution(state: GameState): void {
  const execution = executions.get(state);
  requireLegal(
    !execution || execution.cursor === execution.inputs.length,
    "Unexpected replacement decision",
  );
}
export function replacementDecision(
  state: GameState,
  prompt: Extract<Prompt, { type: "harmReplacement" }>,
): Extract<Action, { type: "chooseHarmReplacement" }>;
export function replacementDecision(
  state: GameState,
  prompt: Extract<Prompt, { type: "deathReplacement" }>,
): Extract<Action, { type: "chooseDeathReplacement" }>;
export function replacementDecision(
  state: GameState,
  prompt: Extract<Prompt, { type: "damageReplacement" }>,
): Extract<Action, { type: "chooseDamageReplacement" }>;
export function replacementDecision(
  state: GameState,
  prompt: Extract<Prompt, { type: "inspectReplacement" }>,
): Extract<Action, { type: "inspectReplacement" }>;
export function replacementDecision(
  state: GameState,
  prompt: Extract<Prompt, { type: "cards" }> & {
    reason:
      | "predict"
      | "attachmentCopy"
      | "tokenReplacement"
      | "readyEntry"
      | "deathSacrifice"
      | "hiddenOverflow";
  },
): Extract<Action, { type: "chooseCards" }>;
export function replacementDecision(
  state: GameState,
  prompt:
    | Extract<
        Prompt,
        {
          type: "deathReplacement" | "damageReplacement" | "inspectReplacement" | "harmReplacement";
        }
      >
    | (Extract<Prompt, { type: "cards" }> & {
        reason:
          | "predict"
          | "attachmentCopy"
          | "tokenReplacement"
          | "readyEntry"
          | "deathSacrifice"
          | "hiddenOverflow";
      }),
): Extract<
  Action,
  {
    type:
      | "chooseDeathReplacement"
      | "chooseHarmReplacement"
      | "chooseDamageReplacement"
      | "inspectReplacement"
      | "chooseCards";
  }
> {
  const execution = executions.get(state);
  if (!execution) throw new Error("Replacement choices require an engine action");
  const input = execution.inputs[execution.cursor];
  if (!input) {
    state.prompt = prompt;
    throw new ExecutionPaused();
  }
  execution.cursor++;
  requireLegal(input.player === prompt.player, "Another player must choose the replacement");
  const action = input.action;
  if (prompt.type === "inspectReplacement") {
    requireLegal(action.type === "inspectReplacement", "Choose an inspection replacement");
    requireLegal(
      prompt.cards.includes(action.card) && ["keep", "banish", "play"].includes(action.decision),
      "Unavailable inspection replacement",
    );
    return action;
  }
  if (prompt.type === "cards") {
    requireLegal(action.type === "chooseCards", "Choose the required cards");
    requireLegal(
      action.order === undefined &&
        action.cards.length >= prompt.min &&
        action.cards.length <= prompt.max &&
        new Set(action.cards).size === action.cards.length &&
        action.cards.every((id) => prompt.options.includes(id)),
      prompt.reason === "tokenReplacement"
        ? "Choose an available token replacement or decline"
        : prompt.reason === "hiddenOverflow"
          ? "Choose the excess hidden cards to put in trash"
          : prompt.reason === "deathSacrifice"
            ? "Choose a friendly unit to sacrifice or decline"
            : prompt.reason === "readyEntry"
              ? "Choose this unit's ready entry or decline"
              : "Choose only the inspected card or keep it",
    );
    return action;
  }
  if (prompt.type === "harmReplacement") {
    requireLegal(action.type === "chooseHarmReplacement", "Choose a harm replacement");
    requireLegal(
      prompt.options.some((option) => option.id === action.replacement),
      "Unavailable harm replacement",
    );
    return action;
  }
  if (prompt.type === "deathReplacement") {
    requireLegal(action.type === "chooseDeathReplacement", "Choose a death replacement");
    requireLegal(
      prompt.options.some(
        (option) => option.id === action.replacement && option.unit === action.unit,
      ),
      "Unavailable death replacement",
    );
    return action;
  }
  requireLegal(action.type === "chooseDamageReplacement", "Choose a damage replacement");
  requireLegal(
    prompt.options.some((option) => option.id === action.replacement),
    "Unavailable damage replacement",
  );
  return action;
}

/** Resource inputs execute at the interrupted payment point, without advancing the outer action. */
export function replacementPayment(
  state: GameState,
  prompt: Extract<Prompt, { type: "replacementPayment" }>,
): Extract<Action, { type: "payDeathReplacement" }> {
  const execution = executions.get(state);
  if (!execution) throw new Error("Replacement payment requires an engine action");
  const parentPrompt = state.prompt;
  const parentResolution = state.resolution;
  state.prompt = prompt;
  while (true) {
    const input = execution.inputs[execution.cursor];
    if (!input) throw new ExecutionPaused();
    execution.cursor++;
    requireLegal(input.player === prompt.player, "Another player must pay for the replacement");
    const action = input.action;
    if (state.resolution !== parentResolution) {
      // An Add ability may itself pause for a variable payment. Keep that prompt
      // and journal its inputs before returning to the interrupted replacement.
      requireLegal(
        action.type === "rune" ||
          action.type === "activate" ||
          action.type === "payEnergy" ||
          action.type === "payPower",
        "Complete the Add ability's payment",
      );
      execution.resource(state, input.player, action);
      while (state.resolution !== parentResolution && !state.prompt) resolveEffects(state);
      continue;
    }
    if (action.type === "rune" || action.type === "activate") {
      execution.resource(state, input.player, action);
      continue;
    }
    requireLegal(action.type === "payDeathReplacement", "Pay or decline the death replacement");
    requireLegal(action.pay || !action.power?.length, "A declined payment cannot select Power");
    state.prompt = parentPrompt;
    return action;
  }
}
