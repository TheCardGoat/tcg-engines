import { previewGrandArchiveCardActivation } from "@tcg/grand-archive-engine/simulator";
import { damageScenario } from "../../../testing/damage-scenario.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { imperialRifleman } from "../../P24/allies/imperial-rifleman.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { flourishingRestoration } from "./flourishing-restoration.ts";
import { it, expect } from "vitest";

/** @covers alnjt7DyZL-a1 */
/** @covers alnjt7DyZL-a2 */
for (const [lineage, enabled, count] of [
  ["Diao Chan", false, 0],
  ["Diao Chan", false, 1],
  ["Diao Chan", false, 2],
  ["Other", false, 0],
  ["Other", true, 1],
  ["Diao Chan", true, 2],
  ["Diao Chan", true, 0],
] as const)
  it(`pays for an element waiver only when needed and recovers for up to two opposing allies, ${lineage}, Tera=${enabled}, count=${count}`, () => {
    const { game, p, q, object, activateFor, pay } = damageScenario(flourishingRestoration, 10, {
      ...(enabled ? { name: lineage } : { champion: lineageTestChampion(lineage, 0) }),
      reserve: 5,
      zones: { hand: [flourishingRestoration], field: [blitzMage] },
      opponent: { field: [giantTortoise, blitzMage, imperialRifleman] },
    });
    const hero = p.zone("field")[0]!,
      card = p.card(flourishingRestoration),
      hasOption = enabled && lineage === "Diao Chan",
      waive = hasOption && count === 0,
      cost = enabled && !waive ? 2 : 4;
    const options = hasOption ? { costOptionIndex: waive ? 1 : 0 } : {};
    const preview = (n: number) =>
      previewGrandArchiveCardActivation(game.program, game.state, {
        playerId: p.id,
        expectedStateVersion: game.state.stateVersion,
        command: {
          move: "activate-card",
          cardId: card.objectId,
          ...options,
          reservePayment: pay(n),
        },
      });
    const plays = p
      .legalCommands()
      .map(({ command }) => command)
      .filter((c) => c.move === "activate-card" && c.cardId === card.objectId);
    if (!enabled && lineage !== "Diao Chan") {
      const before = game.state;
      for (const n of [2, 4])
        expect(() => p.activate(card, { reservePayment: pay(n) })).toThrow(/element/iu);
      expect(plays).toHaveLength(0);
      expect(game.state).toEqual(before);
      return;
    }
    expect(preview(cost).status).toBe("ready");
    expect(
      plays.some(
        (c) =>
          c.move === "activate-card" &&
          c.reservePayment?.length === cost &&
          (!waive || c.costOptionIndex === 1),
      ),
    ).toBe(true);
    if (!enabled) {
      expect(preview(2).status).not.toBe("ready");
      expect(() => p.activate(card, { reservePayment: pay(2) })).toThrow();
    }
    activateFor(card, cost, options);
    passEffectsStack(game);
    expect(object(hero).damage).toBe(7);
    const foes = [q.card(blitzMage), q.card(giantTortoise), q.card(imperialRifleman)].map(
      (ref) => ref.objectId,
    );
    for (const invalid of [
      [p.card(blitzMage).objectId],
      [q.zone("field")[0]!.objectId],
      foes,
      [foes[0]!, foes[0]!],
    ])
      expect(() => answerDecision(game, "resolve-effect-choice", invalid)).toThrow();
    answerDecision(game, "resolve-effect-choice", foes.slice(0, count));
    passEffectsStack(game);
    expect(object(hero).damage).toBe(7 - count * 3);
    expect(object(card).zone).toBe("graveyard");
  });
