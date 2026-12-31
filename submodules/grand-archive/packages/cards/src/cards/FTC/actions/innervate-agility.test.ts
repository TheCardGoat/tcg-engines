import { describe, expect, it } from "vitest";
import {
  GrandArchiveTestEngine,
  grandArchiveObjectActiveKeywords,
} from "@tcg/grand-archive-engine/testing";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { glacialGuidance } from "../../DOA/actions/glacial-guidance.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { singeingLeap } from "../../PTM/actions/singeing-leap.ts";
import { explosiveRune } from "../items/explosive-rune.ts";
import { innervateAgility } from "./innervate-agility.ts";

function fixture(leveled = true, damage = 5) {
  const starter = enableAllTestElements(lineageTestChampion("Agility", 0)),
    next = enableAllTestElements(lineageTestChampion("Agility", 1));
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: "p1",
      champion: starter,
      lineage: leveled ? [next] : [],
      zones: {
        field: [giantTortoise, explosiveRune],
        hand: [
          innervateAgility,
          ...Array.from({ length: damage }, () => singeingLeap),
          ...Array.from({ length: damage + 3 }, () => woodlandSquirrels),
        ],
        "main-deck": [woodlandSquirrels, woodlandSquirrels],
      },
    },
    playerTwo: {
      id: "p2",
      champion: starter,
      zones: {
        field: [giantTortoise],
        hand: [fireball, glacialGuidance, ...Array.from({ length: 4 }, () => woodlandSquirrels)],
        "main-deck": [woodlandSquirrels, woodlandSquirrels],
      },
    },
  });
  const p = game.player("p1"),
    q = game.player("p2"),
    hero = p.card(starter).objectId;
  for (const leap of p.cards(singeingLeap, { zone: "hand" })) {
    p.activate(leap, {
      reservePayment: [
        { kind: "card", cardId: p.cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId },
      ],
    });
    passEffectsStack(game);
  }
  expect(game.markedDamage(hero)).toBe(damage);
  const pay = p
    .cards(woodlandSquirrels, { zone: "hand" })
    .slice(0, 2)
    .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
  return { game, p, q, hero, starter, next, pay };
}
/** @covers v43ehjdu50-a1 @covers v43ehjdu50-a2 */
describe("Innervate Agility — full additional costs and temporary chosen protection", () => {
  for (const leveled of [false, true])
    for (const damage of [4, 5, 7])
      for (const [mode, keyword] of [
        ["choice-1", "stealth"],
        ["choice-2", "spellshroud"],
      ] as const)
        it(`level available=${leveled}, damage=${damage}, chooses ${keyword}`, () => {
          const { game, p, q, hero, next, pay } = fixture(leveled, damage),
            before = structuredClone(game.state);
          const options = { reservePayment: pay, modeIds: [mode] };
          if (!leveled || damage < 5) {
            expect(() => p.activate(innervateAgility, options)).toThrow();
            expect(game.state).toEqual(before);
            return;
          }
          const own = p.card(giantTortoise).objectId,
            foe = q.card(giantTortoise).objectId,
            item = p.card(explosiveRune).objectId;
          p.activate(innervateAgility, options);
          expect(game.markedDamage(hero)).toBe(damage - 5);
          expect(p.cards(next, { zone: "material-deck" })).toHaveLength(1);
          expect(p.zone("memory")).toHaveLength(damage + 2);
          expect(
            grandArchiveObjectActiveKeywords(
              game.program,
              game.state,
              game.state.objects[own]!,
            ).some((k) => k.name === keyword),
          ).toBe(false);
          const copy = restoreImbuedEntry(game);
          for (const current of [game, copy]) {
            const has = (id: typeof own, name: string) =>
              grandArchiveObjectActiveKeywords(
                current.program,
                current.state,
                current.state.objects[id]!,
              ).some((k) => k.name === name);
            passEffectsStack(current);
            for (const id of [own, hero]) {
              expect(has(id, keyword)).toBe(true);
              expect(has(id, keyword === "stealth" ? "spellshroud" : "stealth")).toBe(false);
            }
            for (const id of [foe, item]) expect(has(id, keyword)).toBe(false);
            const later = current.player(p.id).cards(woodlandSquirrels, { zone: "hand" })[0]!;
            current.player(p.id).activate(later);
            passEffectsStack(current);
            expect(has(later.objectId, keyword)).toBe(false);
            expect(current.state.stack).toHaveLength(0);
            expect(current.state.decision).toBeNull();
            advanceToMain(current, q.id);
            for (const id of [own, hero]) expect(has(id, keyword)).toBe(false);
          }
          expect(copy.state).toEqual(game.state);
        });
  it("invalid modes and reserve payments do not delevel, heal, or move cards", () => {
    const { game, p, pay } = fixture(),
      before = structuredClone(game.state);
    for (const [modes, payment] of [
      [[], pay],
      [["unknown"], pay],
      [["choice-1", "choice-2"], pay],
      [["choice-1"], pay.slice(1)],
    ] as const) {
      expect(() =>
        p.activate(innervateAgility, { modeIds: modes, reservePayment: payment }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
    p.activate(innervateAgility, { modeIds: ["choice-1"], reservePayment: pay });
    passEffectsStack(game);
    expect(game.state.stack).toHaveLength(0);
  });
  it.each(["choice-1", "choice-2"])(
    "only the spellshroud option prevents an opposing spell targeting a protected ally: %s",
    (mode) => {
      const { game, p, q, pay } = fixture(),
        target = p.card(giantTortoise).objectId;
      p.activate(innervateAgility, { reservePayment: pay, modeIds: [mode] });
      passEffectsStack(game);
      p.pass();
      const before = structuredClone(game.state),
        options = {
          targets: { "target-1": [target] },
          reservePayment: q
            .cards(woodlandSquirrels, { zone: "hand" })
            .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
        };
      if (mode === "choice-2") {
        expect(() => q.activate(fireball, options)).toThrow();
        expect(game.state).toEqual(before);
      } else {
        q.activate(fireball, options);
        passEffectsStack(game);
        expect(game.markedDamage(target)).toBe(1);
      }
    },
  );
  it.each(["choice-1", "choice-2"])(
    "only stealth prevents an attack on a rested protected ally: %s",
    (mode) => {
      const { game, p, q, pay } = fixture();
      const target = p.card(giantTortoise),
        attacker = q.card(giantTortoise);
      advanceToMain(game, q.id);
      q.activate(glacialGuidance, {
        targets: { "target-1": [target.objectId] },
        reservePayment: [
          { kind: "card", cardId: q.cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId },
        ],
      });
      passEffectsStack(game);
      expect(game.state.objects[target.objectId]?.states.has("rested")).toBe(true);
      q.pass();
      p.activate(innervateAgility, { reservePayment: pay, modeIds: [mode] });
      passEffectsStack(game);
      const before = structuredClone(game.state);
      if (mode === "choice-1") {
        expect(() => q.declareAttack(attacker, target)).toThrow();
        expect(game.state).toEqual(before);
      } else {
        q.declareAttack(attacker, target);
        expect(game.state.combat?.attackerId).toBe(attacker.objectId);
      }
    },
  );
});
