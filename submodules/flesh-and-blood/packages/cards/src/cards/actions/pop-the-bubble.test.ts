import { describe, expect, it } from "vitest";
import {
  expectFabCard,
  expectFabPlayer,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { blazeFiremind } from "../heroes/blaze-firemind.ts";
import { aetherAshwing } from "../tokens/aether-ashwing.ts";
import { blessingOfAetherBlue } from "./blessing-of-aether.ts";
import { passingMirageBlue } from "./passing-mirage.ts";
import { readTheRipplesRed } from "./read-the-ripples.ts";
import { popTheBubbleRed, popTheBubbleYellow, popTheBubbleBlue } from "./pop-the-bubble.ts";

describe("Pop the Bubble", () => {
  for (const [card, damage] of [
    [popTheBubbleRed, 3],
    [popTheBubbleYellow, 2],
    [popTheBubbleBlue, 1],
  ] as const) {
    it(card.slug + " leaves the aura in play at exactly the printed damage", () => {
      const game = FabTestEngine.start(
        { hero: blazeFiremind, hand: [card], actionPoints: 1, deck: 6 },
        { hero: dash, arena: [passingMirageBlue], life: 20, hand: [], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Blaze = game.as(blazeFiremind);
      const Dash = game.as(dash);
      Blaze.play(card, { targetInstanceId: Dash.ref(dash).instanceId });
      game.untilIdle();

      expectFabPlayer(Dash).toHaveLife(20 - damage);
      expectFabPlayer(Blaze).toHaveAP(0).toHaveHandCount(0);
      expectFabCard(Blaze, card).toBeIn("graveyard");
      expectFabCard(Dash, passingMirageBlue).toBeIn("arena");
    });

    for (const self of [false, true]) {
      it(
        card.slug +
          " destroys an aura controlled by the damaged " +
          (self ? "caster" : "opponent") +
          " after one extra damage",
        () => {
          const game = FabTestEngine.start(
            { hero: dash, arena: [passingMirageBlue], life: 20, hand: [], deck: 6 },
            {
              hero: blazeFiremind,
              arena: [blessingOfAetherBlue, readTheRipplesRed],
              hand: [card],
              life: 20,
              deck: 6,
            },
            FAB_MANUAL_HARNESS,
          );
          const Dash = game.as(dash);
          const Blaze = game.as(blazeFiremind);
          Dash.endTurn();
          game.untilIdle();
          expectFabCard(Blaze, blessingOfAetherBlue).toBeIn("graveyard");
          const target = self ? Blaze.ref(blazeFiremind) : Dash.ref(dash);
          Blaze.play(card, { targetInstanceId: target.instanceId });
          game.untilIdle({ entityTargets: "maximum" });

          expectFabPlayer(self ? Blaze : Dash).toHaveLife(19 - damage);
          expectFabPlayer(self ? Dash : Blaze).toHaveLife(20);
          expectFabCard(Blaze, readTheRipplesRed).toBeIn(self ? "graveyard" : "arena");
          expectFabCard(Dash, passingMirageBlue).toBeIn(self ? "arena" : "graveyard");
        },
      );
    }
  }

  it("only permits a hero as the target, even with an ally in play", () => {
    const game = FabTestEngine.start(
      { hero: blazeFiremind, hand: [popTheBubbleRed], actionPoints: 1, deck: 6 },
      { hero: dash, arena: [aetherAshwing], resourcePoints: 0, life: 20, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Blaze = game.as(blazeFiremind);
    const Dash = game.as(dash);
    game.playInstance(Blaze.id, Blaze.ref(popTheBubbleRed).instanceId, {}, "explicit");
    expect(() => Blaze.targetRequired(Dash.ref(aetherAshwing))).toThrow(/not a legal target/i);
    expectFabCard(Blaze, popTheBubbleRed).toBeIn("hand");
    Blaze.targetRequired(Dash);
    game.untilIdle({ optionals: "decline" });
    expectFabPlayer(Dash).toHaveLife(17).toHaveTokenCount("aether-ashwing", 1);
    expectFabCard(Blaze, popTheBubbleRed).toBeIn("graveyard");
  });
});
