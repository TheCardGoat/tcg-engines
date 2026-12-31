import { describe, expect, it } from "vitest";
import {
  expectFabCard,
  expectFabPlayer,
  expectFabUnplayable,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import { blazeFiremind } from "../heroes/blaze-firemind.ts";
import { sigilOfSolaceRed } from "../instants/sigil-of-solace.ts";
import { frostbite } from "../tokens/frostbite.ts";
import { runechant } from "../tokens/runechant.ts";
import { dash } from "../heroes/dash.ts";
import { snatchRed } from "./snatch.ts";
import { scourBlue } from "./scour.ts";

import { stingOfSorceryBlue } from "./sting-of-sorcery.ts";
import { runebloodIncantationRed } from "./runeblood-incantation.ts";

describe("Scour (EVR124) AAA", () => {
  function setup() {
    const game = FabTestEngine.start(
      {
        hero: blazeFiremind,
        hand: [scourBlue],
        life: 19,
        actionPoints: 1,
        resourcePoints: 3,
        arena: [runechant],
        deck: 6,
      },
      {
        hero: dash,
        life: 20,
        arena: [runechant, runechant, stingOfSorceryBlue, runebloodIncantationRed],
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    return { game, Blaze: game.as(blazeFiremind), Dash: game.as(dash) };
  }

  it("targets a hero and exactly X of their eligible auras, then damages only that hero", () => {
    const { game, Blaze, Dash } = setup();
    game.playInstance(
      Blaze.id,
      Blaze.ref(scourBlue).instanceId,
      { xValue: 2, target: Dash.id },
      "explicit",
    );
    const pick = Blaze.expectDecision("entity-target");
    expect(pick.min).toBe(2);
    expect(pick.max).toBe(2);
    expect(pick.candidates).toHaveLength(3);
    Blaze.targetRequired(
      Dash.cardsIn("arena", runechant)[0]!,
      Dash.cardsIn("arena", stingOfSorceryBlue)[0]!,
    );
    game.helpers.resolveUntilIdle();
    expectFabPlayer(Blaze).toHaveResourceCount(1);
    expectFabPlayer(Blaze).toHaveLife(19);
    expectFabPlayer(Dash).toHaveLife(18);
    expect(Dash.cardsIn("arena", runechant)).toHaveLength(1);
    expectFabCard(Dash, stingOfSorceryBlue).toBeIn("graveyard");
    expectFabCard(Dash, runebloodIncantationRed).toBeIn("arena");
    expectFabCard(Blaze, runechant).toBeIn("arena");
  });

  it("may target its controller and destroy only that player's aura", () => {
    const { game, Blaze, Dash } = setup();
    Blaze.play(scourBlue, { xValue: 1, target: Blaze.id });
    game.helpers.resolveUntilIdle();
    expect(Blaze.cardsIn("arena", runechant)).toHaveLength(0);
    expect(Dash.cardsIn("arena", runechant)).toHaveLength(2);
    expectFabPlayer(Blaze).toHaveLife(18);
    expectFabPlayer(Dash).toHaveLife(20);
  });

  it("X=0 targets a hero but destroys nothing and deals no damage", () => {
    const { game, Blaze, Dash } = setup();
    Blaze.play(scourBlue, { xValue: 0, target: Dash.id });
    game.helpers.resolveUntilIdle();
    expectFabCard(Blaze, scourBlue).toBeIn("graveyard");
    expect(Dash.cardsIn("arena", runechant)).toHaveLength(2);
    expectFabPlayer(Blaze).toHaveResourceCount(3);
    expectFabPlayer(Dash).toHaveLife(20);
    expectFabPlayer(Blaze).toHaveLife(19);
  });

  it("requires X legal auras of the same hero before spending resources", () => {
    const { Blaze, Dash } = setup();
    expectFabUnplayable(
      () => Blaze.play(scourBlue, { xValue: 2, target: Blaze.id }),
      /no legal target|couldn't be played|not legal/i,
    );
    expectFabCard(Blaze, scourBlue).toBeIn("hand");
    expectFabPlayer(Blaze).toHaveResourceCount(3);
    expectFabPlayer(Blaze).toHaveAP(1);
    expect(Dash.cardsIn("arena", runechant)).toHaveLength(2);
  });

  it("counts only auras it actually destroys when a Frostbite leaves in response", () => {
    const game = FabTestEngine.start(
      { hero: blazeFiremind, hand: [scourBlue], actionPoints: 1, resourcePoints: 2, deck: 6 },
      {
        hero: dash,
        hand: [sigilOfSolaceRed],
        life: 15,
        resourcePoints: 1,
        arena: [runechant, frostbite],
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const Blaze = game.as(blazeFiremind);
    const Dash = game.as(dash);
    Blaze.play(scourBlue, { xValue: 2, target: Dash.id });
    Blaze.pass();
    Dash.play(sigilOfSolaceRed);
    game.helpers.resolveUntilIdle();
    expectFabPlayer(Dash).toHaveResourceCount(0);
    expectFabPlayer(Dash).toHaveTokenCount("frostbite", 0);
    expectFabPlayer(Dash).toHaveTokenCount("runechant", 0);
    expectFabCard(Dash, sigilOfSolaceRed).toBeIn("graveyard");
    expectFabCard(Blaze, scourBlue).toBeIn("graveyard");
    expectFabPlayer(Dash).toHaveLife(17);
  });

  it("timing: defends for its printed 3{d}", () => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [snatchRed], actionPoints: 1, deck: 6 },
      { hero: blazeFiremind, hand: [scourBlue], life: 20, deck: 6 },
      { ...FAB_MANUAL_HARNESS, firstPlayer: dash },
    );
    const Dash = game.as(dash);
    const Blaze = game.as(blazeFiremind);

    Dash.playAttack(snatchRed);
    game.advanceCombatTo("defend");
    Blaze.defendWith(scourBlue);
    game.helpers.resolveRestOfCombat();

    expectFabPlayer(Blaze).toHaveLife(19);
    expectFabCard(Blaze, scourBlue).toBeIn("graveyard");
  });
});
