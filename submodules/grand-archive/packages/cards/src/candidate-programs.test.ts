import { describe, it, expect } from "vitest";
import { powercell } from "./cards/MRC/tokens/powercell.ts";
import { programs } from "./testing/programs.ts";
import { fireball } from "./cards/DOA/actions/fireball.ts";
import { answerDecision, advanceToMain, advanceCombatToTrigger } from "./testing/decisions.ts";
import { spiritOfFire } from "./cards/DOA/champions/spirit-of-fire.ts";
import { woodlandSquirrels } from "./cards/DOA/allies/woodland-squirrels.ts";
import {
  protocolVigor,
  protocolCloud,
  hydrocyclerDroid,
  pyroshotRover,
  hydrofilterBiroid,
  protocolMemory,
  protocolFirewall,
  protocolUpgrade,
  protocolProtection,
  protocolFreeze,
  protocolSelfdestruct,
  protocolDuplication,
  protocolAggression,
  protocolAwaken,
  rocketflareDrone,
  windshieldCrawler,
  progeneratorOverseer,
  cpuBot,
  servitor,
  protocolForce,
  protocolImmune,
  protocolRefactor,
  protocolOverheat,
} from "./testing/review-set.ts";

describe("Program links", () => {
  it("notifies Pyroshot Rover when the Program links to the Rover", () => {
    const { game, p, q, link, resolve } = programs({
      field: [pyroshotRover],
      hand: [protocolVigor],
    });
    const target = q.card(spiritOfFire).objectId;
    p.activate(protocolVigor, { targets: link(p.card(pyroshotRover).objectId) });
    resolve();
    answerDecision(game, "announce-triggered-ability", { targets: { "target-1": [target] } });
    resolve();
    expect(game.state.objects[target]?.damage).toBe(2);
    expect(game.state.decision).toBeNull();
  });
  it("notifies Hydrofilter Biroid when a Program becomes linked to it", () => {
    const { game, p, link, resolve } = programs({
      field: [hydrofilterBiroid],
      hand: [protocolVigor],
      "main-deck": [woodlandSquirrels, protocolCloud, woodlandSquirrels, woodlandSquirrels],
    });
    p.activate(protocolVigor, { targets: link(p.card(hydrofilterBiroid).objectId) });
    resolve();
    expect(game.state.decision).toBeNull();
    expect(p.card(protocolCloud, { zone: "graveyard" })).toBeDefined();
    expect(p.zone("main-deck")).toHaveLength(3);
  });
});

