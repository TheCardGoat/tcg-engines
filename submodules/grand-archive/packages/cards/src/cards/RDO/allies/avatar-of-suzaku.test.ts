import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { proveAvatarFatestone } from "../../../testing/avatar-fatestone.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { activateFromBanishment } from "../../../testing/mandatory-activation.ts";
import { squirrelPayment } from "../../../testing/squirrel-payment.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { whirlwindThreads } from "../../HVN/actions/whirlwind-threads.ts";
import { fabledEmeraldFatestone } from "../../HVN/items/fabled-emerald-fatestone.ts";
import { fabledRubyFatestone } from "../../HVN/items/fabled-ruby-fatestone.ts";
import { avatarOfSuzaku } from "./avatar-of-suzaku.ts";

/** @covers jjGLZKfRn5-a2 */
describe("Avatar of suzaku — sacrifice", () =>
  proveAvatarFatestone(avatarOfSuzaku, fabledRubyFatestone, fabledEmeraldFatestone));

/** @covers jjGLZKfRn5-a1 */
for (const name of ["Guo Jia", "Other"])
  for (const n of [0, 1, 2])
    it(`contributes up to two quest counters from the matching champion, lineage=${name}, n=${n}`, () => {
      const { p, q, game, object, pay } = cardScenario(avatarOfSuzaku, {
        name,
        reserve: 8,
        zones: { hand: [avatarOfSuzaku, ...copies(3, whirlwindThreads)] },
      });
      const hero = p.zone("field")[0]!,
        source = p.card(avatarOfSuzaku);
      for (const card of p.cards(whirlwindThreads)) {
        p.activate(card, { reservePayment: pay(1) });
        passEffectsStack(game);
      }
      expect(object(hero).counters["named:quest"]).toBe(3);
      const use = (count: number, target = hero, cost = 5 - count) =>
        p.activate(source, {
          reservePayment: pay(cost),
          ...(count
            ? {
                paymentContributions: [
                  {
                    ruleId: `static:${source.objectId}:jjGLZKfRn5-a1:0`,
                    costSelections: [Array.from({ length: count }, () => target.objectId)],
                  },
                ],
              }
            : {}),
        });
      const before = game.state;
      expect(() => use(3)).toThrow();
      expect(() => use(1, q.zone("field")[0]!)).toThrow();
      expect(() => use(n, hero, 4 - n)).toThrow();
      expect(game.state).toEqual(before);
      if (n && name !== "Guo Jia") {
        expect(() => use(n)).toThrow();
        expect(game.state).toEqual(before);
        return;
      }
      use(n);
      expect(object(hero).counters["named:quest"]).toBe(3 - n);
      expect(p.zone("memory")).toHaveLength(8 - n);
      passEffectsStack(game);
      expect(object(source).zone).toBe("field");
    });

for (const matching of [true, false])
  for (const counters of [0, 1, 2, 3])
    for (const mode of ["hand", "mandatory", "short"]) {
      it(`pays at most two reserve with the champion's quest counters (Guo Jia=${matching}, counters=${counters}, ${mode})`, () => {
        const champion = enableAllTestElements(
          lineageTestChampion(matching ? "Guo Jia" : "Other", 0),
        );
        const gain = entryConditionResponse("add-quest", {
          kind: "add-counter",
          subject: { kind: "champion", player: "controller" },
          counter: { named: "quest" },
          amount: counters,
        });
        const paid = matching ? Math.min(counters, 2) : 0;
        const due = 5 - paid;
        const supply = mode === "hand" ? 6 : due - Number(mode === "short");
        const game = GrandArchiveTestEngine.startFixture({
          playerOne: {
            champion,
            zones: {
              hand: [
                ...(counters ? [gain] : []),
                mode === "hand" ? avatarOfSuzaku : activateFromBanishment,
                ...Array.from({ length: supply }, () => woodlandSquirrels),
              ],
              banishment: mode === "hand" ? [] : [avatarOfSuzaku],
            },
          },
          playerTwo: { champion },
        });
        const p = game.player("player-one"),
          q = game.player("player-two");
        const source = p.card(avatarOfSuzaku),
          hero = p.card(champion),
          opponent = q.card(champion);
        if (counters) {
          p.activate(gain);
          passEffectsStack(game);
        }
        const quests = () => game.state.objects[hero.objectId]!.counters["named:quest"] ?? 0;
        expect(quests()).toBe(counters);
        if (mode !== "hand") {
          p.activate(activateFromBanishment);
          passEffectsStack(game);
          if (mode === "short") {
            expect(game.state.decision).toBeNull();
            expect(game.state.stack).toHaveLength(0);
            expect(p.zone("banishment")).toEqual([source]);
            expect(p.zone("memory")).toHaveLength(0);
            expect(quests()).toBe(counters);
            return;
          }
          answerDecision(game, "resolve-effect-choice", [source.objectId]);
        }
        function activate(n: number, ids: readonly (typeof hero.objectId)[]) {
          const payment = {
            reservePayment: squirrelPayment(game, p.id, n),
            ...(ids.length
              ? {
                  paymentContributions: [
                    { ruleId: `static:${source.objectId}:jjGLZKfRn5-a1:0`, costSelections: [ids] },
                  ],
                }
              : {}),
          };
          if (mode === "hand") p.activate(source, payment);
          else answerDecision(game, "announce-effect-activation", payment);
        }
        const ids = Array.from({ length: paid }, () => hero.objectId);
        const before = game.state;
        expect(() => activate(due - 1, ids)).toThrow();
        if (mode === "hand") {
          expect(() => activate(4, [opponent.objectId])).toThrow();
          expect(() => activate(4 - paid, [...ids, hero.objectId])).toThrow();
          expect(() => activate(due + 1, ids)).toThrow();
        }
        expect(game.state).toEqual(before);
        activate(due, ids);
        expect(quests()).toBe(counters - paid);
        expect(p.zone("memory")).toHaveLength(due);
        const copy = restoreImbuedEntry(game);
        passEffectsStack(copy);
        expect(copy.state.objects[source.objectId]!.zone).toBe("field");
        expect(copy.state.objects[hero.objectId]!.counters["named:quest"] ?? 0).toBe(
          counters - paid,
        );
      });
    }
