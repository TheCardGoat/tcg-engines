import { describe } from "vitest";
import { heirloomOfSpectra } from "./heirloom-of-spectra.ts";
import { proveBanishItemDraw } from "../../../testing/banish-item-draw.ts";
/** @covers 0sVdvpQKXq-a2 */
describe("heirloomOfSpectra — banish to draw", () => {
  proveBanishItemDraw({
    card: heirloomOfSpectra,
    abilityId: "0sVdvpQKXq-a2",
    cost: 3,
    destination: "memory",
  });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { grandArchiveObjectCurrentCharacteristics } from "@tcg/grand-archive-engine/runtime";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import {
  advanceToMain,
  answerDecision,
  declareResolvedAttack,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { restoreImbuedEntry, resolveEntryTop } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { luxemSight } from "../../DOA/actions/luxem-sight.ts";
import { gleamingCut } from "../../DOA/attacks/gleaming-cut.ts";
import { umbraSight } from "../../ALC/actions/umbra-sight.ts";
import { fanOfInsight } from "../../AMB/items/fan-of-insight.ts";

function fixture(firstPlayer: "playerOne" | "playerTwo" = "playerOne") {
  const base = createClassBonusTestChampion(luxemSight, true, "activation-discount");
  // Both printed and normalized elements satisfy Element Bonus, so failure to
  // recover independently proves ability removal rather than only element loss.
  const champion = enableAllTestElements({
    ...base,
    layout: {
      kind: "single-faced",
      face: { ...requireSingleFace(base), elements: ["LUXEM", "NORM"] },
    },
  });
  const zones = () => ({
    field: [heirloomOfSpectra, fanOfInsight],
    memory: [luxemSight],
    hand: [
      luxemSight,
      gleamingCut,
      umbraSight,
      umbraSight,
      fireball,
      fireball,
      ...Array.from({ length: 12 }, () => woodlandSquirrels),
    ],
    graveyard: [umbraSight],
    "main-deck": Array.from({ length: 14 }, () => woodlandSquirrels),
  });
  const game = GrandArchiveTestEngine.startFixture({
    firstPlayer,
    playerOne: { id: "p1", champion, zones: zones() },
    playerTwo: { id: "p2", champion, zones: zones() },
  });
  return { game, champion };
}
function opportunity(game: GrandArchiveTestEngine, player: string) {
  const wait = game.waitState();
  if (wait.kind !== "opportunity") throw new Error(`Expected Opportunity, found ${wait.kind}`);
  if (wait.playerId !== game.player(player).id) game.player(wait.playerId).pass();
}
function mode(game: GrandArchiveTestEngine, modeId: string) {
  opportunity(game, "p1");
  const source = game.player("p1").card(heirloomOfSpectra);
  game.player("p1").activateAbility(source, "0sVdvpQKXq-a1", { modeIds: [modeId] });
  expect(game.state.objects[source.objectId]?.zone).toBe("banishment");
}
function elements(
  game: GrandArchiveTestEngine,
  id: ReturnType<GrandArchiveTestEngine["card"]>["objectId"],
) {
  return grandArchiveObjectCurrentCharacteristics(game.program, game.state, game.state.objects[id]!)
    .elements;
}
function curse(game: GrandArchiveTestEngine, owner: string) {
  opportunity(game, owner);
  const p = game.player(owner),
    source = p.cards(umbraSight, { zone: "hand" })[0]!;
  p.activate(source);
  passEffectsStack(game);
  answerDecision(game, "resolve-optional-effect", true);
  passEffectsStack(game);
  expect(game.state.objects[source.objectId]?.zone).toBe("inner-lineage");
  return source.objectId;
}
/** @covers 0sVdvpQKXq-a1 */
describe("Heirloom of Spectra — memory normalization and lineage Curse choice", () => {
  for (const actor of ["p1", "p2"])
    for (const enabled of [false, true])
      it(`memory reveal retains printed element and recovery only outside the opposing suppression: actor=${actor}, active=${enabled}`, () => {
        const { game, champion } = fixture(actor === "p1" ? "playerOne" : "playerTwo"),
          p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1"),
          memory = p.card(luxemSight, { zone: "memory" }).objectId,
          hero = p.card(champion).objectId,
          foe = q.card(champion).objectId;
        // An actual spell puts a damage counter on the revealing player's champion.
        p.activate(p.cards(fireball, { zone: "hand" })[0]!, {
          reservePayment: p
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, 4)
            .map((c) => ({ kind: "card", cardId: c.objectId })),
          targets: { "target-1": [hero] },
        });
        passEffectsStack(game);
        expect(game.markedDamage(hero)).toBe(1);
        if (enabled) {
          mode(game, "normalize-memory");
          passEffectsStack(game);
        }
        opportunity(game, actor);
        p.activate(gleamingCut, {
          attackAttackerId: hero,
          reservePayment: p
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, 2)
            .map((c) => ({ kind: "card", cardId: c.objectId })),
        });
        passEffectsStack(game);
        declareResolvedAttack(game, hero, foe, "Gleaming Cut reveal");
        passEffectsStack(game);
        const copy = restoreImbuedEntry(game),
          blocked = enabled && actor === "p2";
        for (const current of [game, copy]) {
          expect(elements(current, memory)).toEqual([blocked ? "NORM" : "LUXEM"]);
          answerDecision(current, "resolve-effect-choice", [memory]);
          passEffectsStack(current);
          expect(current.markedDamage(hero)).toBe(blocked ? 1 : 0);
          current.resolveCombatWithoutRetaliation();
          expect(current.markedDamage(foe)).toBe(blocked ? 2 : 4);
        }
        expect(copy.state).toEqual(game.state);
      });
  it("normalizes later memory arrivals, restores abilities on leaving, and expires on retained opposing memory", () => {
    const { game, champion } = fixture("playerTwo"),
      q = game.player("p2"),
      p = game.player("p1"),
      retained = q.card(luxemSight, { zone: "memory" }).objectId,
      later = q.card(luxemSight, { zone: "hand" }).objectId,
      own = p.card(luxemSight, { zone: "memory" }).objectId;
    mode(game, "normalize-memory");
    passEffectsStack(game);
    expect(elements(game, retained)).toEqual(["NORM"]);
    expect(elements(game, own)).toEqual(["LUXEM"]);
    opportunity(game, "p2");
    q.activate(q.cards(fireball, { zone: "hand" })[0]!, {
      reservePayment: [
        { kind: "card", cardId: later },
        ...q
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, 3)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      ],
      targets: { "target-1": [p.card(champion).objectId] },
    });
    passEffectsStack(game);
    expect(game.state.objects[later]?.zone).toBe("memory");
    expect(elements(game, later)).toEqual(["NORM"]);
    opportunity(game, "p2");
    q.activateAbility(fanOfInsight, "sz1ty7vq6z-a2");
    passEffectsStack(game);
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      answerDecision(current, "resolve-effect-choice", [later]);
      passEffectsStack(current);
      expect(elements(current, later)).toEqual(["LUXEM"]);
      expect(elements(current, retained)).toEqual(["NORM"]);
      opportunity(current, "p2");
      const actor = current.player("p2"),
        before = actor.zone("hand").length,
        source = actor.card(luxemSight, { zone: "hand" });
      actor.activate(source);
      passEffectsStack(current);
      expect(actor.zone("hand")).toHaveLength(before);
      expect(current.state.objects[later]?.zone).toBe("graveyard");
      advanceToMain(current, "p1");
      expect(current.state.objects[retained]?.zone).toBe("memory");
      expect(elements(current, retained)).toEqual(["LUXEM"]);
    }
    expect(copy.state).toEqual(game.state);
  });
  for (const owner of ["p1", "p2"])
    for (const count of [1, 2])
      it(`chooses one Curse from ${owner}'s lineage at resolution (${count} available there)`, () => {
        const { game, champion } = fixture(),
          p = game.player("p1"),
          q = game.player("p2"),
          own = curse(game, "p1"),
          other = curse(game, "p2");
        if (count === 2) curse(game, owner);
        const candidates = [
            ...p.cards(umbraSight, { zone: "inner-lineage" }),
            ...q.cards(umbraSight, { zone: "inner-lineage" }),
          ].map((c) => c.objectId),
          chosen = owner === "p1" ? own : other;
        mode(game, "banish-curse");
        passEffectsStack(game);
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          const decision = current.state.decision;
          expect(decision).toMatchObject({ kind: "resolve-effect-choice", playerId: p.id });
          if (decision?.kind !== "resolve-effect-choice") throw new Error("Expected Curse choice");
          const before = structuredClone(current.state);
          expect(() =>
            current.player(q.id).execute({
              move: "answer-decision",
              decisionId: decision.id,
              stateVersion: decision.stateVersion,
              answer: [chosen],
            }),
          ).toThrow();
          expect(current.state).toEqual(before);
          for (const invalid of [
            [],
            [own, other],
            [chosen, chosen],
            [p.card(champion).objectId],
            [p.card(umbraSight, { zone: "graveyard" }).objectId],
            [q.cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId],
          ]) {
            expect(() => answerDecision(current, "resolve-effect-choice", invalid)).toThrow();
            expect(current.state).toEqual(before);
          }
          answerDecision(current, "resolve-effect-choice", [chosen]);
          passEffectsStack(current);
          for (const id of candidates)
            expect(current.state.objects[id]?.zone).toBe(
              id === chosen ? "banishment" : "inner-lineage",
            );
          expect(
            current
              .player(owner)
              .cards(umbraSight, { zone: "banishment" })
              .map((c) => c.objectId),
          ).toEqual([chosen]);
        }
        expect(copy.state).toEqual(game.state);
      });
  it("resolves with no Curse available without returning the paid source", () => {
    const { game } = fixture();
    mode(game, "banish-curse");
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      passEffectsStack(current);
      expect(current.state.decision).toBeNull();
      expect(current.state.stack).toHaveLength(0);
      expect(current.player("p1").card(heirloomOfSpectra, { zone: "banishment" })).toBeDefined();
    }
    expect(copy.state).toEqual(game.state);
  });
  it("can select a Curse added to lineage after mode announcement", () => {
    const { game } = fixture();
    mode(game, "banish-curse");
    opportunity(game, "p2");
    const q = game.player("p2"),
      source = q.cards(umbraSight, { zone: "hand" })[0]!;
    q.activate(source);
    // Resolve only the response's draw and optional lineage entry before Spectra.
    while (game.state.stack.at(-1)?.sourceId === source.objectId && !game.state.decision)
      resolveEntryTop(game);
    answerDecision(game, "resolve-optional-effect", true);
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      passEffectsStack(current);
      if (current.state.decision?.kind === "resolve-effect-choice") {
        answerDecision(current, "resolve-effect-choice", [source.objectId]);
        passEffectsStack(current);
      }
      expect(current.state.objects[source.objectId]?.zone).toBe("banishment");
    }
    expect(copy.state).toEqual(game.state);
  });
  it("rejects invalid mode declarations before banishing the source", () => {
    const { game } = fixture(),
      p = game.player("p1"),
      before = structuredClone(game.state);
    for (const modeIds of [
      [],
      ["unknown"],
      ["normalize-memory", "banish-curse"],
      ["normalize-memory", "normalize-memory"],
    ]) {
      expect(() => p.activateAbility(heirloomOfSpectra, "0sVdvpQKXq-a1", { modeIds })).toThrow();
      expect(game.state).toEqual(before);
    }
  });
});

