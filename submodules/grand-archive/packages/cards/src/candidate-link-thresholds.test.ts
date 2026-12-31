import { describe, it, expect } from "vitest";
import {
  GrandArchiveTestEngine,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/testing";
import { programs } from "./testing/programs.ts";
import { passEffectsStack } from "./testing/decisions.ts";
import { resolveEntryTop } from "./testing/imbued-entry.ts";
import { woodlandSquirrels } from "./cards/DOA/allies/woodland-squirrels.ts";
import { spiritOfWind } from "./cards/DOA/champions/spirit-of-wind.ts";
import { spiritOfFire } from "./cards/DOA/champions/spirit-of-fire.ts";
import { reclaim } from "./cards/DOA/actions/reclaim.ts";
import { fireball } from "./cards/DOA/actions/fireball.ts";
import { cooktechKnife } from "./cards/PRD/items/cooktech-knife.ts";
import {
  cpuBot,
  automatonProcessor,
  constructSlime,
  modularArmaton,
  discorpRetainer,
  evilClawMalacoda,
  protocolVigor,
  protocolFirewall,
  servitor,
} from "./testing/review-set.ts";

describe("Direct Link thresholds", () => {
  it("a linked Processor makes a non-Automaton host eligible for a Program", () => {
    const { p, game, link, pay, resolve, keys } = programs({
      hand: [automatonProcessor, protocolVigor],
      field: [woodlandSquirrels],
    });
    const host = p.card(woodlandSquirrels, { zone: "field" }).objectId;
    expect(() => p.activate(protocolVigor, { targets: link(host) })).toThrow();
    p.activate(automatonProcessor, { targets: link(host), reservePayment: pay(2) });
    resolve();
    expect(p.zone("main-deck")).toHaveLength(23);
    p.activate(protocolVigor, { targets: link(host) });
    resolve();
    expect(game.state.objects[p.card(protocolVigor).objectId]?.hostId).toBe(host);
    expect(keys(host)).toContain("vigor");
  });
  for (const matching of [true, false]) {
    it(`Construct Slime checks the class bonus and loses both stat changes after unlinking, matching=${matching}`, () => {
      const { p, link, pay, resolve, stat } = programs(
        { field: [constructSlime], hand: [protocolFirewall] },
        matching ? {} : { champion: spiritOfWind },
      );
      const host = p.card(constructSlime).objectId;
      const stats = () => [stat(host, "power"), stat(host, "life")];
      expect(stats()).toEqual([3, 3]);
      p.activate(protocolFirewall, { targets: link(host), reservePayment: pay(2) });
      resolve();
      expect(stats()).toEqual(matching ? [5, 5] : [3, 3]);
      const sacrifice = () =>
        p.activateAbility(protocolFirewall, `${protocolFirewall.canonicalId}-a3`);
      if (matching) sacrifice();
      else expect(sacrifice).toThrow();
      resolve();
      expect(stats()).toEqual([3, 3]);
    });
  }
  it("Armaton requires two direct links to attack every opposing object", () => {
    const { p, q, link, pay, resolve, keys, game } = programs({
      field: [modularArmaton],
      hand: [protocolVigor, cooktechKnife],
    });
    const attackerId = p.card(modularArmaton).objectId;
    const cleave = {
      move: "declare-attack" as const,
      attackerId,
      cleavePlayerId: q.id,
      targetIds: [],
    };
    p.activate(protocolVigor, { targets: link(attackerId) });
    resolve();
    expect(p.tryExecute(cleave).ok).toBe(false);
    p.activate(cooktechKnife, { targets: link(attackerId), reservePayment: pay(1) });
    resolve();
    expect(keys(attackerId)).toContain("cleave");
    p.execute(cleave);
    expect(new Set(game.state.combat?.targetIds)).toEqual(
      new Set([
        q.card(spiritOfFire).objectId,
        q.card(woodlandSquirrels, { zone: "field" }).objectId,
      ]),
    );
  });
  for (const second of [false, true]) {
    it(`Retainer's On Leave checks the links before they break, second=${second}`, () => {
      const { p, pay, resolve, link } = programs({
        field: [discorpRetainer, cpuBot],
        hand: [protocolVigor, cooktechKnife, reclaim],
      });
      const host = p.card(discorpRetainer).objectId;
      p.activate(protocolVigor, { targets: link(host) });
      resolve();
      p.activate(cooktechKnife, {
        targets: link(second ? host : p.card(cpuBot).objectId),
        reservePayment: pay(1),
      });
      resolve();
      p.activate(reclaim, { targets: { "target-1": [host] }, reservePayment: pay(2) });
      const memory = p.zone("memory").length;
      resolve();
      expect(p.card(discorpRetainer, { zone: "hand" })).toBeDefined();
      expect(p.zone("memory")).toHaveLength(memory + Number(second));
      expect(p.zone("main-deck")).toHaveLength(24 - Number(second));
    });
  }
});

describe("Evil Claw-Malacoda", () => {
  for (const beatrice of [false, true])
    it(`only Programs count toward multistrike, Beatrice=${beatrice}`, () => {
      const { p, q, game, link, pay, resolve } = programs(
        { field: [evilClawMalacoda], hand: [cooktechKnife, protocolVigor] },
        beatrice ? {} : { champion: spiritOfWind },
      );
      const attackerId = p.card(evilClawMalacoda).objectId;
      const attack = {
        move: "declare-attack" as const,
        attackerId,
        targetIds: [
          q.card(spiritOfFire).objectId,
          q.card(woodlandSquirrels, { zone: "field" }).objectId,
        ],
      };
      p.activate(cooktechKnife, { targets: link(attackerId), reservePayment: pay(1) });
      resolve();
      expect(p.tryExecute(attack).ok).toBe(false);
      p.activate(protocolVigor, { targets: link(attackerId) });
      resolve();
      expect(p.tryExecute(attack).ok).toBe(beatrice);
      if (beatrice) expect(game.state.combat?.targetIds).toEqual(attack.targetIds);
    });
  for (const count of [0, 1, 2])
    it(`summons for ${count} former Programs, excluding unrelated Programs and linked items`, () => {
      const { p, link, game, pay, resolve } = programs({
        field: [evilClawMalacoda, cpuBot],
        hand: [cooktechKnife, protocolVigor, protocolVigor, protocolVigor, fireball, fireball],
      });
      const host = p.card(evilClawMalacoda).objectId;
      p.activate(cooktechKnife, { targets: link(host), reservePayment: pay(1) });
      resolve();
      for (const [index, ref] of p.cards(protocolVigor).entries()) {
        p.activate(ref, { targets: link(index < count ? host : p.card(cpuBot).objectId) });
        resolve();
      }
      for (const [index, shot] of p.cards(fireball, { zone: "hand" }).entries()) {
        p.activate(shot, { targets: { "target-1": [host] }, reservePayment: pay(4) });
        if (index === 0) {
          resolve();
          expect(game.markedDamage(host)).toBe(1);
        }
      }
      resolveEntryTop(game);
      expect(game.state.objects[host]?.zone).toBe("graveyard");
      const branch = GrandArchiveTestEngine.fromState(
        game.program,
        restoreGrandArchiveMatchSnapshot(
          game.program,
          JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
        ),
      );
      for (const current of [game, branch]) {
        passEffectsStack(current);
        expect(current.state.decision).toBeNull();
        const controller = current.player(p.id);
        expect(controller.cards(protocolVigor, { zone: "graveyard" })).toHaveLength(count);
        expect(controller.cards(servitor, { zone: "field" })).toHaveLength(count);
      }
      expect(serializeGrandArchiveMatchSnapshot(branch.state)).toEqual(
        serializeGrandArchiveMatchSnapshot(game.state),
      );
    });
});