describe("Link effects and costs", () => {
  it("a linked Program lets Hydrocycler exile a floating card, draw one and gain one buff", () => {
    const { p, game, link, resolve } = programs({
      hand: [protocolVigor],
      field: [hydrocyclerDroid],
      graveyard: [protocolCloud, protocolCloud, woodlandSquirrels],
    });
    const host = p.card(hydrocyclerDroid).objectId;
    p.activate(protocolVigor, { targets: link(host) });
    resolve();
    answerDecision(game, "resolve-optional-effect", true);
    expect(() =>
      answerDecision(game, "resolve-effect-choice", [
        p.card(woodlandSquirrels, { zone: "graveyard" }).objectId,
      ]),
    ).toThrow();
    answerDecision(game, "resolve-effect-choice", [p.cards(protocolCloud)[0]!.objectId]);
    resolve();
    expect(p.card(protocolCloud, { zone: "banishment" })).toBeDefined();
    expect(game.state.objects[host]?.counters.buff).toBe(1);
    expect(p.zone("main-deck")).toHaveLength(23);
  });
  it("grants Active Memory to the Program itself and life to its ally", () => {
    const { p, link, pay, stat, keys, resolve } = programs({
      hand: [protocolMemory],
      field: [rocketflareDrone],
    });
    const host = p.card(rocketflareDrone).objectId;
    p.activate(protocolMemory, { targets: link(host), reservePayment: pay(2) });
    resolve();
    expect(keys(host)).not.toContain("active-memory");
    expect(keys(p.card(protocolMemory).objectId)).toContain("active-memory");
    expect(stat(host, "life")).toBe(4);
  });
  it("keeps the original linked object for the Firewall sacrifice, until end of turn", () => {
    const { game, p, link, pay, keys, resolve } = programs({
      field: [cpuBot],
      hand: [protocolFirewall],
    });
    const host = p.card(cpuBot).objectId;
    p.activate(protocolFirewall, { targets: link(host), reservePayment: pay(2) });
    resolve();
    expect(keys(host)).not.toContain("spellshroud");
    p.activateAbility(protocolFirewall, `${protocolFirewall.canonicalId}-a3`);
    expect(p.card(protocolFirewall, { zone: "graveyard" })).toBeDefined();
    resolve();
    expect(keys(host)).toContain("spellshroud");
    advanceToMain(game, "player-two");
    expect(keys(host)).not.toContain("spellshroud");
  });
  it("rests and prevents waking the opposing ally, including in its wake phase", () => {
    const { game, p, q, link, pay, stat, resolve } = programs(
      { hand: [protocolFreeze] },
      { enemy: { field: [cpuBot] } },
    );
    const host = q.card(cpuBot).objectId;
    p.activate(protocolFreeze, { targets: link(host), reservePayment: pay(2) });
    resolve();
    expect(stat(host, "life")).toBe(7);
    expect(game.state.objects[host]?.states.has("rested")).toBe(true);
    advanceToMain(game, q.id);
    expect(game.state.objects[host]?.states.has("rested")).toBe(true);
  });
  for (const count of [0, 1, 2, 3]) {
    it(`reduces Rocketflare Drone's once-per-turn cost for ${count} Programs on that drone only`, () => {
      const { game, p, q, link, pay, resolve } = programs({
        field: [rocketflareDrone, cpuBot],
        hand: Array.from({ length: count + 1 }, () => protocolVigor),
      });
      const host = p.card(rocketflareDrone).objectId;
      const attachments = p.cards(protocolVigor);
      for (const [i, card] of attachments.entries()) {
        p.activate(card, { targets: link(i === 0 ? p.card(cpuBot).objectId : host) });
        resolve();
      }
      const target = q.card(spiritOfFire).objectId;
      const use = (n: number) =>
        p.activateAbility(rocketflareDrone, `${rocketflareDrone.canonicalId}-a1`, {
          targets: { "target-1": [target] },
          reservePayment: pay(n),
        });
      const cost = Math.max(2 - count, 0);
      if (cost > 0) expect(() => use(cost - 1)).toThrow();
      use(cost);
      resolve();
      expect(game.markedDamage(target)).toBe(1);
      expect(() => use(cost)).toThrow();
    });
  }
  it("summons a copy of the specific linked ally without copying the link", () => {
    const { game, p, link, pay, resolve } = programs({
      field: [rocketflareDrone, cpuBot],
      hand: [protocolDuplication],
    });
    const host = p.card(rocketflareDrone).objectId;
    p.activate(protocolDuplication, { targets: link(host), reservePayment: pay(3) });
    resolve();
    const drones = p.cards(rocketflareDrone, { zone: "field" });
    expect(drones).toHaveLength(2);
    const copy = drones.find((c) => c.objectId !== host)!;
    expect(game.state.objects[copy.objectId]?.isToken).toBe(true);
    expect(game.state.objects[p.card(protocolDuplication).objectId]?.hostId).toBe(host);
  });
  it("sacrifices Selfdestruct after the ally dies and resolves the granted trigger", () => {
    const { game, p, q, champion, link, pay, resolve } = programs({
      field: [rocketflareDrone],
      hand: [protocolSelfdestruct],
    });
    const host = p.card(rocketflareDrone).objectId;
    p.activate(protocolSelfdestruct, { targets: link(host), reservePayment: pay(2) });
    resolve();
    p.activateAbility(protocolSelfdestruct, `${protocolSelfdestruct.canonicalId}-a4`, {
      reservePayment: pay(2),
      costPaymentOrders: [{ path: [], order: [0, 1] }],
    });
    resolve();
    expect(p.card(rocketflareDrone, { zone: "graveyard" })).toBeDefined();
    expect(p.card(protocolSelfdestruct, { zone: "graveyard" })).toBeDefined();
    expect(game.markedDamage(p.card(champion).objectId)).toBe(4);
    expect(game.markedDamage(q.card(spiritOfFire).objectId)).toBe(4);
  });
});

