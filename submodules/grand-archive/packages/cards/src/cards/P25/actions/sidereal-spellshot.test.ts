import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { proveElementAethercalling } from "../../../testing/element-aethercalling.ts";
import { reorderGlimpse } from "../../../testing/glimpse-play.ts";
import { arrangeGlimpse, glimpseDeck } from "../../../testing/glimpse-resolution.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { finishOptionalAetherwingLoad } from "../../../testing/optional-aetherwing-load.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { trivariateDream } from "../../DTR/weapons/trivariate-dream.ts";
import { siderealSpellshot } from "./sidereal-spellshot.ts";

/** @covers xwwkxq0vp3-a1 */
describe("sidereal-spellshot — Element Bonus Aethercalling", () =>
  proveElementAethercalling(siderealSpellshot));

/** @covers xwwkxq0vp3-a2 */
for (const matching of [true, false])
  for (const x of [0, 1, 3])
    for (const load of [true, false])
      it(`glimpses the declared X and may load on a friendly Aetherwing, class=${matching}, X=${x}, load=${load}`, () => {
        const { game, p, q, object, activateFor } = cardScenario(siderealSpellshot, {
          matching,
          reserve: x + 1,
          zones: {
            field: [trivariateDream, trainingSword],
            hand: [siderealSpellshot],
            "main-deck": copies(6),
          },
          opponent: { field: [trivariateDream] },
        });
        const source = p.card(siderealSpellshot),
          weapon = p.card(trivariateDream),
          original = p.zone("main-deck");
        activateFor(siderealSpellshot, x, { variables: { X: x } });
        passEffectsStack(game);
        const deck = matching && x ? reorderGlimpse(game, p.id, x) : original;
        if (matching) {
          answerDecision(game, "resolve-optional-effect", load);
          if (load) {
            for (const invalid of [p.card(trainingSword), q.card(trivariateDream)]) {
              expect(() =>
                answerDecision(game, "resolve-effect-choice", [invalid.objectId]),
              ).toThrow();
            }
            answerDecision(game, "resolve-effect-choice", [weapon.objectId]);
          }
          passEffectsStack(game);
        }
        expect(game.state.decision).toBeNull();
        expect(p.zone("main-deck")).toEqual(deck);
        expect(object(source).zone).toBe(matching && load ? "loaded" : "graveyard");
        if (matching && load) expect(object(source).hostId).toBe(weapon.objectId);
      });

for (const bonus of [true, false])
  for (const x of [0, 1, 3, 5])
    for (const load of bonus ? [false, true] : [false]) {
      it(`X=${x} glimpses before loading (Ranger=${bonus}, load=${load})`, () => {
        const champion = createClassBonusTestChampion(
          siderealSpellshot,
          bonus,
          "activation-discount",
        );
        let game = GrandArchiveTestEngine.startFixture({
          playerOne: {
            champion,
            zones: {
              hand: [siderealSpellshot, ...glimpseDeck(6)],
              field: [trivariateDream, trainingSword],
              "main-deck": glimpseDeck(4),
            },
          },
          playerTwo: { champion, zones: { field: [trivariateDream] } },
        });
        let p = game.player("player-one");
        const deck = p.zone("main-deck"),
          source = p.card(siderealSpellshot),
          host = p.card(trivariateDream);
        const pay = p
          .cards(woodlandSquirrels, { zone: "hand" })
          .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
        const before = game.state;
        expect(() =>
          p.activate(source, { variables: { X: x }, reservePayment: pay.slice(0, x + 1) }),
        ).toThrow();
        expect(game.state).toEqual(before);
        p.activate(source, { variables: { X: x }, reservePayment: pay.slice(0, x) });
        expect(p.zone("memory")).toHaveLength(x);
        passEffectsStack(game);
        if (!bonus) {
          expect(game.state.decision).toBeNull();
          expect(p.zone("main-deck")).toEqual(deck);
          expect(p.zone("graveyard")).toEqual([source]);
          return;
        }
        game = restoreImbuedEntry(game);
        p = game.player("player-one");
        const order = x ? arrangeGlimpse(game, p.id, x, 0) : deck;
        passEffectsStack(game);
        expect(p.zone("main-deck")).toEqual(order);
        finishOptionalAetherwingLoad(game, source.objectId, host.objectId, load, [
          game.player("player-two").card(trivariateDream).objectId,
          p.card(trainingSword).objectId,
        ]);
        expect(p.zone("main-deck")).toEqual(order);
        expect(game.state.decision).toBeNull();
      });
    }
