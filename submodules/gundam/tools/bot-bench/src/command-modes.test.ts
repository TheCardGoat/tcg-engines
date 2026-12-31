import {
  gd06Alphaciders114,
  st12TwoUnicorns015,
  st13Qubeley001,
  st11CharAznable011,
  gd06RestoreTheFrontLine103,
} from "@tcg/gundam-cards";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  asPlayerId,
  createMockUnit,
  createMockPilot,
  enumerateAvailableMovesDetailed,
  enumerateGundamBotCandidates,
  expectSuccess,
  greedyLegalStrategy,
  takeAutomatedActionWithFallback,
  valueRankedStrategy,
} from "@tcg/gundam-engine";
import { describe, expect, it } from "vite-plus/test";

for (const strategy of [greedyLegalStrategy, valueRankedStrategy]) {
  describe(`pending effect choices (${strategy.name})`, () => {
    function step(engine: GundamTestEngine) {
      return takeAutomatedActionWithFallback(
        engine.runtime,
        asPlayerId(PLAYER_ONE),
        strategy,
        engine.runtime.getStaticResources(),
      );
    }
    function resolveWithBot(engine: GundamTestEngine) {
      const player = engine.asPlayer(PLAYER_ONE);
      expect(player.getBoardView().pendingChoice).toMatchObject({
        kind: "chooseOne",
        options: [{ index: 1 }],
      });
      expect(step(engine)).toMatchObject({
        outcome: "candidate-succeeded",
        selectedCandidate: { family: "resolveEffect", chooseOneAnswers: { 0: 1 } },
      });
      expect(player.getBoardView().pendingChoice?.kind).toBe("targetSelection");
      expect(step(engine).outcome).toBe("candidate-succeeded");
      expect(player.getBoardView().pendingChoice).toBeUndefined();
    }

    it("orders the Qubeley and Char triggers before choosing the Bit / Funnel count", () => {
      const engine = GundamTestEngine.create(
        {
          hand: [st11CharAznable011],
          play: [st13Qubeley001],
          resourceArea: activeResources(5),
        },
        {},
      );
      const player = engine.asPlayer(PLAYER_ONE);
      const [unit] = player.getCardsInZone("battleArea");
      expectSuccess(player.assignPilot(st11CharAznable011, unit!));
      const prompt = player.getBoardView().pendingChoice;
      if (prompt?.kind !== "ordering") throw new Error("Missing pairing triggers");
      const candidates = enumerateGundamBotCandidates(
        engine.runtime.getState(),
        asPlayerId(PLAYER_ONE),
        engine.runtime.getStaticResources(),
        { moveNameFilter: ["resolveEffect"] },
      );
      expect(candidates).toEqual(
        prompt.candidateEffectIds.map((pendingEffectId) => ({
          family: "resolveEffect",
          pendingEffectId,
        })),
      );
      expect(step(engine)).toMatchObject({
        outcome: "candidate-succeeded",
        selectedCandidate: { family: "resolveEffect", pendingEffectId: prompt.effectId },
      });
      expect(player.getBoardView().pendingChoice?.kind).toBe("chooseOne");
      expect(step(engine).outcome).toBe("candidate-succeeded");
      expect(player.getBoardView().pendingChoice).toBeUndefined();
      expect(player.getCardsInZone("battleArea").some((id) => id.startsWith("token_bit_"))).toBe(
        true,
      );
    });

    it("resolves Two Unicorns against the friendly unit and a level five enemy", () => {
      const engine = GundamTestEngine.create(
        {
          hand: [st12TwoUnicorns015],
          play: [createMockUnit({ level: 1, hp: 4 })],
          resourceArea: activeResources(4),
        },
        { play: [createMockUnit({ level: 5, hp: 4 })] },
      );
      const player = engine.asPlayer(PLAYER_ONE);
      const opponent = engine.asPlayer(PLAYER_TWO);
      const [ally] = player.getCardsInZone("battleArea");
      const [enemy] = opponent.getCardsInZone("battleArea");
      expectSuccess(player.passPhase());
      expectSuccess(opponent.passActionStep());
      expectSuccess(player.playCommand(st12TwoUnicorns015));

      resolveWithBot(engine);

      expect(player.getDamage(ally!)).toBe(2);
      expect(opponent.getDamage(enemy!)).toBe(2);
    });

    it("resolves Alphaciders without a friendly Alphacide and destroys the level two enemy", () => {
      const enemy = createMockUnit({ level: 3, hp: 7 });
      const engine = GundamTestEngine.create(
        {
          hand: [gd06Alphaciders114],
          play: [createMockUnit({ ap: 2, hp: 7, traits: ["academy"] })],
          resourceArea: activeResources(4),
        },
        { play: [{ card: enemy, exhausted: true }, createMockUnit({ level: 2 })] },
      );
      const player = engine.asPlayer(PLAYER_ONE);
      const opponent = engine.asPlayer(PLAYER_TWO);
      const [attacker] = player.getCardsInZone("battleArea");
      const [defender, target] = opponent.getCardsInZone("battleArea");
      expectSuccess(player.enterBattle(attacker!, defender!));
      expectSuccess(opponent.passBlock());
      expectSuccess(opponent.passBattleAction());
      expectSuccess(player.playCommand(gd06Alphaciders114));

      resolveWithBot(engine);

      expect(opponent.getCardZone(target!)).toBe(`trash:${PLAYER_TWO}`);
      expect(opponent.getCardsInZone("battleArea")).toEqual([defender]);
    });
  });
}

for (const withAlly of [true, false]) {
  it(`excludes Bit / Funnel from Command-as-Pilot targets (legal ally: ${withAlly})`, () => {
    const pilot = createMockPilot({ cost: 0, level: 0 });
    const engine = GundamTestEngine.create(
      {
        play: withAlly ? [st13Qubeley001, createMockUnit()] : [st13Qubeley001],
        hand: [pilot, gd06RestoreTheFrontLine103],
        resourceArea: activeResources(5),
      },
      {},
    );
    const player = engine.asPlayer(PLAYER_ONE);
    const [qubeley, ally] = player.getCardsInZone("battleArea");
    expectSuccess(player.assignPilot(pilot, qubeley!));
    expectSuccess(player.resolveEffect({ chooseOneAnswers: { 0: 1 } }));
    expect(
      player.getCardsInZone("battleArea").filter((id) => id.startsWith("token_bit_")),
    ).toHaveLength(2);
    const candidates = enumerateGundamBotCandidates(
      engine.runtime.getState(),
      asPlayerId(PLAYER_ONE),
      engine.runtime.getStaticResources(),
      { moveNameFilter: ["playCommandAsPilot"] },
    );
    const moves = enumerateAvailableMovesDetailed(
      engine.runtime.getState(),
      asPlayerId(PLAYER_ONE),
      engine.runtime.getStaticResources(),
    );
    expect(moves.some((move) => move.moveName === "playCommandAsPilot")).toBe(withAlly);
    if (withAlly) {
      expect(candidates).toEqual([
        expect.objectContaining({ family: "playCommandAsPilot", unitId: ally }),
      ]);
      expectSuccess(player.playCommandAsPilot(gd06RestoreTheFrontLine103, ally!));
    } else {
      expect(candidates).toEqual([]);
    }
  });
}
