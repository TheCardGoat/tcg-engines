import { it, expect } from "vitest";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { passEffectsStack, advanceToMain, answerDecision } from "./testing/decisions.ts";
import { cardScenario, copies, resumeScenario } from "./testing/card-scenario.ts";
import { lineageTestChampion } from "./testing/champion-lineage.ts";
import {
  platedBullet,
  blitzMage,
  cooktechMixer,
  crystalOfEmpowerment,
  giantTortoise,
  plasmatechBlaster,
  torchlockDrone,
  tortHuntersPartner,
  veltechDeadeye,
  veltechTechnician,
} from "./testing/review-set.ts";

for (const use of ["yes", "no", "wrong-class"]) {
  it(`Deadeye borrows just a qualifying VelTech Gun from memory, ${use}`, () => {
    const { game, p, object, activateFor } = cardScenario(veltechDeadeye, {
      matching: use !== "wrong-class",
      reserve: 4,
      zones: {
        hand: [veltechDeadeye],
        memory: [plasmatechBlaster, cooktechMixer],
        field: [blitzMage],
        "main-deck": copies(6),
      },
      opponent: { "main-deck": copies(6) },
    });
    const gun = p.card(plasmatechBlaster);
    activateFor(veltechDeadeye, 3);
    passEffectsStack(game);
    if (use !== "wrong-class") {
      expect(() =>
        answerDecision(game, "resolve-effect-choice", [p.card(cooktechMixer).objectId]),
      ).toThrow();
      answerDecision(game, "resolve-effect-choice", use === "yes" ? [gun.objectId] : []);
      passEffectsStack(game);
    }
    if (use === "yes") {
      const host = p.card(veltechDeadeye);
      answerDecision(game, "resolve-effect-choice", [host.objectId]);
      passEffectsStack(game);
      expect(object(gun).hostId).toBe(host.objectId);
      expect(object(gun).zone).toBe("field");
    }
    const saved = resumeScenario(game);
    advanceToMain(saved.game, saved.q.id);
    expect(saved.object(gun).zone).toBe("memory");
    expect(saved.object(gun).hostId).toBeUndefined();
  });
}

for (const branch of ["decline", "empty", "accept"]) {
  it(`Technician separately decides to pay and put a VelTech item onto the field, ${branch}`, () => {
    const { game, p, object, activateFor, pay } = cardScenario(veltechTechnician, {
      reserve: 5,
      zones: {
        hand: [veltechTechnician],
        graveyard: [cooktechMixer, blitzMage],
      },
    });
    const item = p.card(cooktechMixer);
    activateFor(veltechTechnician, 1);
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", branch !== "decline");
    passEffectsStack(game);
    if (branch !== "decline") {
      expect(() =>
        answerDecision(game, "resolve-effect-payment", { reservePayment: pay(1) }),
      ).toThrow();
      answerDecision(game, "resolve-effect-payment", { reservePayment: pay(2) });
      passEffectsStack(game);
      expect(() =>
        answerDecision(game, "resolve-effect-choice", [p.card(blitzMage).objectId]),
      ).toThrow();
      answerDecision(game, "resolve-effect-choice", branch === "empty" ? [] : [item.objectId]);
      passEffectsStack(game);
    }
    expect(p.zone("memory")).toHaveLength(branch === "decline" ? 1 : 3);
    expect(object(item).zone).toBe(branch === "accept" ? "field" : "graveyard");
  });
}

it("Torchlock Drone alternates a temporary stealth grant with damage to both champions", () => {
  const { p, q, game, object } = cardScenario(torchlockDrone, {
    zones: { field: [torchlockDrone], "main-deck": copies(8) },
    opponent: { "main-deck": copies(8) },
  });
  const drone = p.card(torchlockDrone);
  const stealth = () =>
    grandArchiveObjectActiveKeywords(game.program, game.state, object(drone)).some(
      (k) => k.name === "stealth",
    );
  advanceToMain(game, q.id);
  expect(object(drone).counters.buff).toBe(1);
  expect(stealth()).toBe(true);
  advanceToMain(game, p.id);
  expect(stealth()).toBe(false);
  advanceToMain(game, q.id);
  expect(object(drone).counters.buff).toBe(2);
  expect(stealth()).toBe(false);
  for (const player of [p, q]) expect(object(player.zone("field")[0]!).damage).toBe(2);
});

