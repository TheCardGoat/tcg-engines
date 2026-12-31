import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { emeraldPistol } from "../../MRC/weapons/emerald-pistol.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { loadedThoughts } from "../../MRC/weapons/loaded-thoughts.ts";
import { seekersRifle } from "../../ALC/weapons/seekers-rifle.ts";
import { incendiaryShot } from "../../P24/items/incendiary-shot.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { noxFinalRelease } from "./nox-final-release.ts";
import { maledictumVitae } from "../../SP4/actions/maledictum-vitae.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import {
  passEffectsStack,
  answerDecision,
  currentDecision,
  advanceCombatToTrigger,
} from "../../../testing/decisions.ts";

/** @covers Gf33wXPzcg-a1 */
describe("Nox, Final Release — Curse lineage discount", () => {
  for (const count of [0, 1, 2, 3, 4, 5, 6])
    for (const curseOwner of ["self", "opponent"] as const)
      it(`counts ${count} Curses in its champion's lineage, owned by ${curseOwner}`, () => {
        const champion = enableAllTestElements(lineageTestChampion("Other", 0));
        const game = GrandArchiveTestEngine.startFixture({
          playerOne: {
            champion,
            zones: {
              hand: [
                noxFinalRelease,
                ...Array.from({ length: count + 1 }, () => maledictumVitae),
                ...Array.from({ length: 2 * (count + 1) + 11 }, () => woodlandSquirrels),
              ],
              graveyard: [maledictumVitae],
              banishment: [maledictumVitae],
            },
          },
          playerTwo: {
            champion,
            zones: {
              hand: [
                ...Array.from({ length: count + 1 }, () => maledictumVitae),
                ...Array.from({ length: 2 * (count + 1) }, () => woodlandSquirrels),
              ],
            },
          },
        });
        const p = game.player("player-one"),
          q = game.player("player-two");
        const cast = (caster: typeof p, target: typeof p) => {
          if (caster === q) p.pass();
          caster.activate(caster.cards(maledictumVitae, { zone: "hand" })[0]!, {
            targets: { "target-champion": [target.card(champion).objectId] },
            reservePayment: caster
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, 2)
              .map((c) => ({ kind: "card", cardId: c.objectId })),
          });
          passEffectsStack(game);
        };
        // An owned Curse in the other lineage must not reduce Nox's cost.
        cast(p, q);
        const caster = curseOwner === "self" ? p : q;
        for (let i = 0; i < count; i++) cast(caster, p);
        const source = p.card(noxFinalRelease),
          cost = Math.max(0, 10 - 2 * count),
          initialMemory = p.zone("memory").length;
        const payment = (n: number) =>
          p
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, n)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
        const before = game.state;
        for (const n of [...(cost > 0 ? [cost - 1] : []), cost + 1]) {
          expect(() => p.activate(source, { reservePayment: payment(n) })).toThrow();
          expect(game.state).toEqual(before);
        }
        p.activate(source, { reservePayment: payment(cost) });
        expect(p.zone("memory")).toHaveLength(initialMemory + cost);
        passEffectsStack(game);
        expect(game.state.decision).toBeNull();
        expect(game.state.objects[source.objectId]!.zone).toBe("field");
      });
});

/** @covers Gf33wXPzcg-a2 */
for (const available of [true, false])
  it(`loads only into a controlled unloaded Gun, available=${available}`, () => {
    const { p, q, game, object, activateFor } = cardScenario(noxFinalRelease, {
      reserve: 11,
      zones: {
        field: [
          trainingSword,
          incendiaryShot,
          seekersRifle,
          ...(available ? [loadedThoughts] : []),
        ],
        hand: [noxFinalRelease],
      },
      opponent: { field: [loadedThoughts] },
    });
    const bullet = p.card(noxFinalRelease),
      used = p.card(seekersRifle);
    p.activateAbility(incendiaryShot, "3qu7d6sopo-a1", {
      targets: { "target-weapon": [used.objectId] },
    });
    passEffectsStack(game);
    activateFor(noxFinalRelease, 10);
    passEffectsStack(game);
    if (available) {
      const before = game.state;
      for (const invalid of [used, p.card(trainingSword), q.card(loadedThoughts)])
        expect(() => answerDecision(game, "resolve-effect-choice", [invalid.objectId])).toThrow();
      expect(game.state).toEqual(before);
      answerDecision(game, "resolve-effect-choice", [p.card(loadedThoughts).objectId]);
      passEffectsStack(game);
      expect(object(bullet).hostId).toBe(p.card(loadedThoughts).objectId);
      if (currentDecision(game)?.kind === "resolve-optional-effect") {
        answerDecision(game, "resolve-optional-effect", false);
        passEffectsStack(game);
      }
    }
    expect(game.state.decision).toBeNull();
    expect(object(bullet).zone).toBe(available ? "loaded" : "field");
    expect(object(p.card(incendiaryShot)).hostId).toBe(used.objectId);
  });

/** @covers Gf33wXPzcg-a3 */
for (const [hand, memory, bonus] of [
  [2, 2, true],
  [4, 4, true],
  [5, 4, true],
  [7, 1, true],
  [9, 0, true],
  [6, 1, false],
] as const)
  it(`the hit opponent discards four, then checks remaining influence, hand=${hand}, memory=${memory}, Diana=${bonus}`, () => {
    const { game, p, q, object, pay } = cardScenario(noxFinalRelease, {
      name: bonus ? "Diana" : "Other",
      reserve: 10,
      zones: { field: [emeraldPistol], hand: [noxFinalRelease] },
      opponent: { hand: copies(hand), memory: copies(memory, blitzMage) },
    });
    const weapon = p.card(emeraldPistol),
      foe = q.zone("field")[0]!,
      before = q.zone("hand");
    p.activate(noxFinalRelease, { reservePayment: pay(10) });
    passEffectsStack(game);
    answerDecision(game, "resolve-effect-choice", [weapon.objectId]);
    passEffectsStack(game);
    expect(object(p.card(noxFinalRelease)).zone).toBe("loaded");
    p.declareAttack(p.zone("field")[0]!, foe, { weaponIds: [weapon.objectId] });
    if (bonus) {
      advanceCombatToTrigger(game, "Gf33wXPzcg-a3");
      passEffectsStack(game);
      if (hand > 4) {
        expect(game.state.decision).toMatchObject({
          kind: "resolve-effect-choice",
          playerId: q.id,
        });
        for (const wrong of [
          before.slice(0, 3),
          before.slice(0, 5),
          [...before.slice(0, 3), p.zone("memory")[0]!],
        ])
          expect(() =>
            answerDecision(
              game,
              "resolve-effect-choice",
              wrong.map((c) => c.objectId),
            ),
          ).toThrow();
        answerDecision(
          game,
          "resolve-effect-choice",
          before.slice(0, 4).map((c) => c.objectId),
        );
        passEffectsStack(game);
      }
    }
    const remaining = bonus ? Math.max(0, hand - 4) : hand,
      lethal = bonus && remaining + memory <= 4;
    expect(q.zone("hand")).toHaveLength(remaining);
    expect(q.zone("graveyard")).toHaveLength(hand - remaining);
    if (!lethal) game.resolveCombatWithoutRetaliation();
    expect(game.state.winnerIds).toEqual(lethal ? [p.id] : []);
  });
