import { visibleNumbers } from "./visible-zone-test-helpers.ts";
import type { BaseCard, PilotCard, UnitCard, CommandCard } from "@tcg/gundam-types";
import { describe, expect, it } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  expectSuccess,
  expectFailure,
  createMockUnit,
} from "@tcg/gundam-engine";
import {
  expectPilotBurstAddsToHand,
  expectPilotBurstDeclineTrashes,
} from "./pilot-behavior-test-helpers.ts";

/** The level and cost come from the printed card independently of the definition.
 * These checks cover playing the source. Its effects need their own tests. */
export function describePlayLimits(
  card: UnitCard | PilotCard | BaseCard,
  level: number,
  cost: number,
) {
  const count = Math.max(level, cost);
  function fixture(active: number, rested = 0) {
    const host = createMockUnit({ name: "Friendly host" });
    const engine = GundamTestEngine.create({
      hand: [card],
      play: card.type === "pilot" ? [host] : [],
      resourceArea: [...activeResources(active), ...restedResources(rested)],
    });
    const player = engine.asPlayer(PLAYER_ONE);
    function unchanged() {
      expect(player.getCardZone(card)).toBe(`hand:${PLAYER_ONE}`);
      expect(player.getBoardView().pendingChoice).toBeUndefined();
      if (card.type === "pilot") expect(player.getPilotId(host)).toBeUndefined();
    }
    return { engine, player, host, unchanged };
  }
  function play({ player, host }: ReturnType<typeof fixture>) {
    switch (card.type) {
      case "pilot":
        return player.assignPilot(card, host);
      case "unit":
        return player.deployUnit(card);
      case "base":
        return player.deployBase(card);
    }
  }
  describe("Playing from hand", () => {
    if (level > 0)
      it(`requires level ${level}`, () => {
        const state = fixture(level - 1);
        expectFailure(play(state), "INSUFFICIENT_RESOURCE_LEVEL");
        state.unchanged();
      });
    if (cost > 0)
      it(`requires ${cost} active Resources at the printed level`, () => {
        const state = fixture(cost - 1, count - cost + 1);
        expectFailure(play(state), "INSUFFICIENT_RESOURCES");
        state.unchanged();
      });
    it("cannot enter play in the end phase Action Step", () => {
      const state = fixture(count);
      expectSuccess(state.player.passPhase());
      expectSuccess(state.engine.asPlayer(PLAYER_TWO).passActionStep());
      expectFailure(play(state), "WRONG_PHASE");
      state.unchanged();
    });
  });
}

export function describePilotBurst(card: PilotCard) {
  describe("【Burst】Add this card to your hand.", () => {
    it("takes the revealed Pilot into hand on acceptance", () => expectPilotBurstAddsToHand(card));
    it("moves the revealed Pilot to trash on refusal", () => expectPilotBurstDeclineTrashes(card));
  });
}

