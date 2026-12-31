import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  grantTestChampionLevel,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { explosiveRune } from "../../FTC/items/explosive-rune.ts";
import { combustiblePotion } from "../../RDO/items/combustible-potion.ts";
import { cheshireCatImpishGrin } from "../../P26/allies/cheshire-cat-impish-grin.ts";
import { elysianOrphan } from "../allies/elysian-orphan.ts";
import { vascularCollapse } from "./vascular-collapse.ts";

function fixture(level: number, aura = false) {
  const champion = enableAllTestElements(
    grantTestChampionLevel(
      createClassBonusTestChampion(vascularCollapse, true, "activation-discount"),
      level,
    ),
  );
  const field = [giantTortoise, explosiveRune, combustiblePotion, cheshireCatImpishGrin];
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: "p1",
      champion,
      zones: {
        field: [...field, ...(aura ? [elysianOrphan] : [])],
        hand: [vascularCollapse, woodlandSquirrels, woodlandSquirrels],
        "main-deck": [woodlandSquirrels],
      },
    },
    playerTwo: {
      id: "p2",
      champion,
      zones: { field, hand: [woodlandSquirrels], "main-deck": [woodlandSquirrels] },
    },
  });
  const p = game.player("p1"),
    q = game.player("p2");
  const pay = p
    .cards(woodlandSquirrels, { zone: "hand" })
    .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
  return { game, p, q, champion, pay };
}
/** @covers WaoGzrPGyd-a1 */
describe("Vascular Collapse — level-gated destruction and required targets", () => {
  for (const [level, aura] of [
    [0, false],
    [8, false],
    [9, false],
    [14, false],
    [15, false],
    [6, true],
    [7, true],
    [13, true],
  ] as const)
    for (const mode of ["destroy-one", "destroy-two", "destroy-all"] as const)
      it(`level ${level}, aura=${aura}, ${mode}`, () => {
        const { game, p, q, champion, pay } = fixture(level, aura),
          own = p.card(giantTortoise).objectId,
          foe = q.card(combustiblePotion).objectId;
        const targets: Record<string, readonly (typeof own)[]> =
          mode === "destroy-one"
            ? { "one-object": [foe] }
            : mode === "destroy-two"
              ? { "two-objects": [own, foe] }
              : {};
        const before = structuredClone(game.state),
          effective = level + (aura ? 2 : 0),
          required = mode === "destroy-all" ? 15 : mode === "destroy-two" ? 9 : 0;
        const options = { reservePayment: pay, modeIds: [mode], targets };
        if (effective < required) {
          expect(() => p.activate(vascularCollapse, options)).toThrow();
          expect(game.state).toEqual(before);
          return;
        }
        const expected = Object.values(game.state.objects)
          .filter(
            (o) =>
              o.zone === "field" &&
              o.id !== p.card(champion).objectId &&
              o.id !== q.card(champion).objectId,
          )
          .map((o) => o.id);
        p.activate(vascularCollapse, options);
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          passEffectsStack(current);
          if (mode === "destroy-all") {
            for (const id of expected) expect(current.state.objects[id]?.zone).not.toBe("field");
            expect(
              current
                .player(p.id)
                .zone("field")
                .map((c) => c.objectId),
            ).toEqual([p.card(champion).objectId]);
            expect(
              current
                .player(q.id)
                .zone("field")
                .map((c) => c.objectId),
            ).toEqual([q.card(champion).objectId]);
          } else {
            expect(current.state.objects[foe]?.zone).toBe("graveyard");
            expect(current.state.objects[own]?.zone).toBe(
              mode === "destroy-two" ? "graveyard" : "field",
            );
            expect(
              current.player(q.id).card(cheshireCatImpishGrin, { zone: "field" }),
            ).toBeDefined();
          }
          expect(current.state.stack).toHaveLength(0);
          expect(current.state.decision).toBeNull();
          expect(current.player(q.id).zone("hand")).toHaveLength(1);
        }
        expect(copy.state).toEqual(game.state);
      });
  it("rejects invalid counts, champions, Spellshroud, duplicate targets and underpayment atomically", () => {
    const { game, p, q, champion, pay } = fixture(15),
      own = p.card(giantTortoise).objectId,
      foe = q.card(combustiblePotion).objectId,
      before = structuredClone(game.state);
    for (const [mode, targets, payment] of [
      ["destroy-one", { "one-object": [] }, pay],
      ["destroy-one", { "one-object": [q.card(champion).objectId] }, pay],
      ["destroy-one", { "one-object": [q.card(cheshireCatImpishGrin).objectId] }, pay],
      ["destroy-two", { "two-objects": [own] }, pay],
      ["destroy-two", { "two-objects": [own, own] }, pay],
      ["destroy-two", { "two-objects": [own, foe, q.card(explosiveRune).objectId] }, pay],
      ["destroy-one", { "one-object": [own] }, pay.slice(1)],
    ] as const) {
      expect(() =>
        p.activate(vascularCollapse, { modeIds: [mode], targets, reservePayment: payment }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
    p.activate(vascularCollapse, {
      modeIds: ["destroy-one"],
      targets: { "one-object": [own] },
      reservePayment: pay,
    });
    passEffectsStack(game);
    expect(game.state.objects[own]?.zone).toBe("graveyard");
  });
  it("losing either required target fizzles the entire two-object effect, including restoration", () => {
    const { game, p, q, pay } = fixture(9),
      own = p.card(giantTortoise).objectId,
      rune = q.card(explosiveRune).objectId;
    p.activate(vascularCollapse, {
      modeIds: ["destroy-two"],
      targets: { "two-objects": [own, rune] },
      reservePayment: pay,
    });
    p.pass();
    q.activateAbility(explosiveRune, "1bqry41lw9-a1", { targets: { "target-ally": [own] } });
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      passEffectsStack(current);
      expect(current.state.objects[own]?.zone).toBe("field");
      expect(current.markedDamage(own)).toBe(1);
      expect(current.state.objects[rune]?.zone).toBe("banishment");
      expect(current.player(p.id).zone("memory")).toHaveLength(2);
      expect(current.player(p.id).card(vascularCollapse, { zone: "graveyard" })).toBeDefined();
    }
    expect(copy.state).toEqual(game.state);
  });
});
