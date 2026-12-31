import { cardScenario } from "../../../testing/card-scenario.ts";
import { augustineVotaryOfYore } from "../../PRD/allies/augustine-votary-of-yore.ts";
import { expect, it } from "vitest";
import {
  GrandArchiveTestEngine,
  grandArchiveObjectActiveKeywords,
} from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  grantTestChampionLevel,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { overlordMkIii } from "../../EVP/allies/overlord-mk-iii.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { luBuIndomitableTitan } from "./lu-bu-indomitable-titan.ts";
import { sunJianWolvesbane } from "./sun-jian-wolvesbane.ts";
import { sunCeWeaponsmaster } from "./sun-ce-weaponsmaster.ts";
import { dianWeiValorantFury } from "./dian-wei-valorant-fury.ts";
import { yuanShaoCrownGeneral } from "./yuan-shao-crown-general.ts";

/** @covers x8o84m37ti-a2 */
for (const actor of ["p1", "p2"])
  for (const level of [1, 2, 3])
    for (const n of [2, 3, 4])
      it(`${actor}, level ${level}, ${n} opposing unique allies`, () => {
        const champion = grantTestChampionLevel(
          createClassBonusTestChampion(yuanShaoCrownGeneral, false, "activation-discount"),
          level,
        );
        const allies = [
          luBuIndomitableTitan,
          sunJianWolvesbane,
          sunCeWeaponsmaster,
          dianWeiValorantFury,
        ].slice(0, n);
        const owner = {
          champion,
          zones: {
            field: [yuanShaoCrownGeneral],
            hand: Array.from({ length: 5 }, () => woodlandSquirrels),
          },
        };
        const foe = { champion, zones: { field: [...allies, woodlandSquirrels] } };
        const game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        const p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1");
        const source = p.card(yuanShaoCrownGeneral),
          target = q.card(luBuIndomitableTitan);
        const pay = (count: number) =>
          p
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, count)
            .map((card) => ({ kind: "card" as const, cardId: card.objectId }));
        const opts = {
          reservePayment: pay(3),
          targets: { "target-unique-ally": [target.objectId] },
        };
        const before = structuredClone(game.state);
        expect(() =>
          p.activateAbility(source, "x8o84m37ti-a2", {
            ...opts,
            targets: { "target-unique-ally": [q.card(woodlandSquirrels).objectId] },
          }),
        ).toThrow();
        if (level < 2 || n < 3) {
          expect(() => p.activateAbility(source, "x8o84m37ti-a2", opts)).toThrow();
          expect(game.state).toEqual(before);
          return;
        }
        for (const cost of [2, 4])
          expect(() =>
            p.activateAbility(source, "x8o84m37ti-a2", { ...opts, reservePayment: pay(cost) }),
          ).toThrow();
        expect(game.state).toEqual(before);
        p.activateAbility(source, "x8o84m37ti-a2", opts);
        expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
        expect(game.state.objects[target.objectId]!.controllerId).toBe(q.id);
        passEffectsStack(game);
        expect(game.state.objects[target.objectId]!.controllerId).toBe(p.id);
      });

for (const actor of ["p1", "p2"])
  it(`${actor}: Spellshroud protects a unique ally from the Spell`, () => {
    const champion = grantTestChampionLevel(
      createClassBonusTestChampion(yuanShaoCrownGeneral, false, "activation-discount"),
      2,
    );
    const owner = {
      champion,
      zones: {
        field: [yuanShaoCrownGeneral],
        hand: Array.from({ length: 3 }, () => woodlandSquirrels),
      },
    };
    const foe = {
      champion,
      zones: { field: [overlordMkIii, luBuIndomitableTitan, sunJianWolvesbane] },
    };
    const game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    const p = game.player(actor),
      q = game.player(actor === "p1" ? "p2" : "p1");
    const pay = p
      .cards(woodlandSquirrels, { zone: "hand" })
      .map((card) => ({ kind: "card" as const, cardId: card.objectId }));
    const before = structuredClone(game.state);
    expect(() =>
      p.activateAbility(p.card(yuanShaoCrownGeneral), "x8o84m37ti-a2", {
        reservePayment: pay,
        targets: { "target-unique-ally": [q.card(overlordMkIii).objectId] },
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
  });

/** @covers x8o84m37ti-a1 */
for (const level of [1, 2, 3])
  it(`grants Pride 2 only to opposing Unique allies, level=${level}`, () => {
    const { p, q, game, object } = cardScenario(yuanShaoCrownGeneral, {
      firstPlayer: "playerTwo",
      level,
      zones: { field: [yuanShaoCrownGeneral, augustineVotaryOfYore] },
      opponent: { field: [augustineVotaryOfYore, woodlandSquirrels] },
    });
    const hero = p.zone("field")[0]!,
      unique = q.card(augustineVotaryOfYore);
    const pride = (ref: typeof hero) =>
      grandArchiveObjectActiveKeywords(game.program, game.state, object(ref)).filter(
        (k) => k.name === "pride",
      );
    expect(pride(p.card(augustineVotaryOfYore))).toEqual([]);
    expect(pride(q.card(woodlandSquirrels))).toEqual([]);
    expect(pride(unique)).toMatchObject([{ value: 2 }]);
    const attack = () => q.declareAttack(unique, hero);
    if (level < 2) {
      expect(attack).toThrow();
      q.declareAttack(q.card(woodlandSquirrels), hero);
    } else attack();
    game.resolveCombatWithoutRetaliation();
    expect(object(hero).damage).toBe(1);
  });