it.each([false, true])(
  "memory arrivals lose abilities immediately and regain them after expiry: expired=%s",
  (expired) => {
    const { game, champion } = fixture("playerTwo"),
      p = game.player("p1"),
      q = game.player("p2"),
      hero = q.card(champion).objectId,
      foe = p.card(champion).objectId,
      later = q.card(luxemSight, { zone: "hand" }).objectId;
    mode(game, "normalize-memory");
    passEffectsStack(game);
    opportunity(game, "p2");
    q.activate(q.cards(fireball, { zone: "hand" })[0]!, {
      reservePayment: [
        { kind: "card", cardId: later },
        ...q
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, 3)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      ],
      targets: { "target-1": [hero] },
    });
    passEffectsStack(game);
    expect(game.markedDamage(hero)).toBe(1);
    expect(elements(game, later)).toEqual(["NORM"]);
    if (expired) {
      advanceToMain(game, "p1");
      advanceToMain(game, "p2");
      expect(game.state.objects[later]?.zone).toBe("hand");
    }
    opportunity(game, "p2");
    q.activate(gleamingCut, {
      attackAttackerId: hero,
      reservePayment: expired
        ? [
            { kind: "card", cardId: later },
            { kind: "card", cardId: q.cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId },
          ]
        : q
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, 2)
            .map((c) => ({ kind: "card", cardId: c.objectId })),
    });
    passEffectsStack(game);
    declareResolvedAttack(game, hero, foe, "Gleaming Cut after memory arrival");
    passEffectsStack(game);
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      expect(elements(current, later)).toEqual([expired ? "LUXEM" : "NORM"]);
      answerDecision(current, "resolve-effect-choice", [later]);
      passEffectsStack(current);
      expect(current.markedDamage(hero)).toBe(expired ? 0 : 1);
      current.resolveCombatWithoutRetaliation();
      expect(current.markedDamage(foe)).toBe(expired ? 4 : 2);
    }
    expect(copy.state).toEqual(game.state);
  },
);
