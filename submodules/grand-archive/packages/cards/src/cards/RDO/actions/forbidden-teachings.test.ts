import { describe, expect, it } from "vitest";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { proveDrawCardResolution } from "../../../testing/draw-card-resolution.ts";
import { reorderGlimpse } from "../../../testing/glimpse-play.ts";
import { activateBeforeGlimpse, arrangeGlimpse } from "../../../testing/glimpse-resolution.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { alchemicalScripture } from "../../MRC/items/alchemical-scripture.ts";
import { wornDiary } from "../../MRC/items/worn-diary.ts";
import { forbiddenTeachings } from "./forbidden-teachings.ts";

/** @covers yp4poEZtHt-a2 */
describe("forbiddenTeachings draw", () => {
  proveDrawCardResolution({ card: forbiddenTeachings, destination: "hand" });
});

/** @covers yp4poEZtHt-a1 */
for (const book of [true, false])
  it(`requires a friendly Book on the field, book=${book}`, () => {
    const { game, p, pay } = cardScenario(forbiddenTeachings, {
      reserve: 2,
      zones: {
        field: book ? [alchemicalScripture] : [],
        hand: [forbiddenTeachings, alchemicalScripture],
        "main-deck": copies(4),
      },
      opponent: { field: [alchemicalScripture] },
    });
    const original = p.zone("main-deck");
    p.activate(forbiddenTeachings, { reservePayment: pay(2) });
    passEffectsStack(game);
    const deck = book ? reorderGlimpse(game, p.id, 3) : original;
    expect(game.state.decision).toBeNull();
    expect(p.zone("hand")).toContainEqual(deck[0]);
    expect(p.zone("main-deck")).toEqual(deck.slice(1));
  });

for (const owner of ["self", "other", "neither"]) {
  it(`only a controlled Book permits Glimpse before the draw, Book=${owner}`, () => {
    const { game, deck } = activateBeforeGlimpse(forbiddenTeachings, 2, {
      field: owner === "self" ? [wornDiary] : [],
      opposingField: owner === "other" ? [wornDiary] : [],
    });
    const restored = restoreImbuedEntry(game);
    const p = restored.player("player-one");
    if (owner === "self") expect(p.zone("hand")).toHaveLength(0);
    const order = owner === "self" ? arrangeGlimpse(restored, p.id, 3, 2) : deck;
    passEffectsStack(restored);
    expect(p.zone("hand")).toEqual([order[0]]);
    expect(p.zone("main-deck")).toEqual(order.slice(1));
    expect(restored.state.stack).toHaveLength(0);
  });
}
