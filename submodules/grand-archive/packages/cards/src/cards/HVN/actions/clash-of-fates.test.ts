import { transformFabled } from "../../../testing/fatestone-transform.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { whirlwindThreads } from "./whirlwind-threads.ts";
import { fabledSapphireFatestone } from "../items/fabled-sapphire-fatestone.ts";
import { clashOfFates } from "./clash-of-fates.ts";
import { it, expect } from "vitest";

/** @covers 9rbziyasag-a1 */
/** @covers 9rbziyasag-a2 */
for (const name of ["Guo Jia", "Other"])
  for (const useQuest of [true, false])
    for (const transformed of [true, false])
      it(`limits the alternative price and grants Vigor to a targeted Shenju, ${name}, quest=${useQuest}, transformed=${transformed}`, () => {
        const fixture = cardScenario(clashOfFates, {
          name,
          reserve: 12,
          zones: {
            field: [fabledSapphireFatestone, giantTortoise],
            hand: [clashOfFates, ...copies(transformed ? 10 : 1, whirlwindThreads)],
            "main-deck": copies(6),
          },
          opponent: { "main-deck": copies(6) },
        });
        const { game, p, object, pay } = fixture;
        const target = p.card(fabledSapphireFatestone),
          hero = p.zone("field")[0]!;
        if (transformed) transformFabled(fixture, fabledSapphireFatestone, 9);
        const vigor = () =>
          grandArchiveObjectActiveKeywords(game.program, game.state, object(target)).some(
            (k) => k.name === "vigor",
          );
        expect(vigor()).toBe(false);
        const play = (ref: typeof hero, quest: boolean) =>
          p.activate(clashOfFates, {
            targets: { "target-1": [ref.objectId] },
            ...(quest ? { costOptionIndex: 1 } : { reservePayment: pay(2) }),
          });
        expect(() => play(target, true)).toThrow();
        p.activate(whirlwindThreads, { reservePayment: pay(1) });
        passEffectsStack(game);
        expect(object(hero).counters["named:quest"]).toBe(1);
        expect(() => play(p.card(giantTortoise), false)).toThrow();
        const memory = p.zone("memory").length;
        if (useQuest && name !== "Guo Jia") {
          expect(() => play(target, true)).toThrow();
          expect(object(hero).counters["named:quest"]).toBe(1);
          expect(p.zone("memory")).toHaveLength(memory);
          return;
        }
        play(target, useQuest);
        expect(object(hero).counters["named:quest"] ?? 0).toBe(useQuest ? 0 : 1);
        expect(p.zone("memory")).toHaveLength(memory + (useQuest ? 0 : 2));
        passEffectsStack(game);
        expect(object(target).counters.buff).toBe(1);
        expect(vigor()).toBe(transformed);
        advanceToMain(game, p.id, game.state.turn.number);
        expect(vigor()).toBe(false);
      });
