import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { cardScenario, resumeScenario } from "../../../testing/card-scenario.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { sparkAlight } from "../../DOA/actions/spark-alight.ts";
import { azureProtectiveTrinket } from "../../FTC/items/azure-protective-trinket.ts";
import { calamityCannon } from "../../MRC/actions/calamity-cannon.ts";
import { disintegrate } from "../../P26/actions/disintegrate.ts";
import { sevenOfHearts } from "../../PTM/allies/seven-of-hearts.ts";
import { eightOfSpades } from "../../RDO/allies/eight-of-spades.ts";
import { goldenCheckmate } from "../../RDO/attacks/golden-checkmate.ts";
import { rollingChorus } from "./rolling-chorus.ts";

/** @covers IZVXDYjcSL-a1 */
for (const own of [false, true])
  for (const total of [0, 7, 14, 15, 16])
    it(`draws into memory for at least fifteen reserve cost actually banished, own=${own}, total=${total}`, () => {
      const graveyard = [
        sevenOfHearts,
        eightOfSpades,
        total === 16 ? eightOfSpades : sevenOfHearts,
      ];
      const { p, q, game, pay } = cardScenario(rollingChorus, {
        reserve: 1,
        zones: { hand: [rollingChorus], graveyard, "main-deck": [fireball] },
        opponent: { graveyard },
      });
      const owner = own ? p : q,
        other = own ? q : p;
      const refs = owner.zone("graveyard");
      const first = refs[total === 16 ? 1 : 0]!,
        second = refs[total === 15 ? 1 : 2]!;
      const use = (cards: typeof refs) =>
        p.activate(rollingChorus, {
          reservePayment: pay(1),
          targets: { "target-graveyard-cards": cards.map((c) => c.objectId) },
        });
      const before = game.state;
      for (const invalid of [[first, first], [first, other.zone("graveyard")[0]!], refs]) {
        expect(() => use(invalid)).toThrow();
        expect(game.state).toEqual(before);
      }
      const targets = [first, second].slice(0, total < 7 ? 0 : total < 14 ? 1 : 2);
      use(targets);
      const { game: resumed, object } = resumeScenario(game);
      passEffectsStack(resumed);
      expect(resumed.state.decision).toBeNull();
      for (const ref of [...refs, ...other.zone("graveyard")])
        expect(object(ref).zone).toBe(targets.includes(ref) ? "banishment" : "graveyard");
      expect(object(p.zone("main-deck")[0]!).zone).toBe(total >= 15 ? "memory" : "main-deck");
    });

for (const actor of ["p1", "p2"])
  for (const own of [true, false])
    for (const scenario of [
      { targets: [], draw: false, label: "no targets" },
      { targets: [calamityCannon, sevenOfHearts], draw: false, label: "7 + 7" },
      { targets: [goldenCheckmate], draw: true, label: "a single 15" },
      { targets: [calamityCannon, disintegrate], draw: true, label: "7 + 8" },
      {
        targets: [calamityCannon, disintegrate],
        draw: false,
        label: "8 banished in response",
        respond: true,
      },
    ]) {
      it(`${actor} totals only cards banished by Rolling Chorus in ${own ? "their own" : "the opposing"} graveyard: ${scenario.label}`, () => {
        const champion = enableAllTestElements(
          createClassBonusTestChampion(rollingChorus, false, "activation-discount"),
        );
        const graveyard = [calamityCannon, sevenOfHearts, disintegrate, goldenCheckmate];
        const owner = {
          champion,
          zones: {
            hand: [rollingChorus, sparkAlight],
            graveyard,
            "main-deck": [sparkAlight, sparkAlight],
          },
        };
        const opponent = { champion, zones: { field: [azureProtectiveTrinket], graveyard } };
        let game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : opponent) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : opponent) },
        });
        const p = game.player(actor);
        const q = game.player(actor === "p1" ? "p2" : "p1");
        const pile = own ? p : q;
        const otherId = (own ? q : p).card(disintegrate, { zone: "graveyard" }).objectId;
        const ids = graveyard.map((card) => pile.card(card, { zone: "graveyard" }).objectId);
        const targets = scenario.targets.map(
          (card) => pile.card(card, { zone: "graveyard" }).objectId,
        );
        const reservePayment = [
          { kind: "card" as const, cardId: p.card(sparkAlight, { zone: "hand" }).objectId },
        ];
        const drawId = p.zone("main-deck")[0]!.objectId;
        for (const invalid of [
          [ids[0]!, ids[0]!],
          ids.slice(0, 3),
          [ids[0]!, otherId],
          [reservePayment[0]!.cardId],
        ]) {
          const before = game.state;
          expect(() =>
            p.activate(rollingChorus, {
              reservePayment,
              targets: { "target-graveyard-cards": invalid },
            }),
          ).toThrow();
          expect(game.state).toEqual(before);
        }
        p.activate(rollingChorus, {
          reservePayment,
          targets: { "target-graveyard-cards": targets },
        });
        if (scenario.respond) {
          p.pass();
          q.activateAbility(azureProtectiveTrinket, "m3pal7cpvn-a1", {
            targets: { "target-graveyard-cards": [targets[1]!] },
          });
        }
        game = restoreImbuedEntry(game);
        passEffectsStack(game);
        expect(game.state.decision).toBeNull();
        expect(game.state.stack).toHaveLength(0);
        for (const id of ids) {
          expect(game.state.objects[id]!.zone).toBe(
            targets.includes(id) ? "banishment" : "graveyard",
          );
        }
        expect(game.state.objects[otherId]!.zone).toBe("graveyard");
        expect(game.state.objects[drawId]!.zone).toBe(scenario.draw ? "memory" : "main-deck");
        expect(game.player(actor).zone("memory")).toHaveLength(scenario.draw ? 2 : 1);
        expect(game.player(q.id).zone("memory")).toHaveLength(0);
      });
    }