export function describeCommandBurst(card: CommandCard) {
  describe("【Burst】Add this card to your hand.", () => {
    it.each([true, false])("takes the revealed Command only on acceptance (%s)", (accept) => {
      const game = GundamTestEngine.create(
        { play: [createMockUnit({ ap: 1 })] },
        { shieldArea: [card] },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      expect(op.shieldCount()).toBe(1);
      expectSuccess(p.enterBattle(p.getCardsInZone("battleArea")[0]!, "direct"));
      expectSuccess(op.passBlock());
      expectSuccess(op.passBattleAction());
      expectSuccess(p.passBattleAction());
      expectSuccess(op.resolveEffect({ optionalAnswers: { [-1]: accept } }));
      expect(visibleNumbers(op, accept ? "hand" : "trash")).toEqual([card.cardNumber]);
      expect(op.getCardsInZone("shieldArea")).toHaveLength(0);
    });
  });
}

export function describeCommandLimits(
  card: CommandCard,
  level: number,
  cost: number,
  timing: "main" | "action" | "both",
) {
  function ready(active: number, rested: number, actionStep: boolean) {
    const engine = GundamTestEngine.create(
      {
        hand: [card],
        play: [createMockUnit({ hp: 4 })],
        resourceArea: [...activeResources(active), ...restedResources(rested)],
      },
      { play: [createMockUnit({ level: 2, hp: 3 })] },
    );
    const p = engine.asPlayer(PLAYER_ONE);
    if (actionStep) {
      expectSuccess(p.passPhase());
      expectSuccess(engine.asPlayer(PLAYER_TWO).passActionStep());
    }
    return p;
  }
  describe("Command limits", () => {
    const n = Math.max(cost, level);
    if (level > 0)
      it(`requires level ${level}`, () => {
        const p = ready(level - 1, 0, timing === "action");
        expectFailure(p.playCommand(card), "INSUFFICIENT_RESOURCE_LEVEL");
        expect(p.getCardZone(card)).toBe(`hand:${PLAYER_ONE}`);
      });
    if (cost > 0)
      it(`requires ${cost} active Resources`, () => {
        const p = ready(cost - 1, n - cost + 1, timing === "action");
        expectFailure(p.playCommand(card), "INSUFFICIENT_RESOURCES");
        expect(p.getCardZone(card)).toBe(`hand:${PLAYER_ONE}`);
      });
    if (timing !== "both")
      it(`rejects play outside ${timing} timing`, () => {
        const p = ready(n, 0, timing === "main");
        expectFailure(p.playCommand(card), "WRONG_TIMING");
        expect(p.getCardZone(card)).toBe(`hand:${PLAYER_ONE}`);
      });
  });
}

export function describePilotCommand(card: CommandCard, name: string, level: number, cost: number) {
  describe(`【Pilot】[${name}]`, () => {
    const count = Math.max(level, cost);
    const host = createMockUnit({ name: "Pilot host", linkCondition: "[" + name + "]" });
    function fixture() {
      const engine = GundamTestEngine.create(
        {
          play: [host],
          hand: [card],
          resourceArea: [...activeResources(cost), ...restedResources(count - cost)],
        },
        { play: [createMockUnit()] },
      );
      return { p1: engine.asPlayer(PLAYER_ONE), p2: engine.asPlayer(PLAYER_TWO) };
    }
    it("pairs as a Pilot and leaves the Command effect inactive", () => {
      const { p1 } = fixture();
      const id = p1.getHand()[0]!;
      expectSuccess(p1.playCommandAsPilot(card, host));
      expect(p1.getPilotId(host)).toBe(id);
      expect(p1.getCardZone(id)).toBe(`battleArea:${PLAYER_ONE}`);
      expect(p1.getBoardView().pendingChoice).toBeUndefined();
    });
    it("cannot pair from hand in the Action Step", () => {
      const { p1, p2 } = fixture();
      expectSuccess(p1.passPhase());
      expectSuccess(p2.passActionStep());
      expectFailure(p1.playCommandAsPilot(card, host), "WRONG_PHASE");
      expect(p1.getPilotId(host)).toBeUndefined();
    });
  });
}

/** A Link permits a newly deployed Unit to attack this turn. Test the
 * printed alias independently of the name at the top of the Pilot. */
export function describePilotAlias(card: PilotCard, alias: string) {
  describe(`This card's name is also treated as [${alias}].`, () => {
    function attack(name: string) {
      const host = createMockUnit({ ap: 2, hp: 3, cost: 0, level: 0, linkCondition: `[${name}]` });
      const game = GundamTestEngine.create(
        {
          hand: [host, card],
          resourceArea: activeResources(5),
        },
        { shieldArea: [createMockUnit()] },
      );
      const p = game.asPlayer(PLAYER_ONE);
      expectSuccess(p.deployUnit(host));
      expectSuccess(p.assignPilot(card, host));
      expect(p.getPilotId(host)).toBeDefined();
      return p.enterBattle(host, "direct");
    }
    it("links on the alternate name", () => {
      expectSuccess(attack(alias));
    });
    it("still links on the printed name", () => {
      expectSuccess(attack(card.name));
    });
    it("pairing without a matching name does not grant an immediate attack", () => {
      expectFailure(attack("Unrelated name"), "CANNOT_ATTACK");
    });
  });
}

/** Verify candidate discovery, payment and level independently for Q532/537. */
export function describePairingDiscount(
  card: PilotCard,
  level: number,
  eligible: () => UnitCard[],
  fullCost: () => UnitCard[],
) {
  it("only offers matching hosts without active Resources, and validates every choice", () => {
    const matches = eligible(),
      hostiles = fullCost();
    for (const [index] of matches.entries()) {
      const p = GundamTestEngine.create({
        play: [...matches, ...hostiles],
        hand: [card],
        resourceArea: restedResources(level),
      }).asPlayer(PLAYER_ONE);
      const ids = p.getCardsInZone("battleArea"),
        pilotId = p.getHand()[0]!;
      expect(p.getMoveProcedure("assignPilot", { pilotId })).toMatchObject([
        { kind: "selectTarget", role: "unit", candidateIds: ids.slice(0, matches.length) },
      ]);
      for (const id of ids.slice(matches.length))
        expectFailure(p.assignPilot(card, id), "INSUFFICIENT_RESOURCES");
      expectSuccess(p.assignPilot(card, ids[index]!));
      expect(p.getPilotId(ids[index]!)).toBe(pilotId);
    }
  });
  it("does not reduce the Pilot level for matching Units", () => {
    const host = eligible()[0]!;
    const p = GundamTestEngine.create({
      play: [host],
      hand: [card],
      resourceArea: activeResources(level - 1),
    }).asPlayer(PLAYER_ONE);
    expectFailure(p.assignPilot(card, host), "INSUFFICIENT_RESOURCE_LEVEL");
    expect(p.getHand()).toHaveLength(1);
  });
  it("spends exactly one Resource on an ordinary host and zero on an eligible one", () => {
    for (const [host, pays] of [
      [eligible()[0]!, false],
      [fullCost()[0]!, true],
    ] as const) {
      const p = GundamTestEngine.create({
        play: [host],
        hand: [card],
        resourceArea: [...activeResources(1), ...restedResources(level - 1)],
      }).asPlayer(PLAYER_ONE);
      const resource = p.getCardsInZone("resourceArea")[0]!;
      expectSuccess(p.assignPilot(card, host));
      expect(p.isExhausted(resource)).toBe(pays);
    }
  });
}
