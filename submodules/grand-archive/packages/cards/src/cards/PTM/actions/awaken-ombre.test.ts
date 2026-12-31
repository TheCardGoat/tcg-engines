import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { createLineageTestChampion } from "../../../testing/champion-lineage.ts";
import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { omenScenario } from "../../../testing/omen-scenario.ts";
import { sparkAlight } from "../../DOA/actions/spark-alight.ts";
import { blazingDirewolf } from "../../DOA/allies/blazing-direwolf.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { vampiricSlime } from "../../MRC/allies/vampiric-slime.ts";
import { nippingKicker } from "../../RDO/actions/nipping-kicker.ts";
import { awakenOmbre } from "./awaken-ombre.ts";

/** @covers OVoHxVwodU-a1 */
/** @covers OVoHxVwodU-a2 */
for (const x of [0, 1, 2, 3])
  for (const full of [true, false]) {
    if (!x && !full) continue;
    it(`pays twice X in addition to the base cost, brings back up to X rested allies and wakes matching non-Norm allies, X=${x}, full=${full}`, () => {
      const { game, p, q, object, omens, activateFor, pay } = omenScenario(
        awakenOmbre,
        [vampiricSlime, giantTortoise, woodlandSquirrels, sparkAlight],
        { reserve: 9, zones: { hand: [awakenOmbre] }, opponent: { banishment: [giantTortoise] } },
      );
      const chosen = omens.slice(0, full ? x : x - 1),
        cost = 2 + 2 * x;
      const options = (targets: typeof chosen) => ({
        variables: { X: x },
        targets: { "target-omens": targets.map((c) => c.objectId) },
      });
      const before = game.state;
      const illegal = [
        [omens[3]!],
        [q.card(giantTortoise)],
        ...(x < 3 ? [omens.slice(0, x + 1)] : []),
      ];
      for (const invalid of illegal)
        expect(() =>
          p.activate(awakenOmbre, { ...options(invalid), reservePayment: pay(cost) }),
        ).toThrow();
      expect(game.state).toEqual(before);
      activateFor(awakenOmbre, cost, options(chosen));
      passEffectsStack(game);
      for (const omen of omens) {
        const returned = chosen.includes(omen);
        expect(object(omen).zone).toBe(returned ? "field" : "banishment");
        if (returned) {
          expect(object(omen).counters.omen ?? 0).toBe(0);
          expect(object(omen).states.has("rested")).toBe(omen !== omens[0]);
          expect(game.state.eventHistory).toContainEqual(
            expect.objectContaining({
              type: "object-moved",
              objectId: omen.objectId,
              to: "field",
              entryStates: expect.arrayContaining(["rested"]),
            }),
          );
        }
      }
    });
  }

const markOmens = entryConditionResponse("awaken-omens", {
  kind: "add-counter",
  counter: "omen",
  amount: 1,
  subject: {
    kind: "each",
    collection: {
      zones: ["banishment"],
      player: "each-player",
      filter: { kind: "element", oneOf: ["NORM", "WATER"] },
    },
  },
});

