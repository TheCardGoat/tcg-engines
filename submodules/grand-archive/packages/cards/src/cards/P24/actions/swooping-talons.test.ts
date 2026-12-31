import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { explosiveRune } from "../../FTC/items/explosive-rune.ts";
import { necklaceOfHindsight } from "../../DTR/items/necklace-of-hindsight.ts";
import { combustiblePotion } from "../../RDO/items/combustible-potion.ts";
import { soothingPotion } from "../../RDO/items/soothing-potion.ts";
import { swoopingTalons } from "./swooping-talons.ts";

function fixture(level: number) {
  const champion = lineageTestChampion("Talons", 0);
  const field = [
    giantTortoise,
    woodlandSquirrels,
    explosiveRune,
    necklaceOfHindsight,
    combustiblePotion,
    soothingPotion,
  ];
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: "p1",
      champion,
      lineage: Array.from({ length: level }, (_, i) => lineageTestChampion("Talons", i + 1)),
      zones: {
        field,
        hand: [swoopingTalons, woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
      },
    },
    playerTwo: { id: "p2", champion, zones: { field } },
  });
  const p = game.player("p1"),
    q = game.player("p2");
  const pay = p
    .cards(woodlandSquirrels, { zone: "hand" })
    .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
  return { game, p, q, champion, pay };
}
/** @covers rj52215upu-a1 */
describe("Swooping Talons — damage or level-gated item destruction", () => {
  for (const level of [0, 1, 2])
    for (const owner of ["p1", "p2"])
      it(`damage is available at level ${level} against ${owner}'s ally`, () => {
        const { game, p, pay } = fixture(level),
          target = game.player(owner).card(giantTortoise).objectId;
        p.activate(swoopingTalons, {
          reservePayment: pay,
          modeIds: ["mode-1"],
          targets: { "target-1": [target] },
        });
        expect(game.markedDamage(target)).toBe(0);
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          passEffectsStack(current);
          expect(current.markedDamage(target)).toBe(2);
          expect(current.state.objects[target]?.zone).toBe("field");
        }
        expect(copy.state).toEqual(game.state);
      });
  for (const level of [1, 2])
    for (const owner of ["p1", "p2"])
      for (const [item, eligible, destination] of [
        [explosiveRune, true, "banishment"],
        [necklaceOfHindsight, false, "field"],
        [combustiblePotion, true, "graveyard"],
        [soothingPotion, false, "field"],
      ] as const)
        it(`level ${level}, ${owner}'s ${item.slug}: ${eligible ? "eligible cost" : "ineligible cost"}`, () => {
          const { game, p, pay } = fixture(level),
            target = game.player(owner).card(item).objectId;
          const options = {
              reservePayment: pay,
              modeIds: ["mode-2"],
              targets: { "target-1": [target] },
            },
            before = structuredClone(game.state);
          if (level < 2 || !eligible) {
            expect(() => p.activate(swoopingTalons, options)).toThrow();
            expect(game.state).toEqual(before);
            return;
          }
          p.activate(swoopingTalons, options);
          const copy = restoreImbuedEntry(game);
          for (const current of [game, copy]) {
            expect(current.state.objects[target]?.zone).toBe("field");
            passEffectsStack(current);
            expect(current.state.objects[target]?.zone).toBe(destination);
            expect(current.state.stack).toHaveLength(0);
          }
          expect(copy.state).toEqual(game.state);
        });
  it("kills a one-life ally without harming the other units", () => {
    const { game, p, q, pay, champion } = fixture(0),
      target = q.card(woodlandSquirrels, { zone: "field" }).objectId;
    p.activate(swoopingTalons, {
      reservePayment: pay,
      modeIds: ["mode-1"],
      targets: { "target-1": [target] },
    });
    passEffectsStack(game);
    expect(game.state.objects[target]?.zone).toBe("graveyard");
    expect(game.markedDamage(q.card(giantTortoise).objectId)).toBe(0);
    expect(game.markedDamage(q.card(champion).objectId)).toBe(0);
  });
  it("rejects invalid modes, wrong target types, counts, and underpayment atomically", () => {
    const { game, p, q, pay, champion } = fixture(2),
      ally = q.card(giantTortoise).objectId,
      item = q.card(combustiblePotion).objectId,
      before = structuredClone(game.state);
    for (const [modes, targets, payment] of [
      [[], [ally], pay],
      [["unknown"], [ally], pay],
      [["mode-1", "mode-2"], [ally], pay],
      [["mode-1"], [item], pay],
      [["mode-2"], [ally], pay],
      [["mode-1"], [q.card(champion).objectId], pay],
      [["mode-1"], [], pay],
      [["mode-1"], [ally, ally], pay],
      [["mode-1"], [ally], pay.slice(1)],
    ] as const) {
      expect(() =>
        p.activate(swoopingTalons, {
          modeIds: modes,
          targets: { "target-1": targets },
          reservePayment: payment,
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
    p.activate(swoopingTalons, {
      reservePayment: pay,
      modeIds: ["mode-2"],
      targets: { "target-1": [item] },
    });
    passEffectsStack(game);
    expect(game.state.objects[item]?.zone).toBe("graveyard");
  });
  it("fizzles after the selected item banishes itself in response, without refunding payment", () => {
    const { game, p, q, pay } = fixture(2),
      target = q.card(explosiveRune).objectId,
      ally = p.card(giantTortoise).objectId;
    p.activate(swoopingTalons, {
      reservePayment: pay,
      modeIds: ["mode-2"],
      targets: { "target-1": [target] },
    });
    p.pass();
    q.activateAbility(explosiveRune, "1bqry41lw9-a1", { targets: { "target-ally": [ally] } });
    expect(game.state.objects[target]?.zone).toBe("banishment");
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      passEffectsStack(current);
      expect(current.markedDamage(ally)).toBe(1);
      expect(current.player(p.id).zone("memory")).toHaveLength(3);
      expect(current.player(p.id).card(swoopingTalons, { zone: "graveyard" })).toBeDefined();
      expect(current.state.stack).toHaveLength(0);
      expect(current.player(p.id).card(explosiveRune, { zone: "field" })).toBeDefined();
    }
    expect(copy.state).toEqual(game.state);
  });
});
