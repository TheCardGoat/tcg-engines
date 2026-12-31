import { describe, expect, it } from "vite-plus/test";
import {
  activeResources,
  createMockPilot,
  createMockUnit,
  expectSuccess,
  expectFailure,
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { st13Qubeley001 } from "./001-qubeley.ts";

/** @behavioral-proof complete */
describe("Qubeley (ST13-001)", () => {
  describePlayLimits(st13Qubeley001, 7, 5);
  it("observes a friendly pairing once, then chooses a token and an enemy for a damage-only battle", () => {
    const first = createMockPilot({ cost: 0, level: 0 });
    const second = createMockPilot({ cost: 0, level: 0 });
    const engine = GundamTestEngine.create(
      {
        play: [st13Qubeley001, createMockUnit()],
        hand: [first, second],
        resourceArea: activeResources(2),
      },
      { play: [createMockUnit({ ap: 1, hp: 3 })] },
    );
    const p1 = engine.asPlayer(PLAYER_ONE);
    const p2 = engine.asPlayer(PLAYER_TWO);
    const [qubeley, ally] = p1.getCardsInZone("battleArea");
    const enemy = p2.getCardsInZone("battleArea")[0]!;
    const before = [...p1.getCardsInZone("battleArea"), ...p1.getHand()];
    expectSuccess(p1.assignPilot(first, ally!));
    expect(p1.getBoardView().pendingChoice).toMatchObject({ kind: "chooseOne" });
    expectSuccess(p1.resolveEffect({ chooseOneAnswers: { 0: 1 } }));
    const tokens = p1.getCardsInZone("battleArea").filter((id) => !before.includes(id));
    expect(tokens).toHaveLength(2);
    expectFailure(p1.assignPilot(second, tokens[0]!), "UNIT_CANNOT_PAIR_PILOT");
    expectSuccess(p1.assignPilot(second, qubeley!));
    expect(p1.getBoardView().pendingChoice).toBeUndefined();
    expectSuccess(p1.activateAbility(qubeley!, 0));
    expect(p1.getBoardView().pendingChoice).toMatchObject({
      kind: "targetSelection",
      legalTargetIds: tokens,
    });
    expectSuccess(p1.resolveEffect({ targets: [tokens[1]!] }));
    expect(p1.getBoardView().pendingChoice).toMatchObject({
      kind: "targetSelection",
      legalTargetIds: [enemy],
    });
    expectSuccess(p1.resolveEffect({ targets: [enemy] }));
    expect(p2.getDamage(enemy)).toBe(2);
    expect(p1.getDamage(tokens[1]!)).toBe(1);
    expect(p1.isExhausted(tokens[1]!)).toBe(false);
    expect(p1.getDamage(qubeley!)).toBe(0);
    expect(p1.getCardsInZone("resourceArea").filter((id) => p1.isExhausted(id))).toHaveLength(1);
    expectFailure(p1.activateAbility(qubeley!, 0), "ABILITY_LIMIT_REACHED");
  });

  it("can deploy just one token on Qubeley's own pairing", () => {
    const pilot = createMockPilot({ cost: 0, level: 0 });
    const p1 = GundamTestEngine.create({ play: [st13Qubeley001], hand: [pilot] }).asPlayer(
      PLAYER_ONE,
    );
    const before = [...p1.getCardsInZone("battleArea"), ...p1.getHand()];
    expectSuccess(p1.assignPilot(pilot, p1.getCardsInZone("battleArea")[0]!));
    expectSuccess(p1.resolveEffect({ chooseOneAnswers: { 0: 0 } }));
    expect(p1.getCardsInZone("battleArea").filter((id) => !before.includes(id))).toHaveLength(1);
  });
});
