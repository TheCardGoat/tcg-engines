import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { formidableYouxia } from "../../P24/allies/formidable-youxia.ts";
import { secondWind } from "../../DOA/actions/second-wind.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { vascularCollapse } from "../../PRD/actions/vascular-collapse.ts";
import { explosiveRune } from "../../FTC/items/explosive-rune.ts";
import { daQiaoCinderbinder } from "./da-qiao-cinderbinder.ts";

function fixture(matching = true, opposingSource = false) {
  const champion = enableAllTestElements(
    createClassBonusTestChampion(daQiaoCinderbinder, matching, "activation-discount"),
  );
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: "p1",
      champion,
      zones: {
        field: [daQiaoCinderbinder, giantTortoise, formidableYouxia, explosiveRune],
        hand: [
          fireball,
          fireball,
          vascularCollapse,
          ...Array.from({ length: 5 }, () => secondWind),
          ...Array.from({ length: 22 }, () => woodlandSquirrels),
        ],
        "main-deck": Array.from({ length: 12 }, () => woodlandSquirrels),
      },
    },
    playerTwo: {
      id: "p2",
      champion,
      zones: {
        field: [giantTortoise, formidableYouxia, ...(opposingSource ? [daQiaoCinderbinder] : [])],
        "main-deck": Array.from({ length: 12 }, () => woodlandSquirrels),
      },
    },
  });
  const p = game.player("p1"),
    q = game.player("p2");
  return { game, p, q, champion, source: p.card(daQiaoCinderbinder).objectId };
}
function payment(game: GrandArchiveTestEngine, count: number) {
  return game
    .player("p1")
    .cards(woodlandSquirrels, { zone: "hand" })
    .slice(0, count)
    .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
}
function opportunity(game: GrandArchiveTestEngine, player: string) {
  const wait = game.waitState();
  if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
  if (wait.playerId !== game.player(player).id) game.player(wait.playerId).pass();
}
function wakeSource(game: GrandArchiveTestEngine) {
  const p = game.player("p1");
  opportunity(game, p.id);
  p.activate(p.cards(secondWind, { zone: "hand" })[0]!, {
    reservePayment: payment(game, 3),
    targets: { "target-1": [p.card(daQiaoCinderbinder).objectId] },
  });
  passEffectsStack(game);
}
function mark(
  game: GrandArchiveTestEngine,
  target: ReturnType<GrandArchiveTestEngine["card"]>["objectId"],
) {
  const p = game.player("p1");
  opportunity(game, p.id);
  p.activateAbility(daQiaoCinderbinder, "ugl6g5znia-a2", {
    modeIds: ["mode-1"],
    targets: { "target-1": [target] },
  });
  passEffectsStack(game);
}
/** @covers ugl6g5znia-a2 */
describe("Da Qiao — frenzy mode and distinct-ally Empower", () => {
  for (const sequence of [[], [0], [0, 0, 0], [0, 1], [0, 1, 2]])
    it(`Empower counts distinct allies across both controllers: ${sequence.join(",") || "none"}`, () => {
      const { game, p, q, champion, source } = fixture();
      const targets = [
        p.card(giantTortoise).objectId,
        q.card(giantTortoise).objectId,
        q.card(formidableYouxia).objectId,
      ];
      for (const index of sequence) {
        mark(game, targets[index]!);
        wakeSource(game);
      }
      for (let i = 0; i < targets.length; i++)
        expect(game.state.objects[targets[i]!]!.counters["named:frenzy"] ?? 0).toBe(
          sequence.filter((x) => x === i).length,
        );
      p.activateAbility(daQiaoCinderbinder, "ugl6g5znia-a2", { modeIds: ["mode-2"] });
      expect(game.state.objects[source]?.states.has("rested")).toBe(true);
      const copy = restoreImbuedEntry(game);
      for (const current of [game, copy]) {
        passEffectsStack(current);
        const target = current.player(q.id).card(champion).objectId;
        for (let spell = 0; spell < 2; spell++) {
          current
            .player(p.id)
            .activate(current.player(p.id).cards(fireball, { zone: "hand" })[0]!, {
              reservePayment: payment(current, 2),
              targets: { "target-1": [target] },
            });
          expect(current.state.stack.at(-1)?.activationStates.includes("empowered")).toBe(
            spell === 0 && new Set(sequence).size > 0,
          );
          passEffectsStack(current);
          expect(current.markedDamage(target)).toBe(1 + new Set(sequence).size + spell);
        }
      }
      expect(copy.state).toEqual(game.state);
    });
  it.each(["mode-1", "mode-2"])("requires Class Bonus and an awake source for %s", (mode) => {
    const disabled = fixture(false),
      before = structuredClone(disabled.game.state);
    expect(() =>
      disabled.p.activateAbility(daQiaoCinderbinder, "ugl6g5znia-a2", {
        modeIds: [mode],
        ...(mode === "mode-1"
          ? { targets: { "target-1": [disabled.q.card(giantTortoise).objectId] } }
          : {}),
      }),
    ).toThrow();
    expect(disabled.game.state).toEqual(before);
    const { game, p, q } = fixture();
    p.activateAbility(daQiaoCinderbinder, "ugl6g5znia-a2", {
      modeIds: [mode],
      ...(mode === "mode-1" ? { targets: { "target-1": [q.card(giantTortoise).objectId] } } : {}),
    });
    passEffectsStack(game);
    const rested = structuredClone(game.state);
    expect(() =>
      p.activateAbility(daQiaoCinderbinder, "ugl6g5znia-a2", { modeIds: ["mode-2"] }),
    ).toThrow();
    expect(game.state).toEqual(rested);
  });
  it("rejects invalid modes and targets before resting", () => {
    const { game, p, q, champion } = fixture(),
      before = structuredClone(game.state);
    for (const [modes, targets] of [
      [[], {}],
      [["mode-1", "mode-2"], {}],
      [["unknown"], {}],
      [["mode-1"], { "target-1": [q.card(champion).objectId] }],
      [["mode-1"], { "target-1": [p.card(explosiveRune).objectId] }],
      [["mode-1"], { "target-1": [] }],
      [
        ["mode-1"],
        { "target-1": [p.card(giantTortoise).objectId, q.card(giantTortoise).objectId] },
      ],
    ] as const) {
      expect(() =>
        p.activateAbility(daQiaoCinderbinder, "ugl6g5znia-a2", { modeIds: modes, targets }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
    mark(game, q.card(giantTortoise).objectId);
    expect(game.state.objects[q.card(giantTortoise).objectId]?.counters["named:frenzy"]).toBe(1);
  });

  it("counts a newly frenzied opposing ally when Empower resolves", () => {
    const { game, p, q, champion } = fixture(true, true);
    mark(game, p.card(giantTortoise).objectId);
    wakeSource(game);
    p.activateAbility(daQiaoCinderbinder, "ugl6g5znia-a2", { modeIds: ["mode-2"] });
    opportunity(game, q.id);
    q.activateAbility(daQiaoCinderbinder, "ugl6g5znia-a2", {
      modeIds: ["mode-1"],
      targets: { "target-1": [q.card(giantTortoise).objectId] },
    });
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      passEffectsStack(current);
      const target = current.player(q.id).card(champion).objectId;
      current.player(p.id).activate(current.player(p.id).cards(fireball, { zone: "hand" })[0]!, {
        reservePayment: payment(current, 2),
        targets: { "target-1": [target] },
      });
      passEffectsStack(current);
      expect(current.markedDamage(target)).toBe(3);
    }
    expect(copy.state).toEqual(game.state);
  });
  it.each(["source", "counted-ally"])(
    "recomputes the field count after %s leaves in response",
    (removed) => {
      const { game, p, q, source, champion } = fixture(),
        ally = p.card(giantTortoise).objectId;
      mark(game, ally);
      wakeSource(game);
      p.activateAbility(daQiaoCinderbinder, "ugl6g5znia-a2", { modeIds: ["mode-2"] });
      p.activate(vascularCollapse, {
        reservePayment: payment(game, 2),
        modeIds: ["destroy-one"],
        targets: { "one-object": [removed === "source" ? source : ally] },
      });
      const copy = restoreImbuedEntry(game);
      for (const current of [game, copy]) {
        passEffectsStack(current);
        const target = current.player(q.id).card(champion).objectId;
        current.player(p.id).activate(current.player(p.id).cards(fireball, { zone: "hand" })[0]!, {
          reservePayment: payment(current, 2),
          targets: { "target-1": [target] },
        });
        passEffectsStack(current);
        expect(current.markedDamage(target)).toBe(removed === "source" ? 2 : 1);
      }
      expect(copy.state).toEqual(game.state);
    },
  );
  it("unused Empower expires at turn end", () => {
    const { game, p, q, champion } = fixture();
    mark(game, q.card(giantTortoise).objectId);
    wakeSource(game);
    p.activateAbility(daQiaoCinderbinder, "ugl6g5znia-a2", { modeIds: ["mode-2"] });
    passEffectsStack(game);
    advanceToMain(game, q.id);
    advanceToMain(game, p.id);
    const target = q.card(champion).objectId;
    p.activate(p.cards(fireball, { zone: "hand" })[0]!, {
      reservePayment: payment(game, 2),
      targets: { "target-1": [target] },
    });
    passEffectsStack(game);
    expect(game.markedDamage(target)).toBe(1);
  });
});
/** @covers ugl6g5znia-a1 */
describe("Da Qiao — frenzy prevents obedience on either side", () => {
  it.each(["p1", "p2"])(
    "prevents %s's frenzied ally from attacking, and removal restores obedience",
    (owner) => {
      const { game, p, q, champion, source } = fixture(),
        actor = game.player(owner),
        target = actor.card(giantTortoise);
      mark(game, target.objectId);
      if (owner === "p2") advanceToMain(game, q.id);
      const defender = owner === "p1" ? q : p,
        before = structuredClone(game.state);
      expect(() => actor.declareAttack(target, defender.card(champion))).toThrow();
      expect(game.state).toEqual(before);
      opportunity(game, p.id);
      p.activate(vascularCollapse, {
        reservePayment: payment(game, 2),
        modeIds: ["destroy-one"],
        targets: { "one-object": [source] },
      });
      passEffectsStack(game);
      expect(game.state.objects[source]?.zone).toBe("graveyard");
      opportunity(game, actor.id);
      actor.declareAttack(target, defender.card(champion));
      expect(game.state.combat?.attackerId).toBe(target.objectId);
      expect(game.state.objects[target.objectId]?.counters["named:frenzy"]).toBe(1);
    },
  );
  it.each(["p1", "p2"])(
    "prevents an awake frenzied Da Qiao controlled by %s from activating",
    (owner) => {
      const { game, p } = fixture(true, owner === "p2"),
        actor = game.player(owner),
        target = actor.card(daQiaoCinderbinder).objectId;
      mark(game, target);
      if (owner === "p1") wakeSource(game);
      opportunity(game, actor.id);
      expect(game.state.objects[target]?.states.has("rested")).toBe(false);
      const before = structuredClone(game.state);
      expect(() =>
        actor.activateAbility(daQiaoCinderbinder, "ugl6g5znia-a2", { modeIds: ["mode-2"] }),
      ).toThrow();
      expect(game.state).toEqual(before);
    },
  );
  it.each([false, true])(
    "Intercept still triggers but only an obedient ally can redirect: frenzy=%s",
    (frenzy) => {
      const { game, p, q, champion } = fixture(),
        target = q.card(formidableYouxia).objectId,
        hero = q.card(champion).objectId;
      if (frenzy) mark(game, target);
      p.declareAttack(giantTortoise, q.card(champion));
      expect(game.state.stack.some((item) => item.sourceId === target)).toBe(true);
      const copy = restoreImbuedEntry(game);
      for (const current of [game, copy]) {
        passEffectsStack(current);
        if (current.state.decision?.kind === "resolve-optional-effect")
          answerDecision(current, "resolve-optional-effect", true);
        passEffectsStack(current);
        expect(current.state.combat?.targetIds).toEqual([frenzy ? hero : target]);
      }
      expect(copy.state).toEqual(game.state);
    },
  );
  it("removing Da Qiao in response lets a frenzied ally intercept", () => {
    const { game, p, q, source, champion } = fixture(),
      target = q.card(formidableYouxia).objectId;
    mark(game, target);
    p.declareAttack(giantTortoise, q.card(champion));
    expect(game.state.stack.some((item) => item.sourceId === target)).toBe(true);
    p.activate(vascularCollapse, {
      reservePayment: payment(game, 2),
      modeIds: ["destroy-one"],
      targets: { "one-object": [source] },
    });
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      passEffectsStack(current);
      expect(current.state.objects[source]?.zone).toBe("graveyard");
      expect(current.state.decision?.kind).toBe("resolve-optional-effect");
      answerDecision(current, "resolve-optional-effect", true);
      passEffectsStack(current);
      expect(current.state.combat?.targetIds).toEqual([target]);
      expect(current.state.objects[target]?.counters["named:frenzy"]).toBe(1);
    }
    expect(copy.state).toEqual(game.state);
  });
});
