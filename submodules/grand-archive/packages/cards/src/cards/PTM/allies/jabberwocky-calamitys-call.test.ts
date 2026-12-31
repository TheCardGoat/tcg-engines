import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { deriveGrandArchiveNumericProperty } from "@tcg/grand-archive-engine/runtime";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { sparkAlight } from "../../DOA/actions/spark-alight.ts";
import { crossroadsSpecter } from "../../DTR/allies/crossroads-specter.ts";
import { spectralDiffusion } from "../../DTR/actions/spectral-diffusion.ts";
import { vorpalSword } from "../weapons/vorpal-sword.ts";
import { jabberwockyCalamitysCall } from "./jabberwocky-calamitys-call.ts";

/** @covers yicNKtzC3H-a1 */
for (const actor of ["p1", "p2"])
  it(`${actor}: banishes Specter allies to recover and gain temporary power`, () => {
    const champion = enableAllTestElements(
      createClassBonusTestChampion(jabberwockyCalamitysCall, false, "activation-discount"),
    );
    const deck = Array.from({ length: 8 }, () => woodlandSquirrels);
    const owner = {
      champion,
      zones: {
        field: [jabberwockyCalamitysCall],
        graveyard: [crossroadsSpecter, crossroadsSpecter, spectralDiffusion, woodlandSquirrels],
        hand: [
          sparkAlight,
          crossroadsSpecter,
          ...Array.from({ length: 6 }, () => woodlandSquirrels),
        ],
        "main-deck": deck,
      },
    };
    const foe = { champion, zones: { graveyard: [crossroadsSpecter], "main-deck": deck } };
    let game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    let p = game.player(actor),
      q = game.player(actor === "p1" ? "p2" : "p1"),
      source = p.card(jabberwockyCalamitysCall),
      hero = p.card(champion);
    const pay = (n: number) =>
      game
        .player(actor)
        .cards(woodlandSquirrels, { zone: "hand" })
        .slice(0, n)
        .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
    const power = () =>
      deriveGrandArchiveNumericProperty(game.state.objects[source.objectId]!, "power", {
        program: game.program,
        state: game.state,
        controllerId: game.player(actor).id,
        bindings: {},
      });
    p.activate(sparkAlight, { reservePayment: pay(2), targets: { "target-1": [hero.objectId] } });
    passEffectsStack(game);
    expect(game.markedDamage(hero.objectId)).toBe(2);
    const grave = p.cards(crossroadsSpecter, { zone: "graveyard" }),
      before = structuredClone(game.state);
    for (const ids of [
      [],
      [p.card(spectralDiffusion, { zone: "graveyard" }).objectId],
      [p.card(woodlandSquirrels, { zone: "graveyard" }).objectId],
      [p.card(crossroadsSpecter, { zone: "hand" }).objectId],
      [q.card(crossroadsSpecter, { zone: "graveyard" }).objectId],
    ]) {
      expect(() =>
        p.activateAbility(source, "yicNKtzC3H-a1", {
          reservePayment: pay(2),
          costSelections: [ids],
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
    expect(() =>
      p.activateAbility(source, "yicNKtzC3H-a1", {
        reservePayment: pay(1),
        costSelections: [[grave[0]!.objectId]],
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
    for (let n = 1; n <= 2; n++) {
      p.activateAbility(source, "yicNKtzC3H-a1", {
        reservePayment: pay(2),
        costSelections: [[grave[n - 1]!.objectId]],
      });
      expect(game.state.objects[grave[n - 1]!.objectId]!.zone).toBe("banishment");
      expect(power()).toBe(4 + 2 * (n - 1));
      game = restoreImbuedEntry(game);
      p = game.player(actor);
      q = game.player(q.id);
      passEffectsStack(game);
      expect(game.markedDamage(hero.objectId)).toBe(0);
      expect(power()).toBe(4 + 2 * n);
    }
    advanceToMain(game, actor, game.state.turn.number);
    expect(power()).toBe(4);
  });

/** @covers yicNKtzC3H-a2 */
for (const actor of ["p1", "p2"])
  for (const ownSword of [false, true])
    for (const opposingSword of [false, true])
      it(`${actor}: prevention with own sword=${ownSword}, opposing sword=${opposingSword}`, () => {
        const champion = enableAllTestElements(
          createClassBonusTestChampion(jabberwockyCalamitysCall, false, "activation-discount"),
        );
        const hit = (name: string, preventable: boolean) =>
          entryConditionResponse(name, {
            kind: "deal-damage",
            source: { kind: "source" },
            recipient: {
              kind: "each",
              collection: {
                zones: ["field"],
                filter: { kind: "name", value: "Jabberwocky, Calamity's Call" },
              },
            },
            amount: 1,
            ...(preventable ? {} : { preventable: false as const }),
          });
        const ordinary = hit("jabber-ordinary", true),
          unpreventable = hit("jabber-unpreventable", false);
        const owner = {
          champion,
          zones: {
            field: [jabberwockyCalamitysCall, ...(ownSword ? [vorpalSword] : [])],
            hand: [ordinary, unpreventable],
          },
        };
        const foe = { champion, zones: { field: opposingSword ? [vorpalSword] : [] } };
        const game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        const p = game.player(actor),
          source = p.card(jabberwockyCalamitysCall);
        p.activate(ordinary);
        passEffectsStack(game);
        expect(game.markedDamage(source.objectId)).toBe(ownSword && opposingSword ? 1 : 0);
        p.activate(unpreventable);
        passEffectsStack(game);
        expect(game.markedDamage(source.objectId)).toBe(ownSword && opposingSword ? 2 : 1);
      });