describe("Program combat and duration", () => {
  it("Upgrade adds one buff to the linked ally at its controller's next recollection", () => {
    const { game, p, link, pay, resolve } = programs({
      hand: [protocolUpgrade],
      field: [cpuBot, rocketflareDrone],
    });
    const host = p.card(cpuBot).objectId,
      other = p.card(rocketflareDrone).objectId;
    p.activate(protocolUpgrade, { targets: link(host), reservePayment: pay(2) });
    resolve();
    advanceToMain(game, "player-two");
    expect(game.state.objects[host]?.counters.buff ?? 0).toBe(0);
    advanceToMain(game, p.id);
    expect(game.state.objects[host]?.counters.buff).toBe(1);
    expect(game.state.objects[other]?.counters.buff ?? 0).toBe(0);
  });
  it("Aggression gives +2 only to its linked ally's next attack this turn", () => {
    const { game, p, q, link, pay, stat, resolve } = programs({
      hand: [protocolAggression],
      field: [cpuBot, rocketflareDrone],
    });
    const host = p.card(cpuBot).objectId;
    p.activate(protocolAggression, { targets: link(host), reservePayment: pay(1) });
    resolve();
    expect(stat(host, "power")).toBe(2);
    const target = q.card(spiritOfFire);
    p.declareAttack(rocketflareDrone, target);
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(target.objectId)).toBe(1);
    p.declareAttack(cpuBot, target);
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(target.objectId)).toBe(5);
    advanceToMain(game, p.id, game.state.turn.number);
    p.declareAttack(cpuBot, target);
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(target.objectId)).toBe(7);
  });
  it("Overseer counts Programs linked to it and summons that many rested Servitors", () => {
    const { game, p, q, link, pay, resolve } = programs({
      hand: [protocolVigor, protocolMemory, protocolCloud],
      field: [progeneratorOverseer, cpuBot],
    });
    const host = p.card(progeneratorOverseer).objectId;
    p.activate(protocolVigor, { targets: link(host) });
    resolve();
    p.activate(protocolMemory, { targets: link(host), reservePayment: pay(2) });
    resolve();
    p.activate(protocolCloud, { targets: link(p.card(cpuBot).objectId), reservePayment: pay(2) });
    resolve();
    p.declareAttack(progeneratorOverseer, q.card(spiritOfFire));
    game.resolveCombatWithoutRetaliation();
    const tokens = p.cards(servitor, { zone: "field" });
    expect(tokens).toHaveLength(2);
    for (const token of tokens)
      expect(game.state.objects[token.objectId]?.states.has("rested")).toBe(true);
  });
  it("Awaken sacrifices one Powercell on the first attack only", () => {
    const { game, p, q, link, pay, resolve } = programs({
      hand: [protocolAwaken],
      field: [rocketflareDrone, powercell, powercell],
    });
    const host = p.card(rocketflareDrone).objectId;
    p.activate(protocolAwaken, { targets: link(host), reservePayment: pay(2) });
    resolve();
    const target = q.card(spiritOfFire);
    p.declareAttack(rocketflareDrone, target);
    advanceCombatToTrigger(game, `${protocolAwaken.canonicalId}-a4`);
    resolve();
    answerDecision(game, "resolve-optional-effect", true);
    answerDecision(game, "resolve-effect-choice", [p.cards(powercell)[0]!.objectId]);
    resolve();
    game.resolveCombatWithoutRetaliation();
    expect(game.state.objects[host]?.states.has("rested")).toBe(false);
    p.declareAttack(rocketflareDrone, target);
    game.resolveCombatWithoutRetaliation();
    expect(game.state.objects[host]?.states.has("rested")).toBe(true);
    expect(p.cards(powercell, { zone: "field" })).toHaveLength(1);
    expect(game.markedDamage(target.objectId)).toBe(4);
  });
  for (const attachment of [protocolProtection, protocolVigor]) {
    it(`uses ${attachment.slug} to distinguish repeated prevention from once each turn`, () => {
      const limited = attachment === protocolProtection;
      const ally = limited ? cpuBot : windshieldCrawler;
      const { game, p, pay, link, resolve } = programs({
        hand: [attachment, fireball, fireball],
        field: [ally],
      });
      const target = p.card(ally).objectId;
      p.activate(attachment, { targets: link(target), reservePayment: pay(limited ? 2 : 0) });
      resolve();
      for (let i = 0; i < 2; i++) {
        p.activate(p.cards(fireball, { zone: "hand" })[0]!, {
          targets: { "target-1": [target] },
          reservePayment: pay(4),
        });
        resolve();
        expect(game.state.objects[target]?.temporaryDamage).toBe(limited ? i : 0);
      }
    });
  }
  for (const ignore of [true, false]) {
    it(`blocks enemy damage prevention for the specific linked attacker only (Force=${ignore})`, () => {
      const { game, p, q, link, pay, resolve } = programs(
        { hand: [protocolForce, protocolVigor], field: [cpuBot] },
        { opposingTamer: true, enemy: { field: [windshieldCrawler] } },
      );
      const defender = q.card(windshieldCrawler);
      p.activate(protocolVigor, { targets: link(defender.objectId) });
      resolve();
      if (ignore) {
        p.activate(protocolForce, {
          targets: link(p.card(cpuBot).objectId),
          reservePayment: pay(2),
        });
        resolve();
      }
      p.declareAttack(cpuBot, defender);
      game.resolveCombatWithoutRetaliation();
      expect(game.state.objects[defender.objectId]?.temporaryDamage).toBe(ignore ? 1 : 0);
    });
  }
  it("Overheat grants an on-attack ability to all units, including both champions", () => {
    const { game, p, q, champion, link, pay, resolve } = programs({
      field: [cpuBot],
      hand: [protocolOverheat],
    });
    const host = p.card(cpuBot).objectId,
      enemy = q.card(spiritOfFire);
    p.activate(protocolOverheat, { targets: link(host), reservePayment: pay(3) });
    resolve();
    p.declareAttack(cpuBot, enemy);
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(enemy.objectId)).toBe(6);
    expect(game.markedDamage(p.card(champion).objectId)).toBe(2);
    expect(game.state.objects[host]?.temporaryDamage).toBe(2);
    expect(q.card(woodlandSquirrels, { zone: "graveyard" })).toBeDefined();
  });
  it("Immune grants both keywords, the extra life and the conditional floating memory", () => {
    const { p, link, pay, keys, stat, resolve } = programs({
      field: [cpuBot],
      hand: [protocolImmune],
    });
    const host = p.card(cpuBot).objectId;
    p.activate(protocolImmune, { targets: link(host), reservePayment: pay(2) });
    resolve();
    expect(keys(host)).toEqual(expect.arrayContaining(["spellshroud", "intercept"]));
    expect(stat(host, "life")).toBe(5);
    expect(keys(p.card(protocolImmune).objectId)).toContain("floating-memory");
  });
});
