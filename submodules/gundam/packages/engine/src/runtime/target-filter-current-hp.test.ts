import { describe, expect, it } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  createMockUnit,
  createMockPilot,
  createMockCommand,
  expectFailure,
  expectSuccess,
} from "../index.ts";

describe("Q96 — HP includes modifiers and subtracts damage", () => {
  it("compares enemy HP with the damaged paired Unit's current HP", () => {
    const host = createMockUnit({ hp: 5 });
    const pilot = createMockPilot({
      level: 0,
      cost: 0,
      hpBonus: 1,
      effects: [
        {
          type: "triggered",
          activation: { timing: ["whenPaired"] },
          sourceText:
            "When paired, choose 1 enemy Unit with HP equal to or less than this Unit. Rest it.",
          directives: [
            {
              action: {
                action: "rest",
                target: {
                  owner: "opponent",
                  cardType: "unit",
                  count: 1,
                  attributeFilters: [
                    { attribute: "hp", comparison: "lte", value: { ref: "source", stat: "hp" } },
                  ],
                },
              },
            },
          ],
        },
      ],
    });
    const game = GundamTestEngine.create(
      { play: [{ card: host, damage: 2 }], hand: [pilot] },
      {
        play: [
          { card: createMockUnit({ hp: 7 }), damage: 3 },
          createMockUnit({ hp: 5 }),
          createMockUnit({ hp: 4 }),
        ],
      },
    );
    const p = game.asPlayer(PLAYER_ONE),
      op = game.asPlayer(PLAYER_TWO);
    const [equal, higher, exact] = op.getCardsInZone("battleArea");
    expectSuccess(p.assignPilot(pilot, host));
    expect(p.getBoardView().pendingChoice).toMatchObject({
      kind: "targetSelection",
      legalTargetIds: [equal, exact],
    });
    expectFailure(p.resolveEffect({ targets: [higher!] }), "ILLEGAL_TARGET");
    expectSuccess(p.resolveEffect({ targets: [equal!] }));
    expect(op.isExhausted(equal!)).toBe(true);
    expect(p.getDamage(host)).toBe(2);
    expect(op.getDamage(equal!)).toBe(3);
  });
  it("selects only the highest current HP, retaining every tie", () => {
    const command = createMockCommand({
      level: 0,
      cost: 0,
      effects: [
        {
          type: "command",
          activation: { timing: ["main"] },
          sourceText: "Choose 1 enemy Unit with the highest HP. Rest it.",
          directives: [
            {
              action: {
                action: "rest",
                target: { owner: "opponent", cardType: "unit", count: 1, highest: "hp" },
              },
            },
          ],
        },
      ],
    });
    const game = GundamTestEngine.create(
      { hand: [command] },
      {
        play: [
          { card: createMockUnit({ hp: 8 }), damage: 4 },
          createMockUnit({ hp: 5 }),
          { card: createMockUnit({ hp: 6 }), damage: 1 },
        ],
      },
    );
    const p = game.asPlayer(PLAYER_ONE),
      op = game.asPlayer(PLAYER_TWO);
    const [low, high, tie] = op.getCardsInZone("battleArea");
    expectSuccess(p.playCommand(command));
    expect(p.getBoardView().pendingChoice).toMatchObject({
      kind: "targetSelection",
      legalTargetIds: [high, tie],
    });
    expectFailure(p.resolveEffect({ targets: [low!] }), "ILLEGAL_TARGET");
    expectSuccess(p.resolveEffect({ targets: [tie!] }));
    expect(op.isExhausted(tie!)).toBe(true);
  });
});
