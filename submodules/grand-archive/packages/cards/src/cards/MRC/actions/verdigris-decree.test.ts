import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { deriveGrandArchiveNumericProperty } from "@tcg/grand-archive-engine/runtime";
import { verdigrisDecree } from "./verdigris-decree.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";

/** @covers 7cx66hjlgx-a1 */
describe("Verdigris Decree — Imbue", () => {
  proveImbueKeyword({
    card: verdigrisDecree,
    cost: { kind: "reserve", amount: 3 },
    threshold: 3,
    requirement: "source-elements",
  });
});

describe("Verdigris Decree — independent mode targets", () => {
  it("suppresses one ally and increases another ally's power", () => {
    const champion = createClassBonusTestChampion(verdigrisDecree, false, "activation-discount");
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        champion,
        zones: { hand: Array.from({ length: 4 }, () => verdigrisDecree), field: [giantTortoise] },
      },
      playerTwo: { champion, zones: { field: [giantTortoise] } },
    });
    const p = game.player("player-one"),
      q = game.player("player-two");
    const [source, ...payments] = p.cards(verdigrisDecree, { zone: "hand" });
    const own = p.card(giantTortoise),
      foe = q.card(giantTortoise);
    const power = () =>
      deriveGrandArchiveNumericProperty(game.state.objects[own.objectId]!, "power", {
        program: game.program,
        state: game.state,
        controllerId: p.id,
        bindings: {},
      });
    const before = power();
    if (before === undefined) throw new Error("The target ally must have a power stat");
    p.activate(source!, {
      modeIds: ["mode-1", "mode-2"],
      revealForImbue: true,
      reservePayment: payments.map((card) => ({ kind: "card" as const, cardId: card.objectId })),
      targets: { "target-1": [foe.objectId], "mode-2:target-1": [own.objectId] },
    });
    passEffectsStack(game);
    expect(game.state.objects[foe.objectId]!.zone).toBe("banishment");
    expect(game.state.objects[own.objectId]!.zone).toBe("field");
    expect(power()).toBe(before + 2);
  });
});

import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, answerDecision } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import { cheshireCatImpishGrin } from "../../P26/allies/cheshire-cat-impish-grin.ts";
import { flowerbud } from "../../HVN/tokens/flowerbud.ts";
import { frozenDivinity } from "../../RDO/phantasias/frozen-divinity.ts";
import { explosiveRune } from "../../FTC/items/explosive-rune.ts";

function modalFixture() {
  const champion = enableAllTestElements(
    createClassBonusTestChampion(verdigrisDecree, false, "activation-discount"),
  );
  const zones = () => ({
    field: [giantTortoise, woodlandSquirrels, cheshireCatImpishGrin, flowerbud, explosiveRune],
    hand: [
      ...Array.from({ length: 4 }, () => verdigrisDecree),
      reclaim,
      frozenDivinity,
      ...Array.from({ length: 8 }, () => woodlandSquirrels),
    ],
    "main-deck": Array.from({ length: 6 }, () => woodlandSquirrels),
  });
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: { id: "p1", champion, zones: zones() },
    playerTwo: { id: "p2", champion, zones: zones() },
  });
  return { game, champion };
}
function modalPayment(game: GrandArchiveTestEngine, matching = 3) {
  const p = game.player("p1");
  return [
    ...p.cards(verdigrisDecree, { zone: "hand" }).slice(1, matching + 1),
    ...p.cards(woodlandSquirrels, { zone: "hand" }).slice(0, 3 - matching),
  ].map((c) => ({ kind: "card" as const, cardId: c.objectId }));
}
function normalPayment(game: GrandArchiveTestEngine, actor: string, amount: number) {
  return game
    .player(actor)
    .cards(woodlandSquirrels, { zone: "hand" })
    .slice(0, amount)
    .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
}
function modalPower(
  game: GrandArchiveTestEngine,
  id: ReturnType<GrandArchiveTestEngine["card"]>["objectId"],
) {
  const object = game.state.objects[id]!;
  return deriveGrandArchiveNumericProperty(object, "power", {
    program: game.program,
    state: game.state,
    controllerId: object.controllerId,
    bindings: {},
  });
}
function modalOpportunity(game: GrandArchiveTestEngine, actor: string) {
  const wait = game.waitState();
  if (wait.kind !== "opportunity") throw new Error(`Expected Opportunity, found ${wait.kind}`);
  if (wait.playerId !== actor) game.player(wait.playerId).pass();
}
function reachModalEnd(game: GrandArchiveTestEngine) {
  for (let step = 0; step < 64 && game.state.turn.phase !== "end"; step++) {
    const wait = game.waitState();
    if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
    game.player(wait.playerId).pass();
  }
  expect(game.state.turn.phase).toBe("end");
  if (game.state.decision?.kind === "order-triggered-abilities")
    answerDecision(game, "order-triggered-abilities", game.state.decision.pendingTriggerIds);
}
const bindings = {
  "mode-1": "target-1",
  "mode-2": "mode-2:target-1",
  "mode-3": "mode-3:target-1",
} as const;
type VerdigrisMode = keyof typeof bindings;
const modeGroups: VerdigrisMode[][] = [
  ["mode-1"],
  ["mode-2"],
  ["mode-3"],
  ["mode-1", "mode-2"],
  ["mode-1", "mode-3"],
  ["mode-2", "mode-3"],
];

