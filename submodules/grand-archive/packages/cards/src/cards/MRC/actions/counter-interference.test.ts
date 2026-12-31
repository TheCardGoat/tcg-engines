import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { counterInterference } from "./counter-interference.ts";
import { grayLupindroid } from "../../PRD/allies/gray-lupindroid.ts";
import { bubbleMage } from "../../P22/allies/bubble-mage.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { flamelashSubduer } from "../../DOA/allies/flamelash-subduer.ts";
import { powercell } from "../tokens/powercell.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";

function fixture(own = false, cells = 2, emptyDeck = false) {
  const champion = enableAllTestElements(
    createClassBonusTestChampion(flamelashSubduer, true, "activation-discount"),
  );
  const game = GrandArchiveTestEngine.startFixture({
    firstPlayer: own ? "playerOne" : "playerTwo",
    playerOne: {
      id: "p1",
      champion,
      zones: {
        field: [
          grayLupindroid,
          giantTortoise,
          flamelashSubduer,
          ...Array.from({ length: cells }, () => powercell),
        ],
        hand: [
          counterInterference,
          fireball,
          bubbleMage,
          ...Array.from({ length: 8 }, () => woodlandSquirrels),
        ],
        "main-deck": emptyDeck ? [] : [giantTortoise, giantTortoise],
      },
    },
    playerTwo: {
      id: "p2",
      champion,
      zones: {
        field: [grayLupindroid, powercell],
        hand: [fireball, bubbleMage, ...Array.from({ length: 6 }, () => woodlandSquirrels)],
      },
    },
  });
  return { game, p: game.player("p1"), q: game.player("p2"), champion };
}
function prepare(kind: "action" | "trigger" = "action", own = false, cells = 2, emptyDeck = false) {
  const f = fixture(own, cells, emptyDeck),
    { game, p, q } = f;
  const actor = own ? p : q,
    ally = p.card(grayLupindroid).objectId;
  const source = actor.card(kind === "action" ? fireball : bubbleMage).objectId;
  actor.activate(kind === "action" ? fireball : bubbleMage, {
    ...(kind === "action" ? { targets: { "target-1": [ally] } } : {}),
    reservePayment: actor
      .cards(woodlandSquirrels)
      .slice(0, kind === "action" ? 4 : 3)
      .map((c) => ({ kind: "card", cardId: c.objectId })),
  });
  if (kind === "trigger") {
    passEffectsStack(game);
    answerDecision(game, "announce-triggered-ability", { targets: { "target-unit": [ally] } });
  }
  const activation = game.state.stack.at(-1)!;
  const wait = game.waitState();
  if (wait.kind === "opportunity" && wait.playerId !== p.id) game.player(wait.playerId).pass();
  p.activate(counterInterference, {
    targets: { "target-activation": [activation.id] },
    reservePayment: p
      .cards(woodlandSquirrels, { zone: "hand" })
      .slice(0, 2)
      .map((c) => ({ kind: "card", cardId: c.objectId })),
  });
  const before = { hand: p.zone("hand"), deck: p.zone("main-deck"), memory: p.zone("memory") };
  passEffectsStack(game);
  return { ...f, ally, source, activation, before };
}
/** @covers CK4ZG5x6OF-a1 */
describe("Counter Interference — targeting restrictions and optional reward", () => {
  for (const kind of ["action", "trigger"] as const)
    for (const own of [false, true])
      for (const accept of [false, true])
        it(`${kind}, own=${own}, sacrifice=${accept}`, () => {
          const { game, p, ally, source, activation, before } = prepare(kind, own);
          expect(game.state.stack.some((s) => s.id === activation.id)).toBe(false);
          const cell = p.cards(powercell)[1]!.objectId;
          const copy = restoreImbuedEntry(game);
          for (const current of [game, copy]) {
            answerDecision(current, "resolve-optional-effect", accept);
            if (accept) answerDecision(current, "resolve-effect-choice", [cell]);
            passEffectsStack(current);
            expect(current.state.objects[ally]?.zone).toBe("field");
            expect(current.state.objects[ally]?.damage).toBe(0);
            expect(current.state.objects[ally]?.states.has("rested")).toBe(false);
            expect(current.state.objects[source]?.zone).toBe(
              kind === "action" ? "graveyard" : "field",
            );
            expect(current.player(p.id).zone("hand")).toEqual(
              accept ? [...before.hand, before.deck[0]!] : before.hand,
            );
            expect(current.player(p.id).zone("memory")).toEqual(before.memory);
            expect(current.player(p.id).cards(powercell, { zone: "field" })).toHaveLength(
              accept ? 1 : 2,
            );
            expect(current.state.decision).toBeNull();
            expect(current.state.stack).toHaveLength(0);
          }
          expect(copy.state).toEqual(game.state);
        });
  it("negates without drawing when no Powercell is available", () => {
    const { game, p, ally, before } = prepare("action", false, 0);
    if (game.state.decision?.kind === "resolve-optional-effect") {
      expect(() => answerDecision(game, "resolve-optional-effect", true)).toThrow();
      answerDecision(game, "resolve-optional-effect", false);
    }
    passEffectsStack(game);
    expect(game.state.objects[ally]?.zone).toBe("field");
    expect(p.zone("hand")).toEqual(before.hand);
    expect(game.state.stack).toHaveLength(0);
  });
  it.each([false, true])(
    "only loses to an empty deck if the sacrifice is accepted: %s",
    (accept) => {
      const { game, p } = prepare("action", false, 2, true);
      answerDecision(game, "resolve-optional-effect", accept);
      if (accept) answerDecision(game, "resolve-effect-choice", [p.cards(powercell)[0]!.objectId]);
      passEffectsStack(game);
      expect(game.state.players[p.id]?.lost).toBe(accept);
    },
  );
  it("rejects foreign Powercells, non-Powercells, duplicate or excess choices without mutation", () => {
    const { game, p, q } = prepare();
    answerDecision(game, "resolve-optional-effect", true);
    const cells = p.cards(powercell).map((c) => c.objectId),
      before = structuredClone(game.state);
    for (const ids of [
      [],
      [cells[0], cells[0]],
      cells,
      [q.card(powercell).objectId],
      [p.card(grayLupindroid).objectId],
    ]) {
      expect(() => answerDecision(game, "resolve-effect-choice", ids)).toThrow();
      expect(game.state).toEqual(before);
    }
    answerDecision(game, "resolve-effect-choice", [cells[1]]);
    passEffectsStack(game);
  });
  for (const targetKind of ["other-ally", "opponent-automaton", "champion"] as const)
    it(`rejects an action aimed at ${targetKind}`, () => {
      const { game, p, q, champion } = fixture();
      const target =
        targetKind === "other-ally"
          ? p.card(giantTortoise)
          : targetKind === "opponent-automaton"
            ? q.card(grayLupindroid)
            : p.card(champion);
      q.activate(fireball, {
        targets: { "target-1": [target.objectId] },
        reservePayment: q
          .cards(woodlandSquirrels)
          .slice(0, 4)
          .map((c) => ({ kind: "card", cardId: c.objectId })),
      });
      const item = game.state.stack.at(-1)!;
      q.pass();
      const before = structuredClone(game.state);
      expect(() =>
        p.activate(counterInterference, {
          targets: { "target-activation": [item.id] },
          reservePayment: p
            .cards(woodlandSquirrels)
            .slice(0, 2)
            .map((c) => ({ kind: "card", cardId: c.objectId })),
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
    });
  it("rejects an activated ability even when it targets your Automaton ally", () => {
    const { game, p } = fixture(true);
    p.activateAbility(flamelashSubduer, "1i6ierdDjq-a2", {
      targets: { "target-1": [p.card(grayLupindroid).objectId] },
    });
    const item = game.state.stack.at(-1)!,
      before = structuredClone(game.state);
    expect(() =>
      p.activate(counterInterference, {
        targets: { "target-activation": [item.id] },
        reservePayment: p
          .cards(woodlandSquirrels)
          .slice(0, 2)
          .map((c) => ({ kind: "card", cardId: c.objectId })),
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
  });
});
