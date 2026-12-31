import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import {
  advanceToMain,
  declareResolvedAttack,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { restoreImbuedEntry, resolveEntryTop } from "../../../testing/imbued-entry.ts";
import { goldenKnight } from "../../PTM/allies/golden-knight.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { deriveGrandArchiveNumericProperty } from "@tcg/grand-archive-engine/runtime";
import { marchOn } from "../../SP4/attacks/march-on.ts";
import { glacialGuidance } from "../../DOA/actions/glacial-guidance.ts";
import { explosiveRune } from "../../FTC/items/explosive-rune.ts";
import { royalLineDefense } from "./royal-line-defense.ts";

function fixture(attacker: "own" | "opponent" | "non-chessman" | "none" = "none", alice = false) {
  const champion = enableAllTestElements(lineageTestChampion(alice ? "Alice" : "Royal", 0));
  const game = GrandArchiveTestEngine.startFixture({
    firstPlayer: attacker === "opponent" ? "playerTwo" : "playerOne",
    playerOne: {
      id: "p1",
      champion,
      zones: {
        field: [goldenKnight, giantTortoise, explosiveRune],
        hand: [
          royalLineDefense,
          marchOn,
          fireball,
          ...Array.from({ length: 10 }, () => woodlandSquirrels),
        ],
        "main-deck": Array.from({ length: 4 }, () => woodlandSquirrels),
      },
    },
    playerTwo: {
      id: "p2",
      champion,
      zones: {
        field: [goldenKnight, giantTortoise, explosiveRune],
        hand: [
          fireball,
          marchOn,
          glacialGuidance,
          ...Array.from({ length: 8 }, () => woodlandSquirrels),
        ],
        "main-deck": Array.from({ length: 4 }, () => woodlandSquirrels),
      },
    },
  });
  const p = game.player("p1"),
    q = game.player("p2");
  if (attacker !== "none") {
    const a = attacker === "opponent" ? q : p,
      d = attacker === "opponent" ? p : q;
    a.declareAttack(attacker === "non-chessman" ? giantTortoise : goldenKnight, d.card(champion));
  }
  return { game, p, q, champion };
}
function opportunity(game: GrandArchiveTestEngine, player: string) {
  const wait = game.waitState();
  if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
  if (wait.playerId !== game.player(player).id) game.player(wait.playerId).pass();
}
/** @covers 9urNxU7SZw-a2 */
describe("Royal Line Defense — any attacking Chessman and temporary life", () => {
  it.each(["own", "opponent", "non-chessman", "none"] as const)(
    "negates only while a Chessman is attacking: %s",
    (attacker) => {
      const { game, p, q, champion } = fixture(attacker),
        target = p.card(champion).objectId;
      opportunity(game, q.id);
      q.activate(fireball, {
        targets: { "target-1": [target] },
        reservePayment: q
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, 4)
          .map((c) => ({ kind: "card", cardId: c.objectId })),
      });
      const spell = game.state.stack.at(-1)!.id;
      opportunity(game, p.id);
      p.activate(royalLineDefense, {
        modeIds: ["mode-2"],
        targets: { "target-card-activation": [spell] },
        reservePayment: p
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, 3)
          .map((c) => ({ kind: "card", cardId: c.objectId })),
      });
      const copy = restoreImbuedEntry(game);
      for (const current of [game, copy]) {
        passEffectsStack(current);
        expect(current.markedDamage(target)).toBe(
          attacker === "own" || attacker === "opponent" ? 0 : 1,
        );
        expect(current.state.stack).toHaveLength(0);
      }
      expect(copy.state).toEqual(game.state);
    },
  );
  for (const owner of ["p1", "p2"])
    for (const alice of [false, true])
      it(`gives ${owner}'s Chessman exactly three life until turn end, Alice=${alice}`, () => {
        const { game, p, q } = fixture("none", alice),
          target = game.player(owner).card(goldenKnight).objectId;
        p.activate(royalLineDefense, {
          modeIds: ["mode-1"],
          targets: { "target-1": [target] },
          reservePayment: payment(game, p.id, 3),
        });
        expect(life(game, target)).toBe(3);
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          passEffectsStack(current);
          expect(life(current, target)).toBe(6);
          expect(
            life(current, game.player(owner === "p1" ? "p2" : "p1").card(goldenKnight).objectId),
          ).toBe(3);
          advanceToMain(current, q.id);
          expect(life(current, target)).toBe(3);
        }
        expect(copy.state).toEqual(game.state);
      });
  it.each(["own", "opponent"] as const)(
    "ending combat in response banishes pending spells without refunding costs: %s",
    (attacker) => {
      const { game, p, q, champion } = fixture(attacker),
        target = p.card(champion).objectId;
      opportunity(game, q.id);
      q.activate(fireball, {
        targets: { "target-1": [target] },
        reservePayment: payment(game, q.id, 4),
      });
      const spell = game.state.stack.at(-1)!.id;
      opportunity(game, p.id);
      p.activate(royalLineDefense, {
        modeIds: ["mode-2"],
        targets: { "target-card-activation": [spell] },
        reservePayment: payment(game, p.id, 3),
      });
      opportunity(game, q.id);
      q.activate(glacialGuidance, {
        targets: {
          "target-1": [game.player(attacker === "own" ? p.id : q.id).card(goldenKnight).objectId],
        },
        reservePayment: payment(game, q.id, 1),
      });
      const copy = restoreImbuedEntry(game);
      for (const current of [game, copy]) {
        passEffectsStack(current);
        expect(current.state.combat).toBeNull();
        expect(current.markedDamage(target)).toBe(0);
        expect(current.player(p.id).card(royalLineDefense, { zone: "banishment" })).toBeDefined();
        expect(current.player(q.id).card(fireball, { zone: "banishment" })).toBeDefined();
        expect(current.player(p.id).zone("memory")).toHaveLength(3);
        expect(current.player(q.id).zone("memory")).toHaveLength(5);
      }
      expect(copy.state).toEqual(game.state);
    },
  );
  it("rejects missing, excess, non-Chessman and non-ally targets without paying", () => {
    const { game, p, q, champion } = fixture(),
      before = structuredClone(game.state);
    for (const targets of [
      [],
      [q.card(goldenKnight).objectId, q.card(goldenKnight).objectId],
      [q.card(giantTortoise).objectId],
      [q.card(champion).objectId],
      [q.card(explosiveRune).objectId],
    ]) {
      expect(() =>
        p.activate(royalLineDefense, {
          modeIds: ["mode-1"],
          targets: { "target-1": targets },
          reservePayment: payment(game, p.id, 3),
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
    p.activate(royalLineDefense, {
      modeIds: ["mode-1"],
      targets: { "target-1": [q.card(goldenKnight).objectId] },
      reservePayment: payment(game, p.id, 3),
    });
    passEffectsStack(game);
    expect(life(game, q.card(goldenKnight).objectId)).toBe(6);
  });
  it("cannot negate an activated ability", () => {
    const { game, p, q } = fixture("own");
    opportunity(game, q.id);
    q.activateAbility(explosiveRune, "1bqry41lw9-a1", {
      targets: { "target-ally": [p.card(goldenKnight).objectId] },
    });
    const target = game.state.stack.at(-1)!.id;
    opportunity(game, p.id);
    const before = structuredClone(game.state);
    expect(() =>
      p.activate(royalLineDefense, {
        modeIds: ["mode-2"],
        targets: { "target-card-activation": [target] },
        reservePayment: payment(game, p.id, 3),
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
    passEffectsStack(game);
    expect(game.markedDamage(p.card(goldenKnight).objectId)).toBe(1);
  });
});

function payment(game: GrandArchiveTestEngine, player: string, count: number) {
  return game
    .player(player)
    .cards(woodlandSquirrels, { zone: "hand" })
    .slice(0, count)
    .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
}
function life(
  game: GrandArchiveTestEngine,
  id: ReturnType<GrandArchiveTestEngine["card"]>["objectId"],
) {
  return deriveGrandArchiveNumericProperty(game.state.objects[id]!, "life", {
    program: game.program,
    state: game.state,
    controllerId: game.player("p1").id,
    bindings: {},
  });
}
/** @covers 9urNxU7SZw-a1 */
describe("Royal Line Defense — Alice and controlled Command history", () => {
  for (const alice of [false, true])
    for (const commandOwner of ["p1", "p2"])
      it(`Alice=${alice}, Command activated by ${commandOwner}`, () => {
        const { game, p, q } = fixture("none", alice);
        if (commandOwner === "p2") advanceToMain(game, q.id);
        const actor = game.player(commandOwner);
        actor.activate(marchOn, {
          reservePayment: payment(game, actor.id, 1),
          attackAttackerId: actor.card(goldenKnight).objectId,
        });
        opportunity(game, p.id);
        const cost = alice && commandOwner === "p1" ? 1 : 3,
          before = structuredClone(game.state),
          target = p.card(goldenKnight).objectId;
        for (const amount of [cost - 1, cost + 1]) {
          expect(() =>
            p.activate(royalLineDefense, {
              modeIds: ["mode-1"],
              targets: { "target-1": [target] },
              reservePayment: payment(game, p.id, amount),
            }),
          ).toThrow();
          expect(game.state).toEqual(before);
        }
        const memory = p.zone("memory").length;
        p.activate(royalLineDefense, {
          modeIds: ["mode-1"],
          targets: { "target-1": [target] },
          reservePayment: payment(game, p.id, cost),
        });
        expect(p.zone("memory")).toHaveLength(memory + cost);
        resolveEntryTop(game);
        expect(life(game, target)).toBe(6);
      });
  it("a prior-turn Command does not discount the card", () => {
    const { game, p, q, champion } = fixture("none", true);
    p.activate(marchOn, {
      reservePayment: payment(game, p.id, 1),
      attackAttackerId: p.card(goldenKnight).objectId,
    });
    passEffectsStack(game);
    declareResolvedAttack(
      game,
      p.card(goldenKnight).objectId,
      q.card(champion).objectId,
      "March On",
    );
    game.resolveCombatWithoutRetaliation();
    advanceToMain(game, q.id);
    opportunity(game, p.id);
    const target = p.card(goldenKnight).objectId,
      before = structuredClone(game.state);
    expect(() =>
      p.activate(royalLineDefense, {
        modeIds: ["mode-1"],
        targets: { "target-1": [target] },
        reservePayment: payment(game, p.id, 1),
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
    p.activate(royalLineDefense, {
      modeIds: ["mode-1"],
      targets: { "target-1": [target] },
      reservePayment: payment(game, p.id, 3),
    });
    passEffectsStack(game);
    expect(life(game, target)).toBe(6);
  });
});