/** @covers 7cx66hjlgx-a2 */
describe("Verdigris Decree — all modal effects and optional targets", () => {
  for (const modeIds of modeGroups)
    for (const owner of ["p1", "p2"]) {
      it(`${owner}'s independent targets resolve only ${modeIds.join(" + ")}`, () => {
        const { game, champion } = modalFixture(),
          p = game.player("p1"),
          recipient = game.player(owner);
        const source = p.cards(verdigrisDecree, { zone: "hand" })[0]!;
        const suppressed = recipient.card(giantTortoise).objectId,
          boosted = recipient.card(woodlandSquirrels, { zone: "field" }).objectId,
          destroyed = recipient.card(flowerbud).objectId;
        const ids = { "mode-1": suppressed, "mode-2": boosted, "mode-3": destroyed };
        const targets = Object.fromEntries(modeIds.map((mode) => [bindings[mode], [ids[mode]]]));
        p.activate(source, {
          modeIds: [...modeIds].reverse(),
          targets,
          revealForImbue: modeIds.length === 2,
          reservePayment: modalPayment(game),
        });
        expect(game.state.stack.at(-1)?.activationStates.includes("imbued")).toBe(
          modeIds.length === 2,
        );
        expect(game.state.objects[suppressed]?.zone).toBe("field");
        expect(modalPower(game, boosted)).toBe(1);
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          passEffectsStack(current);
          expect(current.state.objects[source.objectId]?.zone).toBe("graveyard");
          expect(current.state.objects[suppressed]?.zone).toBe(
            modeIds.includes("mode-1") ? "banishment" : "field",
          );
          expect(modalPower(current, boosted)).toBe(modeIds.includes("mode-2") ? 3 : 1);
          if (modeIds.includes("mode-3")) expect(current.state.objects[destroyed]).toBeUndefined();
          else expect(current.state.objects[destroyed]?.zone).toBe("field");
          const untouched = current.player(owner === "p1" ? "p2" : "p1");
          expect(current.state.objects[untouched.card(giantTortoise).objectId]?.zone).toBe("field");
          expect(
            modalPower(current, untouched.card(woodlandSquirrels, { zone: "field" }).objectId),
          ).toBe(1);
          if (owner === "p1") {
            current
              .player("p1")
              .declareAttack(
                current.player("p1").card(woodlandSquirrels, { zone: "field" }),
                current.player("p2").card(champion),
              );
            current.resolveCombatWithoutRetaliation();
            expect(current.markedDamage(current.player("p2").card(champion).objectId)).toBe(
              modeIds.includes("mode-2") ? 3 : 1,
            );
          }
          reachModalEnd(current);
          if (modeIds.includes("mode-1"))
            expect(current.state.objects[suppressed]?.zone).toBe("banishment");
          passEffectsStack(current);
          expect(current.state.objects[suppressed]?.zone).toBe("field");
          expect(current.state.objects[suppressed]?.controllerId).toBe(owner);
          expect(current.state.objects[suppressed]?.states.has("rested")).toBe(false);
          advanceToMain(current, "p2");
          expect(modalPower(current, boosted)).toBe(1);
        }
        expect(copy.state).toEqual(game.state);
      });
    }
  for (const modeIds of modeGroups)
    it(`permits zero targets for ${modeIds.join(" + ")}`, () => {
      const { game } = modalFixture(),
        p = game.player("p1"),
        source = p.cards(verdigrisDecree, { zone: "hand" })[0]!;
      const fields = [p.zone("field"), game.player("p2").zone("field")]
        .flat()
        .map((c) => c.objectId);
      p.activate(source, {
        modeIds,
        targets: Object.fromEntries(modeIds.map((mode) => [bindings[mode], []])),
        revealForImbue: modeIds.length === 2,
        reservePayment: modalPayment(game),
      });
      const copy = restoreImbuedEntry(game);
      for (const current of [game, copy]) {
        passEffectsStack(current);
        expect(current.state.stack).toHaveLength(0);
        expect(current.state.decision).toBeNull();
        expect(current.state.objects[source.objectId]?.zone).toBe("graveyard");
        for (const id of fields) expect(current.state.objects[id]?.zone).toBe("field");
      }
      expect(copy.state).toEqual(game.state);
    });
  for (const matching of [0, 2, 3])
    for (const reveal of [false, true])
      it(`requires precisely ${matching === 3 && reveal ? "two" : "one"} modes with ${matching} matching payment cards, reveal=${reveal}`, () => {
        const { game } = modalFixture(),
          p = game.player("p1"),
          source = p.cards(verdigrisDecree, { zone: "hand" })[0]!,
          imbued = matching === 3 && reveal;
        const before = structuredClone(game.state),
          base = { reservePayment: modalPayment(game, matching), revealForImbue: reveal };
        for (const modeIds of [
          [],
          ["unknown"],
          ["mode-1", "mode-1"],
          ["mode-1", "mode-2", "mode-3"],
          imbued ? ["mode-1"] : ["mode-1", "mode-2"],
        ]) {
          expect(() => p.activate(source, { ...base, modeIds })).toThrow();
          expect(game.state).toEqual(before);
        }
        p.activate(source, { ...base, modeIds: imbued ? ["mode-1", "mode-2"] : ["mode-1"] });
        expect(game.state.stack.at(-1)?.activationStates.includes("imbued")).toBe(imbued);
        passEffectsStack(game);
        expect(game.state.objects[source.objectId]?.zone).toBe("graveyard");
      });
  for (const mode of ["mode-1", "mode-2", "mode-3"] as const)
    it(`rejects wrong types/zones, excess targets and Spellshroud for ${mode}`, () => {
      const { game, champion } = modalFixture(),
        p = game.player("p1"),
        q = game.player("p2"),
        source = p.cards(verdigrisDecree, { zone: "hand" })[0]!;
      const before = structuredClone(game.state);
      const invalid = [
        [p.card(champion).objectId],
        [q.card(explosiveRune).objectId],
        [p.cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId],
        [p.card(giantTortoise).objectId, q.card(giantTortoise).objectId],
        ...(mode === "mode-3"
          ? [[q.card(giantTortoise).objectId]]
          : [
              [q.card(flowerbud).objectId],
              [p.card(cheshireCatImpishGrin).objectId],
              [q.card(cheshireCatImpishGrin).objectId],
            ]),
      ];
      for (const target of invalid) {
        expect(() =>
          p.activate(source, {
            modeIds: [mode],
            reservePayment: modalPayment(game),
            targets: { [bindings[mode]]: target },
          }),
        ).toThrow();
        expect(game.state).toEqual(before);
      }
    });
  for (const lost of ["suppress", "power", "destroy"] as const)
    it(`loss of the optional ${lost} target does not prevent the other chosen mode`, () => {
      const { game } = modalFixture(),
        p = game.player("p1"),
        q = game.player("p2"),
        source = p.cards(verdigrisDecree, { zone: "hand" })[0]!,
        ally = q.card(giantTortoise),
        token = q.card(flowerbud),
        boost = p.card(woodlandSquirrels, { zone: "field" });
      const modeIds = lost === "destroy" ? ["mode-2", "mode-3"] : ["mode-1", "mode-2"];
      p.activate(source, {
        modeIds,
        revealForImbue: true,
        reservePayment: modalPayment(game),
        targets:
          lost === "destroy"
            ? { "mode-2:target-1": [boost.objectId], "mode-3:target-1": [token.objectId] }
            : lost === "suppress"
              ? { "target-1": [ally.objectId], "mode-2:target-1": [boost.objectId] }
              : {
                  "target-1": [p.card(giantTortoise).objectId],
                  "mode-2:target-1": [ally.objectId],
                },
      });
      modalOpportunity(game, "p2");
      q.activate(lost === "destroy" ? q.cards(verdigrisDecree, { zone: "hand" })[0]! : reclaim, {
        ...(lost === "destroy" ? { modeIds: ["mode-3"] } : {}),
        reservePayment: normalPayment(game, "p2", lost === "destroy" ? 3 : 2),
        targets: {
          [lost === "destroy" ? "mode-3:target-1" : "target-1"]: [
            lost === "destroy" ? token.objectId : ally.objectId,
          ],
        },
      });
      const copy = restoreImbuedEntry(game);
      for (const current of [game, copy]) {
        passEffectsStack(current);
        expect(current.state.objects[source.objectId]?.zone).toBe("graveyard");
        if (lost === "destroy") expect(current.state.objects[token.objectId]).toBeUndefined();
        else expect(current.state.objects[ally.objectId]?.zone).toBe("hand");
        if (lost === "power")
          expect(
            current.state.objects[current.player("p1").card(giantTortoise).objectId]?.zone,
          ).toBe("banishment");
        else expect(modalPower(current, boost.objectId)).toBe(3);
      }
      expect(copy.state).toEqual(game.state);
    });
  it("destroys a non-token Phantasia to its owner's graveyard", () => {
    const { game } = modalFixture(),
      p = game.player("p1"),
      q = game.player("p2");
    p.activate(frozenDivinity, { reservePayment: normalPayment(game, "p1", 2) });
    passEffectsStack(game);
    const target = p.card(frozenDivinity),
      source = q.cards(verdigrisDecree, { zone: "hand" })[0]!;
    modalOpportunity(game, "p2");
    q.activate(source, {
      modeIds: ["mode-3"],
      reservePayment: normalPayment(game, "p2", 3),
      targets: { "mode-3:target-1": [target.objectId] },
    });
    passEffectsStack(game);
    expect(game.state.objects[target.objectId]?.zone).toBe("graveyard");
    expect(p.cards(frozenDivinity, { zone: "graveyard" })).toHaveLength(1);
  });
});
