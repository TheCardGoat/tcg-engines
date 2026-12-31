import { expect, it } from "vite-plus/test";
import { effectiveKeywords } from "../../index.ts";
import { getCard } from "@tcg/alpha-clash-cards";
import { spec } from "../../testing/index.ts";
import {
  OFFICIAL_CARDS,
  drainChoices,
  deployRound,
  planSweep,
  playFromP1,
  resolvePlay,
  resolveTargetChoice,
  startSweep,
  VANILLA_CLASH,
} from "./helpers.ts";

function warcrySweep() {
  const plan = planSweep([official("ac-st3-008")]);
  const game = spec({
    p1: { deck: plan.deck, hand: plan.hand },
    p2: { contender: getCard("ac-ac1-096") },
  });
  const sweep = { game, p1: game.playerOne, p2: game.playerTwo };
  for (const resource of plan.resourceTurns) deployRound(sweep, resource);
  sweep.p1.passRound();
  return sweep;
}

function official(id: string) {
  const card = OFFICIAL_CARDS.find((definition) => definition.id === id);
  if (!card || card.cardType !== "clash") throw new Error(`Missing Clash card ${id}`);
  return card;
}

it("Warcry, Pushing Through: Attack offers Exhaust for +1 attack, then skips its next Ready Step", () => {
  const warcry = official("ac-st3-008");
  const sweep = warcrySweep();
  const { p1, p2, game } = sweep;
  const source = playFromP1(sweep, warcry);
  p1.endTurn();
  p2.turn("skip");
  p2.endTurn();
  p1.turn("skip");
  p1.attack(source, p2.contender());
  resolvePlay(sweep, "yes");
  expect(p1.atk(source)).toBe(warcry.attack + 1);
  expect(source.exhausted).toBe(true);
  game.clashToDamage();
  drainChoices(game, "no");
  expect(game.zone(source)).toBe("clash");
  p1.endTurn();
  expect(p1.atk(source)).toBe(warcry.attack);
  p2.turn("skip");
  p2.endTurn();
  p1.turn("skip");
  expect(p1.ready(source)).toBe(false);
  p1.endTurn();
  p2.turn("skip");
  p2.endTurn();
  p1.turn("skip");
  expect(p1.ready(source)).toBe(true);
});

it("Warcry, Pushing Through: declining Exhaust keeps its ordinary ready cycle", () => {
  const warcry = official("ac-st3-008");
  const sweep = warcrySweep();
  const { p1, p2, game } = sweep;
  const source = playFromP1(sweep, warcry);
  p1.endTurn();
  p2.turn("skip");
  p2.endTurn();
  p1.turn("skip");
  p1.attack(source, p2.contender());
  resolvePlay(sweep, "no");
  expect(p1.atk(source)).toBe(warcry.attack);
  expect(source.exhausted).not.toBe(true);
  game.clashToDamage();
  drainChoices(game, "no");
  p1.endTurn();
  p2.turn("skip");
  p2.endTurn();
  p1.turn("skip");
  expect(p1.ready(source)).toBe(true);
});

it("Mean-Streak, the Unstoppable: Enter chooses exactly one friendly Clash card", () => {
  const streak = official("ac-st2-003");
  const sweep = startSweep(planSweep([VANILLA_CLASH, streak]));
  const { p1, game } = sweep;
  const friendly = playFromP1(sweep, VANILLA_CLASH);
  const source = playFromP1(sweep, streak);
  resolveTargetChoice(sweep, friendly);
  expect(friendly.counters.streak).toBe(1);
  expect(source.counters.streak ?? 0).toBe(0);
  expect(p1.atk(source)).toBe(streak.attack);
  expect(p1.dfn(source)).toBe(streak.defense);
  expect(effectiveKeywords(game.state, source.instanceId)).not.toContain("breakthrough");
});

it("Mean-Streak, the Unstoppable: two Streak Counters turn on +1/-1 and Breakthrough", () => {
  const streak = official("ac-st2-003");
  // A second Enter puts another counter on the first copy through a player choice.
  const sweep = startSweep(planSweep([streak, streak]));
  const { p1, game } = sweep;
  const source = playFromP1(sweep, streak);
  resolveTargetChoice(sweep, source);
  expect(source.counters.streak).toBe(1);
  expect(p1.atk(source)).toBe(streak.attack);
  expect(p1.dfn(source)).toBe(streak.defense);
  const second = playFromP1(sweep, streak);
  resolveTargetChoice(sweep, source);
  expect(source.counters.streak).toBe(2);
  expect(p1.atk(source)).toBe(streak.attack + 1);
  expect(p1.dfn(source)).toBe(streak.defense - 1);
  expect(effectiveKeywords(game.state, source.instanceId)).toContain("breakthrough");
  expect(second.counters.streak ?? 0).toBe(0);
  p1.endTurn();
  expect(p1.atk(source)).toBe(streak.attack + 1);
});
