import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { fellowshipsGale } from "../../PTM/actions/fellowships-gale.ts";
import { constellationsBlessing } from "../actions/constellations-blessing.ts";
import { astralShard } from "../../DTR/tokens/astral-shard.ts";
import { describe, it, expect } from "vitest";
import { pleiadesCelestialGenesis } from "./pleiades-celestial-genesis.ts";
import { proveGlimpsePlay } from "../../../testing/glimpse-play.ts";

/** @covers rsps1qnzfl-a1 */
describe("pleiadesCelestialGenesis class Glimpse", () => {
  for (const classBonus of [false, true])
    proveGlimpsePlay({
      card: pleiadesCelestialGenesis,
      cost: { kind: "memory", amount: 0 },
      count: 3,
      classRestricted: true,
      classBonus,
      preparation: 0,
    });
});

/** @covers rsps1qnzfl-a2 */
for (const astra of [0, 1, 2])
  it(`summons one Astral Shard per Astra Aethercharge used in the attack, count=${astra}`, () => {
    const { p, q, game, object, pay } = cardScenario(pleiadesCelestialGenesis, {
      definitions: [astralShard],
      reserve: 2,
      zones: {
        field: [pleiadesCelestialGenesis],
        hand: [...copies(astra, constellationsBlessing), ...copies(2 - astra, fellowshipsGale)],
        "main-deck": copies(5),
      },
    });
    const bow = p.card(pleiadesCelestialGenesis),
      foe = q.zone("field")[0]!;
    const ammo = [...p.cards(constellationsBlessing), ...p.cards(fellowshipsGale)];
    for (const [index, shot] of ammo.entries()) {
      p.activate(shot, { reservePayment: pay(1) });
      passEffectsStack(game);
      if (index < astra) {
        answerDecision(game, "resolve-optional-effect", true);
        passEffectsStack(game);
      }
      answerDecision(game, "resolve-effect-choice", [bow.objectId]);
      passEffectsStack(game);
      expect(object(shot).zone).toBe("loaded");
    }
    p.declareAttack(p.zone("field")[0]!, foe, { weaponIds: [bow.objectId] });
    expect(ammo.map((c) => object(c).zone)).toEqual(["intent", "intent"]);
    passEffectsStack(game);
    expect(p.cards(astralShard)).toHaveLength(0);
    for (let steps = 0; steps < 48 && game.state.combat; steps++) {
      const d = game.state.decision;
      if (d?.kind === "order-triggered-abilities")
        answerDecision(game, d.kind, d.pendingTriggerIds);
      else if (d?.kind === "choose-retaliators") answerDecision(game, d.kind, []);
      else {
        const wait = game.waitState();
        if (wait.kind !== "opportunity") throw new Error(wait.kind);
        game.player(wait.playerId).pass();
      }
    }
    expect(game.state.combat).toBeNull();
    expect(object(foe).damage).toBe(4 + astra);
    expect(p.cards(astralShard, { zone: "field" })).toHaveLength(astra);
    for (const token of p.cards(astralShard)) expect(object(token).isToken).toBe(true);
  });
