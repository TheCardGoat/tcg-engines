import { describe, expect, it } from "vitest";
import { deriveGrandArchiveNumericProperty } from "@tcg/grand-archive-engine/runtime";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { proveClassBonusFloatingMemory } from "../../../testing/class-bonus-floating-memory.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { grayWolf } from "../../DOA/allies/gray-wolf.ts";
import { goldenRook } from "../../PTM/allies/golden-rook.ts";
import { keeperOfTheWild } from "./keeper-of-the-wild.ts";

/** @covers 9krp8brw64-a2 */
describe("Keeper of the Wild — Class Bonus Floating Memory", () => {
  proveClassBonusFloatingMemory({ card: keeperOfTheWild });
});

/** @covers 9krp8brw64-a1 */
for (const chosen of ["none", "Animal", "Beast"])
  it(`sacrifices immediately and grants temporary life to up to one friendly Animal or Beast, ${chosen}`, () => {
    const { game, p, q, object, stat } = cardScenario(keeperOfTheWild, {
      zones: { field: [keeperOfTheWild, giantTortoise, grayWolf, blitzMage] },
      opponent: { field: [grayWolf], "main-deck": copies(2) },
    });
    const source = p.card(keeperOfTheWild),
      animal = p.card(giantTortoise),
      beast = p.card(grayWolf);
    const use = (cards: (typeof animal)[]) =>
      p.activateAbility(source, "9krp8brw64-a1", {
        targets: { "target-1": cards.map((c) => c.objectId) },
      });
    const before = game.state;
    for (const invalid of [[q.card(grayWolf)], [p.card(blitzMage)], [animal, beast]])
      expect(() => use(invalid)).toThrow();
    expect(game.state).toEqual(before);
    use(chosen === "none" ? [] : [chosen === "Animal" ? animal : beast]);
    expect(object(source).zone).toBe("graveyard");
    expect([stat(animal, "life"), stat(beast, "life")]).toEqual([6, 2]);
    passEffectsStack(game);
    expect([stat(animal, "life"), stat(beast, "life")]).toEqual([
      chosen === "Animal" ? 8 : 6,
      chosen === "Beast" ? 4 : 2,
    ]);
    advanceToMain(game, q.id);
    expect([stat(animal, "life"), stat(beast, "life")]).toEqual([6, 2]);
  });

for (const selected of [grayWolf, giantTortoise, undefined]) {
  it(`sacrifices to grant exactly +2 life to a friendly Animal or Beast through the turn (${selected?.slug ?? "no target"})`, () => {
    const champion = createClassBonusTestChampion(keeperOfTheWild, false, "activation-discount");
    let game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        champion,
        zones: { field: [keeperOfTheWild, grayWolf, giantTortoise, goldenRook] },
      },
      playerTwo: { champion, zones: { field: [giantTortoise], "main-deck": [grayWolf, grayWolf] } },
    });
    const p = game.player("player-one"),
      q = game.player("player-two");
    const source = p.card(keeperOfTheWild),
      beast = p.card(grayWolf),
      animal = p.card(giantTortoise);
    const life = (ref: typeof beast) =>
      deriveGrandArchiveNumericProperty(game.state.objects[ref.objectId]!, "life", {
        program: game.program,
        state: game.state,
        controllerId: p.id,
        bindings: {},
      });
    for (const ids of [
      [p.card(goldenRook).objectId],
      [q.card(giantTortoise).objectId],
      [beast.objectId, animal.objectId],
    ]) {
      const before = game.state;
      expect(() =>
        p.activateAbility(source, "9krp8brw64-a1", { targets: { "target-1": ids } }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
    p.activateAbility(source, "9krp8brw64-a1", {
      targets: { "target-1": selected ? [p.card(selected).objectId] : [] },
    });
    expect(p.zone("graveyard")).toEqual([source]);
    expect([life(beast), life(animal)]).toEqual([2, 6]);
    game = restoreImbuedEntry(game);
    passEffectsStack(game);
    expect([life(beast), life(animal)]).toEqual([
      selected === grayWolf ? 4 : 2,
      selected === giantTortoise ? 8 : 6,
    ]);
    advanceToMain(game, q.id);
    expect([life(beast), life(animal)]).toEqual([2, 6]);
  });
}
