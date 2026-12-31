import { answerDecision, advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { describe, it, expect } from "vitest";
import { cosmicFocus } from "./cosmic-focus.ts";
import { proveStarcallingCard } from "../../../testing/starcalling-card.ts";

/** @covers dWgPzoEbIE-a1 */
describe("cosmicFocus Starcalling", () => proveStarcallingCard(cosmicFocus, 0, "focus"));

/** @covers dWgPzoEbIE-a2 */
/** @covers dWgPzoEbIE-a3 */
for (const returnCard of [true, false])
  it(`first makes the champion distant and then grants Ranged until that state ends, fourth from top=${returnCard}`, () => {
    const { game, p, q, object } = cardScenario(cosmicFocus, {
      zones: { hand: [cosmicFocus, cosmicFocus], field: [trainingSword], "main-deck": copies(7) },
      opponent: { "main-deck": copies(3) },
    });
    const [first, second] = p.cards(cosmicFocus),
      hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!,
      deck = p.zone("main-deck");
    const ranged = () =>
      grandArchiveObjectActiveKeywords(game.program, game.state, object(hero)).filter(
        (k) => k.name === "ranged",
      );
    p.activate(first!);
    passEffectsStack(game);
    expect(object(hero).states.has("distant")).toBe(true);
    expect(ranged()).toHaveLength(0);
    answerDecision(game, "resolve-optional-effect", false);
    passEffectsStack(game);
    expect(object(first!).zone).toBe("graveyard");
    p.activate(second!);
    passEffectsStack(game);
    expect(ranged()).toEqual([expect.objectContaining({ value: 4 })]);
    answerDecision(game, "resolve-optional-effect", returnCard);
    passEffectsStack(game);
    expect(p.zone("main-deck")).toEqual(
      returnCard ? [...deck.slice(0, 3), second!, ...deck.slice(3)] : deck,
    );
    p.declareAttack(hero, foe, { weaponIds: [p.card(trainingSword).objectId] });
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(5);
    advanceToMain(game, q.id);
    expect(object(hero).states.has("distant")).toBe(false);
    expect(ranged()).toHaveLength(0);
  });

for (const size of [0, 1, 2, 3])
  it(`places fourth from the top at the bottom of a short deck, size=${size}`, () => {
    const { game, p, object } = cardScenario(cosmicFocus, {
      zones: { hand: [cosmicFocus], "main-deck": copies(size) },
    });
    const source = p.card(cosmicFocus),
      deck = p.zone("main-deck");
    p.activate(source);
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", true);
    passEffectsStack(game);
    expect(p.zone("main-deck")).toEqual([...deck, source]);
    expect(object(source).facing).toBe("face-down");
  });
