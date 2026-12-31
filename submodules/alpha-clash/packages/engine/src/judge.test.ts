import { describe, expect, it } from "vite-plus/test";
import { insight, insightTrap, powerGauntlet, skirmisher } from "@tcg/alpha-clash-cards";
import type { AcClashCard } from "@tcg/alpha-clash-types";
import { applyCommand } from "./commands.ts";
import { AC_JUDGE_COUNTERS, parseAcJudgeCommand, type AcJudgeCommand } from "./judge.ts";
import { oncePerTurnObjectKey } from "./state.ts";
import { createFixtureState, Spec } from "./testing/index.ts";
import type { MatchState, RuntimeCard } from "./types.ts";

const P1 = "player-one";
const P2 = "player-two";
const reusable: AcClashCard = {
  id: "judge-reusable",
  name: "Reusable ability",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 9,
  abilities: [
    {
      kind: "activated",
      text: "Once per turn: draw a card.",
      oncePerTurn: true,
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
};
function card(state: MatchState, definitionId: string, zone: string, owner = P1): RuntimeCard {
  const found = Object.values(state.cards).find(
    (c) => c.definitionId === definitionId && c.zone === zone && c.owner === owner,
  );
  if (!found) throw new Error("Missing fixture card");
  return found;
}
function edit(state: MatchState, command: AcJudgeCommand): MatchState {
  const result = applyCommand(state, command);
  expect(result.success, result.error).toBe(true);
  return result.state;
}
function reject(state: MatchState, command: AcJudgeCommand) {
  const before = structuredClone(state);
  const result = applyCommand(state, command);
  expect(result.success).toBe(false);
  expect(result.state).toBe(state);
  expect(state).toEqual(before);
}

describe("Alpha Clash judge moves", () => {
  it("sets either player's health without defeat or health-change effects", () => {
    const before = createFixtureState();
    const after = edit(before, {
      type: "manualSetHealth",
      playerId: P2,
      targetPlayerId: P1,
      amount: 0,
    });
    expect(after.players[P1].health).toBe(0);
    expect(after.players[P2].health).toBe(before.players[P2].health);
    expect(after.phase).toEqual(before.phase);
    expect(after.pendingTriggers).toEqual([]);
    expect(before.players[P1].health).toBe(30);
    expect(after.moveLog.at(-1)?.message).toContain("player-one health: 30 → 0");
    reject(before, { type: "manualSetHealth", playerId: P1, targetPlayerId: P1, amount: 31 });
    reject(before, { type: "manualSetHealth", playerId: P1, targetPlayerId: P1, amount: -1 });
  });

  it("keeps the two damage lifetimes separate and does not defeat a card", () => {
    const before = createFixtureState({
      playerOne: { clash: [{ card: skirmisher, clashDamage: 1, phaseDamage: 2 }] },
    });
    const id = card(before, skirmisher.id, "clash").instanceId;
    const clash = edit(before, {
      type: "manualSetDamage",
      playerId: P2,
      cardId: id,
      damageType: "clash",
      amount: 9,
    });
    expect(clash.cards[id]).toMatchObject({ clashDamage: 9, phaseDamage: 2, zone: "clash" });
    const phase = edit(clash, {
      type: "manualSetDamage",
      playerId: P1,
      cardId: id,
      damageType: "phase",
      amount: 0,
    });
    expect(phase.cards[id]).toMatchObject({ clashDamage: 9, phaseDamage: 0 });
    expect(phase.pendingDefeats).toEqual([]);
  });

  it.each(AC_JUDGE_COUNTERS)("sets %s counters directly", (counter) => {
    const before = createFixtureState({ playerOne: { clash: [skirmisher] } });
    const id = card(before, skirmisher.id, "clash").instanceId;
    const after = edit(before, {
      type: "manualSetCounter",
      playerId: P2,
      cardId: id,
      counter,
      amount: 4,
    });
    expect(after.cards[id].counters[counter]).toBe(4);
    expect(after.pendingTriggers).toEqual([]);
    expect(after.moveLog).toHaveLength(before.moveLog.length + 1);
  });

  it("readies and engages one card or all controlled cards without touching the opponent", () => {
    const before = createFixtureState({
      playerOne: { clash: [skirmisher], resource: [{ card: insightTrap, ready: false }] },
      playerTwo: { resource: [{ card: insightTrap, ready: false }] },
    });
    const id = card(before, skirmisher.id, "clash").instanceId;
    const engaged = edit(before, { type: "manualExertCard", playerId: P2, cardId: id });
    expect(engaged.cards[id].ready).toBe(false);
    const readied = edit(engaged, { type: "manualReadyCard", playerId: P1, cardId: id });
    expect(readied.cards[id].ready).toBe(true);
    const all = edit(engaged, { type: "manualReadyAll", playerId: P2, targetPlayerId: P1 });
    expect(
      Object.values(all.cards)
        .filter((c) => c.controller === P1 && c.zone === "resource")
        .every((c) => c.ready),
    ).toBe(true);
    expect(card(all, insightTrap.id, "resource", P2).ready).toBe(false);
  });

  it("moves existing cards, maintains ordering, and skips zone triggers and replacement effects", () => {
    const before = createFixtureState({
      playerOne: {
        clash: [{ card: skirmisher, clashDamage: 1, counters: { toxic: 2 } }],
        deck: [insight, insightTrap],
      },
    });
    const id = card(before, skirmisher.id, "clash").instanceId;
    before.cards[id].temporaryMods.push({ banishOnLeave: true, expires: "endOfTurn" });
    const discarded = edit(before, {
      type: "manualMoveCard",
      playerId: P2,
      cardId: id,
      targetZone: "oblivion",
    });
    expect(discarded.cards[id]).toMatchObject({
      zone: "oblivion",
      clashDamage: 0,
      phaseDamage: 0,
      counters: {},
      attachedTo: undefined,
    });
    expect(discarded.oblivionOrder[P1]).toEqual([id, ...before.oblivionOrder[P1]]);
    expect(discarded.pendingBanished).toEqual([]);
    expect(discarded.pendingTriggers).toEqual([]);
    const bottom = edit(discarded, {
      type: "manualMoveCard",
      playerId: P1,
      cardId: id,
      targetZone: "deck",
      position: "bottom",
    });
    expect(bottom.deckOrder[P1].at(-1)).toBe(id);
    expect(bottom.oblivionOrder[P1]).not.toContain(id);
    const top = edit(bottom, {
      type: "manualMoveCard",
      playerId: P1,
      cardId: id,
      targetZone: "deck",
      position: "top",
    });
    expect(top.deckOrder[P1][0]).toBe(id);
    expect(top.deckOrder[P1].filter((value) => value === id)).toHaveLength(1);
    const drawn = edit(top, { type: "manualDrawCard", playerId: P2, targetPlayerId: P1, count: 1 });
    expect(drawn.cards[id].zone).toBe("hand");
    expect(drawn.deckOrder[P1]).not.toContain(id);
    expect(drawn.moveLog.at(-1)?.message).not.toContain(skirmisher.name);
  });

  it("draws atomically and shuffles reproducibly without changing deck contents", () => {
    const before = createFixtureState({
      playerOne: { deck: [insight, insightTrap, skirmisher, powerGauntlet] },
    });
    reject(before, { type: "manualDrawCard", playerId: P1, targetPlayerId: P1, count: 5 });
    const shuffled = edit(before, { type: "manualShuffleDeck", playerId: P2, targetPlayerId: P1 });
    expect([...shuffled.deckOrder[P1]].sort()).toEqual([...before.deckOrder[P1]].sort());
    expect(
      edit(before, { type: "manualShuffleDeck", playerId: P2, targetPlayerId: P1 }).deckOrder[P1],
    ).toEqual(shuffled.deckOrder[P1]);
    expect(shuffled.moveLog.at(-1)?.message).not.toContain(insight.name);
  });

  it("sets card faces without publishing hidden identity", () => {
    const before = createFixtureState({
      playerOne: { accessory: [{ card: insightTrap, faceDown: true }] },
    });
    const id = card(before, insightTrap.id, "accessory").instanceId;
    const up = edit(before, {
      type: "manualSetCardFace",
      playerId: P2,
      cardId: id,
      faceDown: false,
    });
    expect(up.cards[id].faceDown).toBe(false);
    expect(up.cards[id].setOnTurn).toBeUndefined();
    expect(up.moveLog.at(-1)?.message).toContain("a hidden card");
    expect(up.moveLog.at(-1)?.message).not.toContain(insightTrap.name);
    const down = edit(up, { type: "manualSetCardFace", playerId: P1, cardId: id, faceDown: true });
    expect(down.cards[id]).toMatchObject({ faceDown: true, setOnTurn: before.turnNumber });
  });

  it("attaches and detaches without costs; moving a host or Weapon removes obsolete links", () => {
    const before = createFixtureState({
      playerOne: {
        clash: [skirmisher],
        accessory: [powerGauntlet],
        resource: [{ card: insightTrap, ready: false }],
      },
    });
    const weaponId = card(before, powerGauntlet.id, "accessory").instanceId;
    const targetId = card(before, skirmisher.id, "clash").instanceId;
    const attached = edit(before, { type: "manualAttachWeapon", playerId: P2, weaponId, targetId });
    expect(attached.cards[weaponId]).toMatchObject({ attachedTo: targetId, zone: "clash" });
    expect(card(attached, insightTrap.id, "resource").ready).toBe(false);
    const detached = edit(attached, { type: "manualDetachWeapon", playerId: P1, weaponId });
    expect(detached.cards[weaponId]).toMatchObject({ attachedTo: undefined, zone: "accessory" });
    const resource = edit(attached, {
      type: "manualMoveCard",
      playerId: P1,
      cardId: weaponId,
      targetZone: "resource",
    });
    expect(resource.cards[weaponId].attachedTo).toBeUndefined();
    const hostMoved = edit(attached, {
      type: "manualMoveCard",
      playerId: P1,
      cardId: targetId,
      targetZone: "hand",
    });
    expect(hostMoved.cards[weaponId]).toMatchObject({ attachedTo: undefined, zone: "accessory" });
    reject(attached, { type: "manualSetCardFace", playerId: P1, cardId: weaponId, faceDown: true });
  });

  it("sets Portal state explicitly without activating it", () => {
    const before = createFixtureState({
      playerOne: { resource: [{ card: insightTrap, ready: false }] },
    });
    const open = edit(before, { type: "manualSetPortal", playerId: P2, open: true });
    expect(open.portalOpen).toBe(true);
    expect(open.pendingTriggers).toEqual(before.pendingTriggers);
    expect(open.cards).toEqual(before.cards);
    expect(edit(open, { type: "manualSetPortal", playerId: P1, open: true }).portalOpen).toBe(true);
    expect(edit(open, { type: "manualSetPortal", playerId: P1, open: false }).portalOpen).toBe(
      false,
    );
  });

  it("resets only the selected printed use marker created by a native activation", () => {
    const game = Spec.fromFixture({ definitions: [reusable], playerOne: { clash: [reusable] } });
    game.playerOne.activate(reusable);
    const id = card(game.state, reusable.id, "clash").instanceId;
    const key = oncePerTurnObjectKey(game.state.cards[id], 0);
    expect(game.state.oncePerTurnUsed[key]).toBe(true);
    const after = edit(game.state, {
      type: "manualResetOncePerTurn",
      playerId: P2,
      cardId: id,
      abilityIndex: 0,
    });
    expect(after.oncePerTurnUsed[key]).toBeUndefined();
    expect(after.standby).toEqual(game.state.standby);
    reject(after, { type: "manualResetOncePerTurn", playerId: P1, cardId: id, abilityIndex: 8 });
  });

  it("rejects movement and face changes during a native Clash, while scalar repair keeps its continuation", () => {
    const game = Spec.fromFixture({ playerOne: { clash: [skirmisher] } });
    game.playerOne.attack(skirmisher, game.playerTwo.contender());
    const id = card(game.state, skirmisher.id, "clash").instanceId;
    reject(game.state, { type: "manualMoveCard", playerId: P2, cardId: id, targetZone: "hand" });
    reject(game.state, { type: "manualSetCardFace", playerId: P2, cardId: id, faceDown: true });
    const after = edit(game.state, {
      type: "manualSetHealth",
      playerId: P2,
      targetPlayerId: P1,
      amount: 29,
    });
    expect(after.clash).toEqual(game.state.clash);
    expect(after.responseWindow).toEqual(game.state.responseWindow);
  });

  it("rejects missing cards, illegal destinations, fractional values, and ended games without mutation", () => {
    const before = createFixtureState({ playerOne: { hand: [insight] } });
    const id = card(before, insight.id, "hand").instanceId;
    reject(before, { type: "manualMoveCard", playerId: P1, cardId: id, targetZone: "clash" });
    reject(before, {
      type: "manualMoveCard",
      playerId: P1,
      cardId: before.players[P1].contenderId,
      targetZone: "hand",
    });
    reject(before, {
      type: "manualSetDamage",
      playerId: P1,
      cardId: "missing",
      damageType: "clash",
      amount: 0,
    });
    reject(before, { type: "manualSetHealth", playerId: P1, targetPlayerId: P1, amount: 2.5 });
    const ended = applyCommand(before, { type: "concede", playerId: P2 }).state;
    reject(ended, { type: "manualSetPortal", playerId: P1, open: true });
    expect(() =>
      parseAcJudgeCommand("manualSetCounter", P1, { cardId: id, counter: "other", amount: 1 }),
    ).toThrow();
    expect(() =>
      parseAcJudgeCommand("manualSetHealth", P1, { targetPlayerId: P1, amount: "4" }),
    ).toThrow();
  });
});
