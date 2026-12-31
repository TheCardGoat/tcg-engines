import { describe } from "vitest";

import { proveClassBonusActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";
import { extricatingTouch } from "./extricating-touch.ts";

/** @covers 4a8hl5dben-a1 */
describe("Extricating Touch — Class Bonus activation discount", () => {
  proveClassBonusActivationDiscount({ card: extricatingTouch, discount: 1 });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry, resolveEntryTop } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { luxemSight } from "../../DOA/actions/luxem-sight.ts";

function fixture(count = 3) {
  const champion = enableAllTestElements(
    createClassBonusTestChampion(extricatingTouch, true, "activation-discount"),
  );
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: "p1",
      champion,
      zones: {
        hand: [
          extricatingTouch,
          woodlandSquirrels,
          woodlandSquirrels,
          ...Array.from({ length: count }, () => fireball),
        ],
        memory: Array.from({ length: count }, () => luxemSight),
        "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
      },
    },
    playerTwo: {
      id: "p2",
      champion,
      zones: {
        hand: Array.from({ length: count }, () => fireball),
        memory: Array.from({ length: count }, () => luxemSight),
        "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
      },
    },
  });
  return { game, champion };
}
function activate(game: GrandArchiveTestEngine, zone: "hand" | "memory", target: string) {
  const p = game.player("p1"),
    source = p.card(extricatingTouch);
  p.activate(source, {
    modeIds: [zone],
    targets: { "target-player": [game.player(target).id] },
    reservePayment: p
      .cards(woodlandSquirrels, { zone: "hand" })
      .slice(0, 2)
      .map((c) => ({ kind: "card", cardId: c.objectId })),
  });
  return source.objectId;
}
function publicZoneIds(
  game: GrandArchiveTestEngine,
  viewer: string,
  owner: string,
  zone: "hand" | "memory",
) {
  const value = game
    .view(game.player(viewer).id)
    .players.find((p) => p.id === game.player(owner).id)!.zones[zone];
  return (value.visibility === "hidden" ? value.revealedObjects : value.objects).map((o) => o.id);
}
/** @covers 4a8hl5dben-a2 */
describe("Extricating Touch — reveal then controller-selected discard", () => {
  for (const owner of ["p1", "p2"])
    for (const zone of ["hand", "memory"] as const)
      for (const count of [0, 1, 3])
        it(`chooses one card from ${owner}'s ${zone}, initial count=${count}`, () => {
          const { game } = fixture(count),
            p = game.player("p1"),
            q = game.player("p2"),
            target = game.player(owner),
            otherZone = zone === "hand" ? "memory" : "hand";
          expect(publicZoneIds(game, "p1", "p2", zone)).toEqual([]);
          const source = activate(game, zone, owner),
            cards = target.zone(zone).map((c) => c.objectId),
            untouched = target.zone(otherZone).map((c) => c.objectId),
            selected = cards.at(-1);
          expect(publicZoneIds(game, "p1", "p2", zone)).toEqual([]);
          passEffectsStack(game);
          const copy = restoreImbuedEntry(game);
          for (const current of [game, copy]) {
            const decision = current.state.decision;
            if (cards.length > 1) {
              expect(decision).toMatchObject({ kind: "resolve-effect-choice", playerId: p.id });
              if (decision?.kind !== "resolve-effect-choice")
                throw new Error("Expected discard choice");
              expect(
                current.state.eventHistory
                  .filter((event) => event.type === "card-revealed" && event.from === zone)
                  .map((event) => (event.type === "card-revealed" ? event.objectId : "")),
              ).toEqual(cards);
              const before = structuredClone(current.state);
              expect(() =>
                current.player(q.id).execute({
                  move: "answer-decision",
                  decisionId: decision.id,
                  stateVersion: decision.stateVersion,
                  answer: [selected],
                }),
              ).toThrow();
              expect(current.state).toEqual(before);
              for (const invalid of [
                [],
                [cards[0]!, cards[1]!],
                [cards[0]!, cards[0]!],
                [source],
                ...(untouched.length ? [[untouched[0]!]] : []),
              ]) {
                expect(() => answerDecision(current, "resolve-effect-choice", invalid)).toThrow();
                expect(current.state).toEqual(before);
              }
              answerDecision(current, "resolve-effect-choice", [selected]);
              passEffectsStack(current);
              const after = structuredClone(current.state);
              expect(() =>
                current.player(p.id).execute({
                  move: "answer-decision",
                  decisionId: decision.id,
                  stateVersion: decision.stateVersion,
                  answer: [selected],
                }),
              ).toThrow();
              expect(current.state).toEqual(after);
            }
            expect(current.state.decision).toBeNull();
            expect(
              current
                .player(owner)
                .zone(zone)
                .map((c) => c.objectId),
            ).toEqual(cards.filter((id) => id !== selected));
            expect(
              current
                .player(owner)
                .zone(otherZone)
                .map((c) => c.objectId),
            ).toEqual(untouched);
            if (selected) expect(current.state.objects[selected]?.zone).toBe("graveyard");
            expect(current.state.objects[source]?.zone).toBe("graveyard");
            expect(publicZoneIds(current, owner === "p1" ? "p2" : "p1", owner, zone)).toEqual([]);
          }
          expect(copy.state).toEqual(game.state);
        });
  it.each(["hand", "memory"] as const)(
    "reveals the current %s after the opponent spends a card in response",
    (zone) => {
      const { game, champion } = fixture(4),
        p = game.player("p1"),
        q = game.player("p2");
      activate(game, zone, "p2");
      p.pass();
      const copies = q.cards(fireball, { zone: "hand" }),
        spell = copies[0]!,
        payment = copies.slice(1, 3);
      q.activate(spell, {
        reservePayment: payment.map((c) => ({ kind: "card", cardId: c.objectId })),
        targets: { "target-1": [p.card(champion).objectId] },
      });
      resolveEntryTop(game);
      const available = q.zone(zone).map((c) => c.objectId),
        selected = available.at(-1)!;
      passEffectsStack(game);
      const copy = restoreImbuedEntry(game);
      for (const current of [game, copy]) {
        if (current.state.decision?.kind === "resolve-effect-choice") {
          expect(
            current.state.eventHistory
              .filter((event) => event.type === "card-revealed" && event.from === zone)
              .map((event) => (event.type === "card-revealed" ? event.objectId : "")),
          ).toEqual(available);
          answerDecision(current, "resolve-effect-choice", [selected]);
          passEffectsStack(current);
        }
        expect(
          current
            .player("p2")
            .zone(zone)
            .map((c) => c.objectId),
        ).toEqual(available.filter((id) => id !== selected));
        expect(current.state.objects[selected]?.zone).toBe("graveyard");
        expect(current.state.objects[spell.objectId]?.zone).toBe("graveyard");
        expect(current.markedDamage(p.card(champion).objectId)).toBe(1);
      }
      expect(copy.state).toEqual(game.state);
    },
  );
  it("rejects invalid mode, target, and payment declarations atomically", () => {
    const { game, champion } = fixture(),
      p = game.player("p1"),
      q = game.player("p2"),
      before = structuredClone(game.state),
      reservePayment = p
        .cards(woodlandSquirrels, { zone: "hand" })
        .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
    for (const modeIds of [[], ["unknown"], ["hand", "memory"], ["hand", "hand"]]) {
      expect(() =>
        p.activate(extricatingTouch, {
          modeIds,
          targets: { "target-player": [q.id] },
          reservePayment,
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
    for (const targetIds of [[], [p.id, q.id], [q.id, q.id], [q.card(champion).objectId]]) {
      expect(() =>
        p.activate(extricatingTouch, {
          modeIds: ["hand"],
          targets: { "target-player": targetIds },
          reservePayment,
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
    expect(() =>
      p.activate(extricatingTouch, {
        modeIds: ["hand"],
        targets: { "target-player": [q.id] },
        reservePayment: reservePayment.slice(0, 1),
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
  });
});
