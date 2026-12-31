import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { voltaicSphere } from "./voltaic-sphere.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { spellshieldArcane } from "../../DOA/actions/spellshield-arcane.ts";
import { aeneanWard } from "../../PRD/actions/aenean-ward.ts";
import { powerOverwhelming } from "../../DOA/actions/power-overwhelming.ts";

/** @covers 0op3nq0ymv-a2 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const expired of [false, true])
      it(`${actor}: graveyard discount class=${bonus}, expired=${expired}`, () => {
        const champion = enableAllTestElements(
          createClassBonusTestChampion(voltaicSphere, bonus, "activation-discount"),
        );
        const owner = {
          champion,
          zones: {
            graveyard: [voltaicSphere],
            hand: [
              voltaicSphere,
              voltaicSphere,
              aeneanWard,
              ...Array.from({ length: 10 }, () => woodlandSquirrels),
            ],
            "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
          },
        };
        const foe = {
          champion,
          zones: {
            hand: [spellshieldArcane, woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
            "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
          },
        };
        let game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        const p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1");
        const source = p.card(voltaicSphere, { zone: "graveyard" });
        const pay = (id: string, n: number) =>
          game
            .player(id)
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, n)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
        const before = structuredClone(game.state);
        expect(() =>
          p.activateAbility(p.cards(voltaicSphere, { zone: "hand" })[0]!, "0op3nq0ymv-a2"),
        ).toThrow();
        expect(game.state).toEqual(before);
        if (!bonus) {
          expect(() => p.activateAbility(source, "0op3nq0ymv-a2")).toThrow();
          expect(game.state).toEqual(before);
          return;
        }
        p.activateAbility(source, "0op3nq0ymv-a2");
        expect(game.state.objects[source.objectId]?.zone).toBe("banishment");
        game = restoreImbuedEntry(game);
        passEffectsStack(game);
        game.player(actor).pass();
        const opposing = structuredClone(game.state);
        expect(() =>
          game.player(q.id).activate(spellshieldArcane, { reservePayment: pay(q.id, 1) }),
        ).toThrow();
        expect(game.state).toEqual(opposing);
        game.player(q.id).activate(spellshieldArcane, { reservePayment: pay(q.id, 2) });
        passEffectsStack(game);
        const ownHero = p.card(champion).objectId;
        const nonArcane = structuredClone(game.state);
        expect(() =>
          game
            .player(actor)
            .activate(aeneanWard, { reservePayment: [], targets: { "target-1": [ownHero] } }),
        ).toThrow();
        expect(game.state).toEqual(nonArcane);
        game.player(actor).activate(aeneanWard, {
          reservePayment: pay(actor, 1),
          targets: { "target-1": [ownHero] },
        });
        passEffectsStack(game);
        if (expired) advanceToMain(game, p.id, game.state.turn.number);
        game = restoreImbuedEntry(game);
        for (const index of [0, 1]) {
          const card = game.player(actor).cards(voltaicSphere, { zone: "hand" })[0]!;
          const amount = index === 0 && !expired ? 1 : 2;
          const beforePayment = structuredClone(game.state);
          expect(() =>
            game.player(actor).activate(card, {
              reservePayment: pay(actor, amount - 1),
              targets: { "target-1": [ownHero] },
            }),
          ).toThrow();
          expect(game.state).toEqual(beforePayment);
          const memory = game.state.zones[p.id].memory.length;
          game.player(actor).activate(card, {
            reservePayment: pay(actor, amount),
            targets: { "target-1": [ownHero] },
          });
          expect(game.state.zones[p.id].memory).toHaveLength(memory + amount);
          passEffectsStack(game);
          game = restoreImbuedEntry(game);
        }
        expect(game.state.objects[source.objectId]?.zone).toBe("banishment");
        expect(game.state.stack).toHaveLength(0);
        expect(game.state.decision).toBeNull();
      });

/** @covers 0op3nq0ymv-a1 */
for (const actor of ["p1", "p2"])
  for (const own of [false, true])
    for (const ally of [false, true])
      it(`${actor}: deals ${ally ? 5 : 3} damage to ${own ? "own" : "opposing"} unit`, () => {
        const champion = enableAllTestElements(
          createClassBonusTestChampion(voltaicSphere, false, "activation-discount"),
        );
        const owner = {
          champion,
          zones: {
            field: [giantTortoise],
            hand: [voltaicSphere, woodlandSquirrels, woodlandSquirrels],
          },
        };
        const foe = { champion, zones: { field: [giantTortoise] } };
        let game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        const p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1");
        const target = (own ? p : q).card(ally ? giantTortoise : champion).objectId;
        p.activate(voltaicSphere, {
          reservePayment: p
            .cards(woodlandSquirrels)
            .map((c) => ({ kind: "card", cardId: c.objectId })),
          targets: { "target-1": [target] },
        });
        expect(game.markedDamage(target)).toBe(0);
        game = restoreImbuedEntry(game);
        passEffectsStack(game);
        expect(game.markedDamage(target)).toBe(ally ? 5 : 3);
        for (const player of [p, q])
          for (const card of [champion, giantTortoise]) {
            const id = player.card(card).objectId;
            if (id !== target) expect(game.markedDamage(id)).toBe(0);
          }
        expect(game.state.stack).toHaveLength(0);
      });

for (const actor of ["p1", "p2"])
  it(`${actor}: a zero-cost arcane Spell consumes the next-card discount`, () => {
    const champion = enableAllTestElements(
      createClassBonusTestChampion(voltaicSphere, true, "activation-discount"),
    );
    const owner = {
      champion,
      zones: {
        graveyard: [voltaicSphere],
        hand: [powerOverwhelming, voltaicSphere, woodlandSquirrels, woodlandSquirrels],
      },
    };
    const foe = { champion };
    let game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    const p = game.player(actor);
    p.activateAbility(p.card(voltaicSphere, { zone: "graveyard" }), "0op3nq0ymv-a2");
    passEffectsStack(game);
    p.activate(powerOverwhelming, { reservePayment: [] });
    passEffectsStack(game);
    expect(game.state.decision).toBeNull();
    expect(game.state.zones[p.id].memory).toHaveLength(0);
    game = restoreImbuedEntry(game);
    const card = game.player(actor).card(voltaicSphere, { zone: "hand" });
    const payment = game
      .player(actor)
      .cards(woodlandSquirrels)
      .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
    const before = structuredClone(game.state);
    expect(() =>
      game.player(actor).activate(card, {
        reservePayment: payment.slice(0, 1),
        targets: { "target-1": [p.card(champion).objectId] },
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
    game.player(actor).activate(card, {
      reservePayment: payment,
      targets: { "target-1": [p.card(champion).objectId] },
    });
    passEffectsStack(game);
    expect(game.markedDamage(p.card(champion).objectId)).toBe(3);
    expect(game.state.stack).toHaveLength(0);
  });
