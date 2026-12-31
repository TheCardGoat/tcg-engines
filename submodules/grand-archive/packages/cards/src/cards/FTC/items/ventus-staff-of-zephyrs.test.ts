import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { favorableWinds } from "../../DOA/actions/favorable-winds.ts";
import { calmingBreeze } from "../../SP4/actions/calming-breeze.ts";
import { sparkAlight } from "../../DOA/actions/spark-alight.ts";
import { ventusStaffOfZephyrs } from "./ventus-staff-of-zephyrs.ts";

/** @covers 5av43ehjdu-a1 @covers 5av43ehjdu-a2 @covers 5av43ehjdu-a3 */
for (const actor of ["p1", "p2"])
  for (const mode of ["enlighten", "suppress-own", "suppress-opponent"] as const)
    for (const count of [0, 1, 2, 3])
      it(`${actor}: ${count} Wind Mage Spells, ${mode}`, () => {
        const champion = enableAllTestElements(
          createClassBonusTestChampion(ventusStaffOfZephyrs, false, "activation-discount"),
        );
        const deck = Array.from({ length: 8 }, () => woodlandSquirrels);
        const owner = {
          champion,
          zones: {
            field: [ventusStaffOfZephyrs, giantTortoise],
            hand: [
              sparkAlight,
              calmingBreeze,
              ...Array.from({ length: count }, () => favorableWinds),
              ...Array.from({ length: 8 }, () => woodlandSquirrels),
            ],
            "main-deck": deck,
          },
        };
        const foe = { champion, zones: { field: [giantTortoise], "main-deck": deck } };
        let game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        let p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1"),
          source = p.card(ventusStaffOfZephyrs),
          hero = p.card(champion),
          enemy = q.card(champion),
          target = (mode === "suppress-own" ? p : q).card(giantTortoise);
        const pay = (n: number) =>
          game
            .player(actor)
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, n)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
        const refinement = () =>
          game.state.objects[source.objectId]!.counters["named:refinement"] ?? 0;
        p.activate(sparkAlight, {
          reservePayment: pay(2),
          targets: { "target-1": [enemy.objectId] },
        });
        passEffectsStack(game);
        expect(refinement()).toBe(0);
        p.activate(calmingBreeze, { reservePayment: pay(2) });
        passEffectsStack(game);
        expect(refinement()).toBe(0);
        for (let n = 1; n <= count; n++) {
          p.activate(p.cards(favorableWinds, { zone: "hand" })[0]!, { reservePayment: pay(1) });
          expect(refinement()).toBe(n - 1);
          passEffectsStack(game);
          expect(refinement()).toBe(n);
        }
        const ability = mode === "enlighten" ? "5av43ehjdu-a2" : "5av43ehjdu-a3",
          required = mode === "enlighten" ? 1 : 3;
        const options = mode === "enlighten" ? {} : { targets: { "target-1": [target.objectId] } };
        const before = structuredClone(game.state);
        if (count < required) {
          expect(() => p.activateAbility(source, ability, options)).toThrow();
          expect(game.state).toEqual(before);
          return;
        }
        if (mode !== "enlighten") {
          expect(() =>
            p.activateAbility(source, ability, { targets: { "target-1": [enemy.objectId] } }),
          ).toThrow();
          expect(game.state).toEqual(before);
        }
        p.activateAbility(source, ability, options);
        expect(refinement()).toBe(count - required);
        expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
        expect(game.state.objects[hero.objectId]!.counters.enlighten ?? 0).toBe(0);
        expect(game.state.objects[target.objectId]!.zone).toBe("field");
        game = restoreImbuedEntry(game);
        p = game.player(actor);
        q = game.player(q.id);
        passEffectsStack(game);
        if (mode === "enlighten") {
          expect(game.state.objects[hero.objectId]!.counters.enlighten).toBe(1);
          expect(game.state.objects[enemy.objectId]!.counters.enlighten ?? 0).toBe(0);
        } else {
          expect(game.state.objects[target.objectId]!.zone).toBe("banishment");
          advanceToMain(game, actor, game.state.turn.number);
          expect(game.state.objects[target.objectId]!.zone).toBe("field");
        }
      });

for (const actor of ["p1", "p2"])
  it(`${actor}: an opponent's Wind Mage Spell does not add refinement`, () => {
    const champion = enableAllTestElements(
      createClassBonusTestChampion(ventusStaffOfZephyrs, false, "activation-discount"),
    );
    const owner = {
      champion,
      zones: { field: [ventusStaffOfZephyrs], hand: [favorableWinds, woodlandSquirrels] },
    };
    const foe = { champion, zones: { hand: [favorableWinds, woodlandSquirrels] } };
    const game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerTwo" : "playerOne",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    const p = game.player(actor),
      q = game.player(actor === "p1" ? "p2" : "p1"),
      source = p.card(ventusStaffOfZephyrs);
    q.activate(favorableWinds, {
      reservePayment: [
        { kind: "card", cardId: q.card(woodlandSquirrels, { zone: "hand" }).objectId },
      ],
    });
    passEffectsStack(game);
    expect(game.state.objects[source.objectId]!.counters["named:refinement"] ?? 0).toBe(0);
    q.pass();
    p.activate(favorableWinds, {
      reservePayment: [
        { kind: "card", cardId: p.card(woodlandSquirrels, { zone: "hand" }).objectId },
      ],
    });
    passEffectsStack(game);
    expect(game.state.objects[source.objectId]!.counters["named:refinement"]).toBe(1);
  });
