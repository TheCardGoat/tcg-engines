import { describe } from "vitest";
import { harnessLightning } from "./harness-lightning.ts";
import { proveShenjuElementPermission } from "../../../testing/shenju-element-permission.ts";
/** @covers bzwj7ztr78-a1 */
describe("harnessLightning — arcane Shenju element permission", () => {
  proveShenjuElementPermission(harnessLightning);
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { deriveGrandArchiveNumericProperty } from "@tcg/grand-archive-engine/runtime";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry, resolveEntryTop } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import { explosiveRune } from "../../FTC/items/explosive-rune.ts";
import { cheshireCatImpishGrin } from "../../P26/allies/cheshire-cat-impish-grin.ts";

function fixture() {
  const champion = enableAllTestElements(
    createClassBonusTestChampion(harnessLightning, true, "activation-discount"),
  );
  const zones = () => ({
    field: [giantTortoise, cheshireCatImpishGrin, explosiveRune],
    hand: [
      harnessLightning,
      harnessLightning,
      fireball,
      fireball,
      reclaim,
      ...Array.from({ length: 12 }, () => woodlandSquirrels),
    ],
    "main-deck": Array.from({ length: 10 }, () => woodlandSquirrels),
  });
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: { id: "p1", champion, zones: zones() },
    playerTwo: { id: "p2", champion, zones: zones() },
  });
  return { game, champion };
}
function payment(game: GrandArchiveTestEngine, actor: string, count: number) {
  return game
    .player(actor)
    .cards(woodlandSquirrels, { zone: "hand" })
    .slice(0, count)
    .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
}
function opportunity(game: GrandArchiveTestEngine, actor: string) {
  const wait = game.waitState();
  if (wait.kind !== "opportunity") throw new Error(`Expected Opportunity, found ${wait.kind}`);
  if (wait.playerId !== game.player(actor).id) game.player(wait.playerId).pass();
}
function activateMode(
  game: GrandArchiveTestEngine,
  mode: string,
  target?: ReturnType<GrandArchiveTestEngine["card"]>["objectId"],
) {
  const p = game.player("p1"),
    source = p.cards(harnessLightning, { zone: "hand" })[0]!;
  opportunity(game, "p1");
  p.activate(source, {
    modeIds: [mode],
    reservePayment: payment(game, "p1", 1),
    ...(target ? { targets: { "target-1": [target] } } : {}),
  });
  expect(game.state.objects[source.objectId]?.zone).toBe("effects-stack");
  return source.objectId;
}
function power(
  game: GrandArchiveTestEngine,
  target: ReturnType<GrandArchiveTestEngine["card"]>["objectId"],
) {
  const object = game.state.objects[target]!;
  return deriveGrandArchiveNumericProperty(object, "power", {
    program: game.program,
    state: game.state,
    controllerId: object.controllerId,
    bindings: {},
  });
}
function fire(game: GrandArchiveTestEngine, champion: ReturnType<typeof fixture>["champion"]) {
  opportunity(game, "p1");
  const p = game.player("p1");
  p.activate(p.cards(fireball, { zone: "hand" })[0]!, {
    reservePayment: payment(game, "p1", 2),
    targets: { "target-1": [game.player("p2").card(champion).objectId] },
  });
}
/** @covers bzwj7ztr78-a2 */
describe("Harness Lightning — modal reward and self-banish", () => {
  it.each([1, 2])("%s resolving copies stack Empower for exactly the next Spell", (count) => {
    const { game, champion } = fixture(),
      sources = [];
    for (let i = 0; i < count; i++) {
      sources.push(activateMode(game, "mode-1"));
      passEffectsStack(game);
    }
    for (const id of sources) expect(game.state.objects[id]?.zone).toBe("banishment");
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      for (let cast = 0; cast < 2; cast++) {
        fire(current, champion);
        expect(current.state.stack.at(-1)?.activationStates.includes("empowered")).toBe(cast === 0);
        passEffectsStack(current);
        expect(current.markedDamage(current.player("p2").card(champion).objectId)).toBe(
          4 * count + 1 + cast,
        );
      }
    }
    expect(copy.state).toEqual(game.state);
  });
  it("does not empower a response before Harness Lightning resolves", () => {
    const { game, champion } = fixture(),
      source = activateMode(game, "mode-1");
    fire(game, champion);
    expect(game.state.stack.at(-1)?.activationStates.includes("empowered")).toBe(false);
    resolveEntryTop(game);
    expect(game.markedDamage(game.player("p2").card(champion).objectId)).toBe(1);
    expect(game.state.objects[source]?.zone).toBe("effects-stack");
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      passEffectsStack(current);
      fire(current, champion);
      passEffectsStack(current);
      expect(current.markedDamage(current.player("p2").card(champion).objectId)).toBe(6);
      expect(current.state.objects[source]?.zone).toBe("banishment");
    }
    expect(copy.state).toEqual(game.state);
  });
  it("unused Empower expires at turn end", () => {
    const { game, champion } = fixture();
    activateMode(game, "mode-1");
    passEffectsStack(game);
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      advanceToMain(current, "p2");
      advanceToMain(current, "p1");
      fire(current, champion);
      expect(current.state.stack.at(-1)?.activationStates.includes("empowered")).toBe(false);
      passEffectsStack(current);
      expect(current.markedDamage(current.player("p2").card(champion).objectId)).toBe(1);
    }
    expect(copy.state).toEqual(game.state);
  });
  for (const owner of ["p1", "p2"])
    for (const card of [giantTortoise, cheshireCatImpishGrin])
      it(`Skill mode grants four power to ${owner}'s ${card.slug}, including Spellshroud`, () => {
        const { game, champion } = fixture(),
          target = game.player(owner).card(card).objectId,
          source = activateMode(game, "mode-2", target),
          other = game.player(owner === "p1" ? "p2" : "p1").card(card).objectId;
        expect(power(game, target)).toBe(1);
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          passEffectsStack(current);
          expect(current.state.objects[source]?.zone).toBe("banishment");
          expect(power(current, target)).toBe(5);
          expect(power(current, other)).toBe(1);
          fire(current, champion);
          expect(current.state.stack.at(-1)?.activationStates.includes("empowered")).toBe(false);
          passEffectsStack(current);
          expect(current.markedDamage(current.player("p2").card(champion).objectId)).toBe(1);
          if (owner === "p1") {
            current
              .player("p1")
              .declareAttack(current.player("p1").card(card), current.player("p2").card(champion));
            current.resolveCombatWithoutRetaliation();
            expect(current.markedDamage(current.player("p2").card(champion).objectId)).toBe(6);
          }
          advanceToMain(current, "p2");
          expect(power(current, target)).toBe(1);
        }
        expect(copy.state).toEqual(game.state);
      });
  it("power mode does not consume a previously granted Empower because it is a Skill", () => {
    const { game, champion } = fixture();
    activateMode(game, "mode-1");
    passEffectsStack(game);
    activateMode(game, "mode-2", game.player("p1").card(giantTortoise).objectId);
    expect(game.state.stack.at(-1)?.activationStates.includes("empowered")).toBe(false);
    passEffectsStack(game);
    fire(game, champion);
    expect(game.state.stack.at(-1)?.activationStates.includes("empowered")).toBe(true);
    passEffectsStack(game);
    expect(game.markedDamage(game.player("p2").card(champion).objectId)).toBe(5);
  });
  it.each(["p1", "p2"])(
    "still banishes itself when %s's target returns to hand, without granting power",
    (owner) => {
      const { game } = fixture(),
        actor = game.player(owner),
        target = actor.card(giantTortoise).objectId,
        source = activateMode(game, "mode-2", target);
      opportunity(game, owner);
      actor.activate(reclaim, {
        reservePayment: payment(game, owner, 2),
        targets: { "target-1": [target] },
      });
      const copy = restoreImbuedEntry(game);
      for (const current of [game, copy]) {
        passEffectsStack(current);
        expect(current.state.objects[target]?.zone).toBe("hand");
        // Action 5.1 preserves the alternate destination even when the effect fizzles.
        expect(current.state.objects[source]?.zone).toBe("banishment");
        expect(current.player("p1").cards(woodlandSquirrels, { zone: "memory" })).toHaveLength(
          owner === "p1" ? 3 : 1,
        );
        if (owner === "p1") {
          current
            .player("p1")
            .activate(giantTortoise, { reservePayment: payment(current, "p1", 4) });
          passEffectsStack(current);
          expect(power(current, target)).toBe(1);
        }
      }
      expect(copy.state).toEqual(game.state);
    },
  );
  it("rejects invalid modes, targets, and payment before any state change", () => {
    const { game, champion } = fixture(),
      p = game.player("p1"),
      q = game.player("p2"),
      source = p.cards(harnessLightning, { zone: "hand" })[0]!,
      before = structuredClone(game.state);
    for (const modeIds of [[], ["unknown"], ["mode-1", "mode-2"], ["mode-1", "mode-1"]]) {
      expect(() =>
        p.activate(source, { modeIds, reservePayment: payment(game, "p1", 1) }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
    for (const targets of [
      [],
      [p.card(champion).objectId],
      [q.card(explosiveRune).objectId],
      [p.cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId],
      [p.card(giantTortoise).objectId, q.card(giantTortoise).objectId],
    ]) {
      expect(() =>
        p.activate(source, {
          modeIds: ["mode-2"],
          targets: { "target-1": targets },
          reservePayment: payment(game, "p1", 1),
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
    for (const count of [0, 2]) {
      expect(() =>
        p.activate(source, { modeIds: ["mode-1"], reservePayment: payment(game, "p1", count) }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
  });
});
