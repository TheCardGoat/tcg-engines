import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies, resumeScenario } from "../../../testing/card-scenario.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import {
  advanceToMain,
  answerDecision,
  currentDecision,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { reorderGlimpse } from "../../../testing/glimpse-play.ts";
import { arrangeGlimpse, glimpseDeck } from "../../../testing/glimpse-resolution.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { cosmicAstroscope } from "../../P24/items/cosmic-astroscope.ts";
import { undercurrentVantage } from "../../P25/actions/undercurrent-vantage.ts";
import { myopicLens } from "./myopic-lens.ts";
import { orbitingCosmos } from "./orbiting-cosmos.ts";

/** @covers dZ30oXwi3l-a1 */
for (const self of [true, false])
  for (const expire of [true, false])
    it(`replaces only the next glimpse this turn for the selected player, self=${self}, expire=${expire}`, () => {
      const { game, p, q, object, pay } = cardScenario(myopicLens, {
        reserve: 4,
        zones: {
          field: [myopicLens],
          hand: copies(2, undercurrentVantage),
          "main-deck": copies(7),
        },
        opponent: { "main-deck": copies(4) },
      });
      const lens = p.card(myopicLens);
      p.activateAbility(lens, "dZ30oXwi3l-a1", {
        targets: { "target-player": [self ? p.id : q.id] },
      });
      expect(object(lens).states.has("rested")).toBe(true);
      passEffectsStack(game);
      if (expire) advanceToMain(game, p.id, game.state.turn.number);
      for (const [index, action] of p.cards(undercurrentVantage).entries()) {
        p.activate(action, { reservePayment: pay(2) });
        passEffectsStack(game);
        const deck = reorderGlimpse(game, p.id, self && !expire && index === 0 ? 2 : 3);
        expect(p.zone("main-deck")).toEqual(deck);
      }
    });

it("applies each replacement once in the chosen order and resumes the original instructions", () => {
  const { game, p, pay } = cardScenario(myopicLens, {
    reserve: 2,
    zones: {
      field: [myopicLens, orbitingCosmos],
      hand: [undercurrentVantage],
      "main-deck": copies(6),
    },
  });
  p.activateAbility(myopicLens, "dZ30oXwi3l-a1", { targets: { "target-player": [p.id] } });
  passEffectsStack(game);
  p.activate(undercurrentVantage, { reservePayment: pay(2) });
  passEffectsStack(game);
  const decision = currentDecision(game);
  if (decision?.kind !== "choose-replacement" || decision.mode !== "order")
    throw new Error("Missing replacement order");
  expect(decision.candidateIds).toHaveLength(2);
  const results = decision.candidateIds.map((candidate) => {
    const resumed = resumeScenario(game);
    answerDecision(resumed.game, "choose-replacement", candidate);
    passEffectsStack(resumed.game);
    const looked = currentDecision(resumed.game);
    if (looked?.kind !== "resolve-glimpse")
      throw new Error("Expected one Glimpse after replacements");
    const deck = reorderGlimpse(resumed.game, p.id, looked.cardIds.length);
    expect(resumed.p.zone("main-deck")).toEqual(deck);
    expect(resumed.object(resumed.p.zone("field")[0]!).states.has("distant")).toBe(true);
    return looked.cardIds.length;
  });
  expect(results.sort()).toEqual([2, 3]);
});

for (const own of [true, false])
  for (const expired of [true, false]) {
    it(`Myopic Lens changes just the next glimpse of its target this turn (self=${own}, expired=${expired})`, () => {
      const champion = createClassBonusTestChampion(myopicLens, false, "activation-discount");
      let game = GrandArchiveTestEngine.startFixture({
        playerOne: {
          champion,
          zones: {
            field: [myopicLens, cosmicAstroscope, cosmicAstroscope],
            "main-deck": glimpseDeck(),
          },
        },
        playerTwo: {
          champion,
          zones: { field: [cosmicAstroscope, cosmicAstroscope], "main-deck": glimpseDeck() },
        },
      });
      const p = game.player("player-one"),
        q = game.player("player-two");
      const source = p.card(myopicLens),
        affected = own ? p : q,
        other = own ? q : p;
      const before = game.state;
      expect(() =>
        p.activateAbility(source, "dZ30oXwi3l-a1", {
          targets: { "target-player": [source.objectId] },
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
      p.activateAbility(source, "dZ30oXwi3l-a1", { targets: { "target-player": [affected.id] } });
      expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
      passEffectsStack(game);
      if (expired) advanceToMain(game, q.id);
      for (const [actor, index, count] of [
        [other.id, 0, 3],
        [affected.id, 0, expired ? 3 : 2],
        [affected.id, 1, 3],
      ] as const) {
        const wait = game.waitState();
        if (wait.kind === "opportunity" && wait.playerId !== actor)
          game.player(wait.playerId).pass();
        const acting = game.player(actor);
        acting.activateAbility(acting.cards(cosmicAstroscope)[index]!, "qj5bbae3z4-a2");
        passEffectsStack(game);
        game = restoreImbuedEntry(game);
        const expected = arrangeGlimpse(game, actor, count);
        passEffectsStack(game);
        expect(game.player(actor).zone("main-deck")).toEqual(expected);
      }
    });
  }

for (const lensFirst of [true, false]) {
  it(`the player who glimpses orders the two replacements, lens first=${lensFirst}`, () => {
    const champion = createClassBonusTestChampion(myopicLens, false, "activation-discount");
    let game = GrandArchiveTestEngine.startFixture({
      playerOne: { champion, zones: { field: [myopicLens] } },
      playerTwo: {
        champion,
        zones: { field: [cosmicAstroscope, orbitingCosmos], "main-deck": glimpseDeck() },
      },
    });
    const p = game.player("player-one"),
      q = game.player("player-two");
    p.activateAbility(myopicLens, "dZ30oXwi3l-a1", { targets: { "target-player": [q.id] } });
    passEffectsStack(game);
    p.pass();
    q.activateAbility(cosmicAstroscope, "qj5bbae3z4-a2");
    passEffectsStack(game);
    const decision = game.state.decision;
    if (decision?.kind !== "choose-replacement" || decision.mode !== "order")
      throw Error("Expected a choice of replacement order");
    expect(decision.playerId).toBe(q.id);
    expect(decision.candidateIds).toHaveLength(2);
    const first = decision.candidateIds.find((id) => id.includes("qM9yzxQbfF-a1") !== lensFirst);
    expect(first).toBeDefined();
    game = restoreImbuedEntry(game);
    answerDecision(game, "choose-replacement", first);
    passEffectsStack(game);
    const expected = arrangeGlimpse(game, q.id, lensFirst ? 3 : 2);
    passEffectsStack(game);
    expect(game.player(q.id).zone("main-deck")).toEqual(expected);
    const glimpses = game.state.eventHistory.filter(
      (event) => event.type === "keyword-action-performed" && event.action === "glimpse",
    );
    expect(glimpses).toMatchObject([
      { glimpseStage: "start", amount: lensFirst ? 3 : 2 },
      { glimpseStage: "complete" },
    ]);
    expect(game.state.stack).toHaveLength(0);
  });
}
