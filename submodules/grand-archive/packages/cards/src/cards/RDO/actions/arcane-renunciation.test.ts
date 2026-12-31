import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { arcanistsPrism } from "../../DOA/items/arcanists-prism.ts";
import { raiManaWeaver } from "../../DOA/champions/rai-mana-weaver.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { erraticBolt } from "../../DOA/actions/erratic-bolt.ts";
import { voltaicSphere } from "../../FTC/actions/voltaic-sphere.ts";
import { arcaneRenunciation } from "./arcane-renunciation.ts";
import { it, expect } from "vitest";

/** @covers qK7Et5ZTeT-a1 */
/** @covers qK7Et5ZTeT-a2 */
for (const rai of [true, false])
  it(`returns only friendly eligible Arcane cards, grants Empower 10 and repeats on each Spell for Rai, Rai=${rai}`, () => {
    const { game, p, q, object, activateFor, pay } = cardScenario(arcaneRenunciation, {
      name: rai ? "Rai" : "Other",
      matching: false,
      life: 50,
      reserve: 13,
      zones: {
        hand: [arcaneRenunciation, voltaicSphere],
        memory: [voltaicSphere, blitzMage],
        graveyard: [erraticBolt, arcanistsPrism, blitzMage, ...copies(5, voltaicSphere)],
        banishment: [erraticBolt, raiManaWeaver, blitzMage, ...copies(5, voltaicSphere)],
        "main-deck": copies(6),
      },
      opponent: { graveyard: [voltaicSphere], "main-deck": copies(4) },
    });
    const oldHand = p.zone("hand"),
      bolts = p.cards(erraticBolt),
      spheres = p.cards(voltaicSphere),
      excluded = [p.card(raiManaWeaver), p.card(arcanistsPrism), q.card(voltaicSphere)],
      foe = q.zone("field")[0]!;
    activateFor(arcaneRenunciation, 12);
    passEffectsStack(game);
    expect(new Set(p.zone("hand"))).toEqual(new Set([...bolts, ...spheres]));
    expect(p.zone("memory")).toHaveLength(0);
    for (const ref of oldHand.slice(2)) expect(object(ref).zone).toBe("banishment");
    expect(excluded.map((ref) => object(ref).zone)).toEqual([
      "banishment",
      "graveyard",
      "graveyard",
    ]);
    expect(game.state.players[p.id]!.states.empower).toBe(10);
    let damage = 0;
    for (const [index, bolt] of bolts.entries()) {
      const level = rai || index === 0 ? 10 : 0;
      p.activate(bolt, {
        targets: { "target-1": [foe.objectId] },
        reservePayment: spheres
          .slice(index * 4, index * 4 + 4)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      });
      expect(
        game.state.stack.find((item) => item.sourceId === bolt.objectId)?.championLevelModifier,
      ).toBe(level);
      passEffectsStack(game);
      expect(game.state.decision).toBeNull();
      damage += level;
      expect(object(foe).damage).toBe(damage);
      expect(game.state.players[p.id]!.states.empower ?? 0).toBe(rai ? 10 : 0);
    }
    advanceToMain(game, p.id, game.state.turn.number);
    p.activate(spheres[8]!, {
      targets: { "target-1": [foe.objectId] },
      reservePayment: pay(1).concat([{ kind: "card", cardId: spheres[9]!.objectId }]),
    });
    passEffectsStack(game);
    expect(game.state.players[p.id]!.states.empower ?? 0).toBe(0);
    expect(object(foe).damage).toBe(damage + 3);
  });