it("Torchlock Drone leaves its cascade at the first page when the opponent leveled up", () => {
  const one = lineageTestChampion("Caster", 1);
  const { p, q, game, object } = cardScenario(torchlockDrone, {
    zones: { field: [torchlockDrone], "main-deck": copies(8) },
    opponentChampion: lineageTestChampion("Caster", 0),
    opponent: { "material-deck": [one], memory: copies(2), "main-deck": copies(8) },
  });
  const drone = p.card(torchlockDrone);
  for (let i = 0; i < 80; i++) {
    const wait = game.waitState();
    if (wait.kind === "materialization-choice" && wait.playerId === q.id) break;
    if (wait.kind !== "opportunity") throw new Error(wait.kind);
    game.player(wait.playerId).pass();
  }
  q.materialize(one);
  passEffectsStack(game);
  advanceToMain(game, q.id);
  expect(object(drone).counters.buff ?? 0).toBe(0);
  advanceToMain(game, q.id, game.state.turn.number);
  expect(object(drone).counters.buff).toBe(1);
  expect(
    grandArchiveObjectActiveKeywords(game.program, game.state, object(drone)).some(
      (k) => k.name === "stealth",
    ),
  ).toBe(true);
});

for (const name of ["Diana", "Lorraine"]) {
  for (const fewer of [true, false]) {
    it(`Tort activates from the material deck only with the right lineage and opposing deck size, ${name}, fewer=${fewer}`, () => {
      const { p, game, object, pay } = cardScenario(tortHuntersPartner, {
        name,
        reserve: 3,
        zones: { "material-deck": [tortHuntersPartner] },
        opponent: { "material-deck": fewer ? [] : [crystalOfEmpowerment] },
      });
      const gun = p.card(tortHuntersPartner);
      const before = game.state;
      const allowed = name === "Diana" && fewer;
      expect(() => p.activate(gun, { reservePayment: pay(1) })).toThrow();
      expect(game.state).toEqual(before);
      const offered = p
        .legalCommands()
        .some(({ command: c }) => c.move === "activate-card" && c.cardId === gun.objectId);
      if (allowed) {
        p.activate(gun, { reservePayment: pay(2) });
        passEffectsStack(game);
        expect(object(gun).zone).toBe("field");
        expect(p.zone("memory")).toHaveLength(2);
      } else expect(() => p.activate(gun, { reservePayment: pay(2) })).toThrow();
      expect(offered).toBe(allowed);
    });
  }
}
for (const influence of [5, 6]) {
  for (const champion of [true, false]) {
    it(`Tort draws by defender type at influence five or less, influence=${influence}, champion=${champion}`, () => {
      const { p, q, game } = cardScenario(tortHuntersPartner, {
        name: "Diana",
        reserve: influence,
        zones: { field: [tortHuntersPartner, platedBullet], "main-deck": copies(5) },
        opponent: { field: [giantTortoise] },
      });
      const hero = p.zone("field")[0]!,
        gun = p.card(tortHuntersPartner);
      const defender = champion ? q.zone("field")[0]! : q.card(giantTortoise);
      expect(() => p.declareAttack(hero, defender, { weaponIds: [gun.objectId] })).toThrow();
      p.activateAbility(platedBullet, "l75tlzsmw3-a2", {
        targets: { "target-weapon": [gun.objectId] },
      });
      passEffectsStack(game);
      p.declareAttack(hero, defender, { weaponIds: [gun.objectId] });
      game.resolveCombatWithoutRetaliation();
      passEffectsStack(game);
      expect(p.zone("hand")).toHaveLength(influence + (influence === 5 ? (champion ? 2 : 1) : 0));
    });
  }
}
