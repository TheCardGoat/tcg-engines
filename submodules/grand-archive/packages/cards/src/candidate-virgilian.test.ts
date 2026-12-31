import { describe, it, expect } from "vitest";
import {
  GrandArchiveTestEngine,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/testing";
import { reclaim } from "./cards/DOA/actions/reclaim.ts";
import { resolveEntryTop } from "./testing/imbued-entry.ts";
import { programs, fillers } from "./testing/programs.ts";
import { answerDecision, passEffectsStack } from "./testing/decisions.ts";
import { spiritOfFire } from "./cards/DOA/champions/spirit-of-fire.ts";
import { woodlandSquirrels } from "./cards/DOA/allies/woodland-squirrels.ts";
import {
  virgilianPrime,
  protocolMemory,
  protocolVigor,
  protocolScale,
  protocolUpgrade,
  protocolProtection,
  protocolFirewall,
  cpuBot,
} from "./testing/review-set.ts";

function enter() {
  const fixture = programs(
    {
      field: [cpuBot],
      hand: [virgilianPrime, protocolVigor, protocolMemory, protocolScale, ...fillers(7)],
      memory: [protocolProtection],
      graveyard: [protocolUpgrade],
    },
    { enemy: { graveyard: [protocolFirewall] } },
  );
  const { game, p, link, pay, resolve } = fixture;
  const old = p.card(cpuBot).objectId;
  p.activate(protocolMemory, { targets: link(old), reservePayment: pay(2) });
  resolve();
  p.activate(protocolVigor, { targets: link(old) });
  resolve();
  const attached = p.card(protocolMemory).objectId,
    other = p.card(protocolVigor).objectId;
  const before = game.state.objects[attached]!;
  p.activate(virgilianPrime, { reservePayment: pay(12) });
  resolve();
  const prime = p.card(virgilianPrime, { zone: "field" }).objectId;
  return { ...fixture, before, prime, old, attached, other };
}

describe("Virgilian Prime", () => {
  it("does not divert a specified Link to a different Automaton after Reclaim removes Prime", () => {
    const { p, game, link, pay, resolve } = programs({
      field: [cpuBot],
      hand: [virgilianPrime, protocolMemory, protocolVigor, reclaim, ...fillers(5)],
    });
    const old = p.card(cpuBot).objectId;
    p.activate(protocolVigor, { targets: link(old) });
    resolve();
    const attached = p.card(protocolVigor).objectId,
      fromHand = p.card(protocolMemory).objectId;
    p.activate(virgilianPrime, { reservePayment: pay(12) });
    resolveEntryTop(game);
    const prime = p.card(virgilianPrime, { zone: "field" }).objectId;
    p.activate(reclaim, { targets: { "target-1": [prime] }, reservePayment: pay(2) });
    resolve();
    expect(game.state.objects[prime]?.zone).toBe("hand");
    const start = game.state.eventHistory.length;
    answerDecision(game, "resolve-effect-choice", [attached]);
    answerDecision(game, "resolve-effect-choice", [fromHand]);
    resolve();
    expect(game.state.decision).toBeNull();
    expect(game.state.objects[attached]?.hostId).toBe(old);
    const moves = game.state.eventHistory
      .slice(start)
      .filter((event) => event.type === "object-moved" && event.objectId === fromHand);
    expect(moves).toMatchObject([
      { from: "hand", to: "field" },
      { from: "field", to: "graveyard", cause: { kind: "rule", rule: "broken-link-sacrifice" } },
    ]);
    expect(game.state.objects[fromHand]?.zone).toBe("graveyard");
  });
  it("may decline both groups without breaking any current link", () => {
    const { p, game, old, attached, other, resolve, stat, prime } = enter();
    answerDecision(game, "resolve-effect-choice", []);
    answerDecision(game, "resolve-effect-choice", []);
    resolve();
    expect(game.state.decision).toBeNull();
    expect(game.state.objects[attached]?.hostId).toBe(old);
    expect(game.state.objects[other]?.hostId).toBe(old);
    expect(stat(prime, "life")).toBe(5);
    expect(p.card(protocolProtection, { zone: "memory" })).toBeDefined();
  });
  it("re-links a field Program without moving it and then admits the controller's other three zones", () => {
    const { p, q, game, prime, old, attached, before, other, resolve, stat } = enter();
    const hand = p.card(protocolScale, { zone: "hand" }).objectId;
    const memory = p.card(protocolProtection, { zone: "memory" }).objectId;
    const grave = p.card(protocolUpgrade, { zone: "graveyard" }).objectId;
    expect(() => answerDecision(game, "resolve-effect-choice", [hand])).toThrow();
    expect(() => answerDecision(game, "resolve-effect-choice", [old])).toThrow();
    expect(stat(old, "life")).toBe(4);
    answerDecision(game, "resolve-effect-choice", [attached]);
    expect(game.state.objects[attached]).toMatchObject({
      hostId: prime,
      zone: "field",
      incarnation: before.incarnation,
    });
    expect(game.state.objects[other]?.hostId).toBe(old);
    expect(stat(old, "life")).toBe(3);
    expect(stat(prime, "life")).toBe(6);
    expect(() =>
      answerDecision(game, "resolve-effect-choice", [q.card(protocolFirewall).objectId]),
    ).toThrow();
    expect(() =>
      answerDecision(game, "resolve-effect-choice", [
        p.cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId,
      ]),
    ).toThrow();
    expect(() => answerDecision(game, "resolve-effect-choice", [attached])).toThrow();
    const saved = JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state)));
    const branch = GrandArchiveTestEngine.fromState(
      game.program,
      restoreGrandArchiveMatchSnapshot(game.program, saved),
    );
    const choice = [memory, hand, grave];
    answerDecision(game, "resolve-effect-choice", choice);
    resolve();
    answerDecision(branch, "resolve-effect-choice", choice);
    passEffectsStack(branch);
    expect(serializeGrandArchiveMatchSnapshot(branch.state)).toEqual(
      serializeGrandArchiveMatchSnapshot(game.state),
    );
    expect(game.state.decision).toBeNull();
    for (const id of choice)
      expect(game.state.objects[id]).toMatchObject({ hostId: prime, zone: "field" });
  });
  it("deals five only after paying two and sacrificing a Program linked to this specific ally", () => {
    const { p, q, game, prime, attached, other, resolve, stat, pay } = enter();
    answerDecision(game, "resolve-effect-choice", [attached]);
    answerDecision(game, "resolve-effect-choice", []);
    resolve();
    const target = q.card(spiritOfFire).objectId;
    const use = (id: typeof attached, n: number) =>
      p.activateAbility(virgilianPrime, `${virgilianPrime.canonicalId}-a3`, {
        targets: { "target-1": [target] },
        costSelections: [[id]],
        reservePayment: pay(n),
      });
    expect(() => use(other, 2)).toThrow();
    expect(() => use(attached, 1)).toThrow();
    expect(stat(prime, "life")).toBe(6);
    use(attached, 2);
    expect(p.card(protocolMemory, { zone: "graveyard" })).toBeDefined();
    expect(stat(prime, "life")).toBe(5);
    expect(game.markedDamage(target)).toBe(0);
    resolve();
    expect(game.markedDamage(target)).toBe(5);
    expect(() => use(other, 2)).toThrow();
  });
});