for (const lineage of ["Ciel", "Other"])
  for (const element of [giantTortoise, woodlandSquirrels])
    for (const [x, count] of [
      [0, 0],
      [1, 1],
      [2, 2],
      [3, 1],
    ] as const) {
      it(`${lineage} with ${element.slug}: pays two plus twice X=${x} for up to ${count} chosen omens`, () => {
        const champion = enableAllTestElements(createLineageTestChampion(element, lineage));
        let game = GrandArchiveTestEngine.startFixture({
          playerOne: {
            champion,
            zones: {
              hand: [markOmens, awakenOmbre, ...Array.from({ length: 9 }, () => woodlandSquirrels)],
              banishment: [giantTortoise, woodlandSquirrels, nippingKicker, blazingDirewolf],
            },
          },
          playerTwo: { champion, zones: { banishment: [giantTortoise] } },
        });
        let p = game.player("player-one");
        p.activate(markOmens);
        passEffectsStack(game);
        const omens = [p.card(giantTortoise), p.card(woodlandSquirrels, { zone: "banishment" })];
        const foreign = game.player("player-two").card(giantTortoise);
        const unmarked = p.card(blazingDirewolf);
        for (const c of [...omens, foreign, p.card(nippingKicker)])
          expect(game.state.objects[c.objectId]!.counters.omen).toBe(1);
        expect(game.state.objects[unmarked.objectId]!.counters.omen).toBeUndefined();
        const source = p.card(awakenOmbre);
        const pay = p.cards(woodlandSquirrels, { zone: "hand" });
        const cost = 2 + 2 * x;
        const targets = lineage === "Ciel" ? omens.slice(0, count) : [];
        const activate = (fee: number, selected: typeof targets) =>
          p.activate(source, {
            variables: { X: x },
            reservePayment: pay.slice(0, fee).map((c) => ({ kind: "card", cardId: c.objectId })),
            ...(selected.length
              ? { targets: { "target-omens": selected.map((c) => c.objectId) } }
              : {}),
          });
        const before = game.state;
        expect(() => activate(cost - 1, targets)).toThrow();
        expect(() => activate(cost + 1, targets)).toThrow();
        for (const illegal of [
          [foreign],
          [unmarked],
          [p.card(nippingKicker)],
          [omens[0]!, omens[0]!],
        ])
          expect(() => activate(cost, illegal)).toThrow();
        if (lineage !== "Ciel" || x < 2) expect(() => activate(cost, omens)).toThrow();
        expect(game.state).toEqual(before);
        activate(cost, targets);
        expect(p.zone("memory")).toEqual(pay.slice(0, cost));
        expect(p.zone("banishment")).toHaveLength(4);
        game = restoreImbuedEntry(game);
        p = game.player("player-one");
        passEffectsStack(game);
        expect(game.state.decision).toBeNull();
        expect(p.zone("graveyard")).toEqual([p.card(markOmens), source]);
        for (const omen of omens) {
          const o = game.state.objects[omen.objectId]!;
          if (targets.includes(omen)) {
            expect(o.zone).toBe("field");
            expect(o.counters.omen ?? 0).toBe(0);
            expect(o.states.has("rested")).toBe(!(element === giantTortoise && omen === omens[0]));
          } else {
            expect(o.zone).toBe("banishment");
            expect(o.counters.omen).toBe(1);
          }
        }
        expect(game.state.objects[foreign.objectId]!.zone).toBe("banishment");
      });
    }

it("a reserve waiver leaves the printed additional X + X cost payable", () => {
  const free = entryConditionResponse("waive-ombre", {
    kind: "choose",
    selection: {
      kind: "choice",
      id: "waived",
      declared: "resolution",
      chooser: "controller",
      count: { kind: "exactly", amount: 1 },
      candidates: {
        kind: "card",
        zones: ["banishment"],
        player: "controller",
        relationship: "zone-of",
      },
    },
    effect: {
      kind: "activate-card",
      subject: { kind: "bound", binding: "waived" },
      waiveReserveCost: true,
    },
  });
  const champion = enableAllTestElements(createLineageTestChampion(giantTortoise, "Ciel"));
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      champion,
      zones: {
        hand: [free, woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
        banishment: [awakenOmbre],
      },
    },
    playerTwo: { champion },
  });
  const p = game.player("player-one"),
    source = p.card(awakenOmbre);
  p.activate(free);
  passEffectsStack(game);
  answerDecision(game, "resolve-effect-choice", [source.objectId]);
  const cards = p.zone("hand");
  const pay = (n: number) =>
    answerDecision(game, "announce-effect-activation", {
      variables: { X: 1 },
      reservePayment: cards.slice(0, n).map((c) => ({ kind: "card", cardId: c.objectId })),
    });
  const before = game.state;
  for (const n of [0, 1, 3]) {
    expect(() => pay(n)).toThrow();
    expect(game.state).toEqual(before);
  }
  pay(2);
  expect(p.zone("memory")).toEqual(cards.slice(0, 2));
  passEffectsStack(game);
  expect(p.zone("graveyard")).toContainEqual(source);
});
