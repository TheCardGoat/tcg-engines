import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { lavaplumeFatestone } from "../items/lavaplume-fatestone.ts";
import { obscuringThreads } from "./obscuring-threads.ts";
import { it, expect } from "vitest";

/** @covers ff8jchay4s-a1 */
for (const chosen of [false, true])
  it(`grants spellshroud to up to one Fatebound ally until end of turn, chosen=${chosen}`, () => {
    const { game, p, object, pay } = cardScenario(obscuringThreads, {
      name: "Guo Jia",
      reserve: 6,
      zones: {
        hand: [obscuringThreads],
        field: [lavaplumeFatestone, giantTortoise],
        "main-deck": copies(6),
      },
      opponent: { "main-deck": copies(6) },
    });
    const ally = p.card(lavaplumeFatestone);
    p.activateAbility(ally, "0w5xyjuczy-a3", { reservePayment: pay(4) });
    passEffectsStack(game);
    const shroud = () =>
      grandArchiveObjectActiveKeywords(game.program, game.state, object(ally)).some(
        (k) => k.name === "spellshroud",
      );
    expect(shroud()).toBe(false);
    const cast = (items: (typeof ally)[]) =>
      p.activate(obscuringThreads, {
        reservePayment: pay(2),
        targets: { "target-1": items.map((c) => c.objectId) },
      });
    expect(() => cast([p.card(giantTortoise)])).toThrow();
    cast(chosen ? [ally] : []);
    passEffectsStack(game);
    expect(shroud()).toBe(chosen);
    advanceToMain(game, p.id, game.state.turn.number);
    expect(shroud()).toBe(false);
  });
