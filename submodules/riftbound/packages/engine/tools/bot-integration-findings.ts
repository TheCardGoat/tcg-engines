import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { candidateActions } from "../src/actions.ts";
import { createRiftboundExpert, decideRiftboundExpert } from "../src/bot.ts";
import { planRunePayment } from "../src/payment-plan.ts";
import { board, definition, units } from "../src/queries.ts";
import { applyAction } from "../src/reducer.ts";
import { replayGame, type RecordedAction } from "../src/replay.ts";
import type { Action, GameState, PlayerId } from "../src/types.ts";
import { ireliaOpening, reviewYiLoss, yiOpening } from "./reference/integrated-v4-findings.ts";

// This is a reproducible finding audit, not a passing strategy regression test.
// Report current decisions separately from recorded failures and legal alternatives.
for (const fixture of [reviewYiLoss, ireliaOpening, yiOpening]) {
  assert.equal(
    createHash("sha256").update(JSON.stringify(fixture.actions)).digest("hex"),
    fixture.traceHash,
  );
  replayGame(fixture.config, fixture.actions);
}
const reviewOptions = {
  maxNodes: 768,
  depth: 6,
  beamWidth: 3,
  candidatesPerNode: 24,
  reviewSafety: true,
};
function act(state: GameState, player: PlayerId, action: Action, trace: RecordedAction[]) {
  const result = applyAction(state, player, action);
  assert(result.ok, result.ok ? "" : result.error);
  trace.push({ player, action });
  return result.state;
}
function settle(start: GameState, trace: RecordedAction[]) {
  let state = start;
  for (let i = 0; i < 32; i++) {
    if (state.winner || (!state.chain.length && !state.showdown && !state.prompt)) return state;
    const player = state.prompt?.player ?? state.priority;
    if (!state.prompt) {
      state = act(state, player, { type: "pass" }, trace);
      continue;
    }
    const actions = [...candidateActions(state, player)];
    const decline = actions.find(
      (action) =>
        action.type === "chooseTargets" &&
        action.payCost === false &&
        applyAction(state, player, action).ok,
    );
    const action = decline ?? actions.find((action) => applyAction(state, player, action).ok);
    assert(action, "No legal prompt continuation");
    state = act(state, player, action, trace);
  }
  throw new Error("Unfinished native resolution");
}
function playUnit(state: GameState, name: string, trace: RecordedAction[]) {
  for (const action of candidateActions(state, "p2")) {
    if (action.type !== "play" || definition(state.cards[action.card]).name !== name) continue;
    const plan = planRunePayment(state, "p2", action, 512);
    if (plan.status !== "ready") continue;
    for (const step of plan.actions) state = act(state, "p2", step, trace);
    return settle(state, trace);
  }
  throw new Error(`No legal funded ${name} play`);
}
const summary = (state: GameState) => ({
  points: [state.players.p1.points, state.players.p2.points],
  runes: board(state, "p2").filter((card) => definition(card).kind === "rune").length,
  readyRunes: board(state, "p2").filter((card) => definition(card).kind === "rune" && card.ready)
    .length,
  units: units(state, "p2").map((card) => definition(card).name),
  hand: state.players.p2.hand.map((id) => definition(state.cards[id]).name),
});

const lossPrefix = reviewYiLoss.actions.slice(0, -1);
const lossState = replayGame(reviewYiLoss.config, lossPrefix);
const recordedLoss = replayGame(reviewYiLoss.config, reviewYiLoss.actions);
assert.equal(recordedLoss.winner, "p1");
const alternatives = [];
for (const action of candidateActions(lossState, "p2")) {
  if (action.type !== "play" || action.card !== "card:56" || !action.targets?.[1]?.length) continue;
  const plan = planRunePayment(lossState, "p2", action, 512);
  assert.equal(plan.status, "ready");
  if (plan.status !== "ready") continue;
  const continuation: RecordedAction[] = [];
  let state = lossState;
  for (const step of plan.actions) state = act(state, "p2", step, continuation);
  const bots = {
    p1: createRiftboundExpert(reviewOptions),
    p2: createRiftboundExpert(reviewOptions),
  };
  while (!state.winner && continuation.length < 150) {
    const player = state.prompt?.player ?? state.priority;
    state = act(state, player, bots[player](state).action, continuation);
  }
  assert.equal(state.winner, "p2");
  assert.deepEqual(replayGame(reviewYiLoss.config, [...lossPrefix, ...continuation]), state);
  alternatives.push({ targets: action.targets, actions: continuation.length, ...summary(state) });
}
assert.equal(alternatives.length, 6);

const ireliaActions = ireliaOpening.actions.slice(0, 35);
let irelia = settle(replayGame(ireliaOpening.config, ireliaActions), ireliaActions);
const unopposedCapture = summary(irelia);
irelia = playUnit(irelia, "Tideturner", ireliaActions);
irelia = playUnit(irelia, "Tideturner", ireliaActions);
assert.deepEqual(replayGame(ireliaOpening.config, ireliaActions), irelia);

const yiActions = yiOpening.actions.slice(0, -1);
const yiState = replayGame(yiOpening.config, yiActions);
let yi = playUnit(yiState, "First Mate", yiActions);
yi = playUnit(yi, "Pit Rookie", yiActions);
assert.deepEqual(replayGame(yiOpening.config, yiActions), yi);
console.log(
  JSON.stringify(
    {
      scope: "Local native alternatives; not exhaustive adversarial or human-expert proof",
      reviewLoss: {
        seed: reviewYiLoss.config.seed,
        prefix: lossPrefix.length,
        recordedWinner: recordedLoss.winner,
        currentDecision: decideRiftboundExpert(lossState, reviewOptions).action,
        alternatives,
      },
      ireliaOpening: {
        seed: ireliaOpening.config.seed,
        unopposedCapture,
        afterTwoTideturners: summary(irelia),
      },
      yiOpening: {
        seed: yiOpening.config.seed,
        prefix: yiOpening.actions.length - 1,
        currentDecision: decideRiftboundExpert(yiState).action,
        before: summary(yiState),
        afterDevelopment: summary(yi),
      },
    },
    null,
    2,
  ),
);
