import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { revokerBell } from "../../PRD/items/revoker-bell.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { grayWolf } from "../../DOA/allies/gray-wolf.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { heartsongReclamation } from "./heartsong-reclamation.ts";
import { it, expect } from "vitest";

/** @covers d253WtyIXr-a1 */
/** @covers d253WtyIXr-a2 */
for (const silvie of [true, false])
  it(`destroys only enemy regalia, grants temporary Cleave and checks the five permanent buffs, Silvie=${silvie}`, () => {
    const { game, p, q, object, pay } = cardScenario(heartsongReclamation, {
      name: silvie ? "Silvie" : "Other",
      reserve: 8,
      zones: {
        hand: [heartsongReclamation],
        field: [giantTortoise, grayWolf, blitzMage, trainingSword],
      },
      opponent: { field: [trainingSword, revokerBell, giantTortoise], "main-deck": copies(3) },
    });
    const allies = [
      p.card(giantTortoise),
      p.card(grayWolf),
      p.card(blitzMage),
      q.card(giantTortoise),
    ];
    const cleave = () =>
      allies.map((c) =>
        grandArchiveObjectActiveKeywords(game.program, game.state, object(c)).some(
          (k) => k.name === "cleave",
        ),
      );
    const buffs = () => allies.map((c) => object(c).counters.buff ?? 0);
    p.activate(heartsongReclamation, { reservePayment: pay(8) });
    expect(cleave()).toEqual([false, false, false, false]);
    passEffectsStack(game);
    expect(
      [
        p.card(trainingSword),
        q.card(trainingSword),
        q.card(revokerBell),
        q.card(giantTortoise),
      ].map((c) => object(c).zone),
    ).toEqual(["field", "banishment", "banishment", "field"]);
    expect(cleave()).toEqual([true, true, false, false]);
    expect(buffs()).toEqual([silvie ? 5 : 0, silvie ? 5 : 0, 0, 0]);
    advanceToMain(game, q.id);
    expect(cleave()).toEqual([false, false, false, false]);
    expect(buffs()).toEqual([silvie ? 5 : 0, silvie ? 5 : 0, 0, 0]);
  });
