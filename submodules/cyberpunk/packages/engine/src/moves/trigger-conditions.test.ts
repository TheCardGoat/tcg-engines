import { describe, expect, it } from "vite-plus/test";
import { createMockProgram, createMockUnit } from "../testing/card-mocks.ts";
import { CyberpunkTestEngine, P1 } from "../testing/test-engine.ts";

describe("trigger resolution conditions (CR 10.16.1.1)", () => {
  it("does not find a resolving Program through a general card selector", () => {
    const program = createMockProgram({
      abilities: [
        {
          kind: "triggered",
          trigger: { trigger: "play" },
          text: "Return a Program to hand",
          effects: [
            {
              effect: "moveCard",
              target: { selector: "card", controller: "friendly", cardTypes: ["program"] },
              destination: "hand",
            },
          ],
        },
      ],
    });
    const engine = CyberpunkTestEngine.createWithFixture({ hand: [program], eddies: 1 });
    engine.playCard(program, { as: P1 });
    expect(engine.getCardsInZone("hand", P1).map((card) => card.definitionId)).not.toContain(
      program.id,
    );
    expect(engine.getCardsInZone("trash", P1).map((card) => card.definitionId)).toContain(
      program.id,
    );
  });

  it("keeps an optional triggered effect pending when its target becomes available later", () => {
    const source = createMockUnit({
      name: "Source",
      hasSellTag: false,
      abilities: [
        {
          kind: "triggered",
          text: "Put a Unit on the field",
          trigger: { trigger: "attack" },
          effects: [
            {
              effect: "moveCard",
              target: {
                selector: "card",
                controller: "friendly",
                zones: ["hand"],
                cardTypes: ["unit"],
              },
              destination: "field",
            },
          ],
        },
        {
          kind: "triggered",
          text: "You may give another Unit power",
          trigger: { trigger: "attack" },
          bindings: [
            {
              id: "other",
              target: {
                selector: "card",
                controller: "friendly",
                zones: ["field"],
                cardTypes: ["unit"],
                excludeSelf: true,
                selection: { mode: "choose", min: 1, max: 1 },
              },
            },
          ],
          effects: [
            {
              effect: "modifyPower",
              target: { selector: "bound", id: "other" },
              value: 2,
              duration: "turn",
              optional: true,
            },
          ],
        },
      ],
    });
    const other = createMockUnit({ name: "New target", power: 1 });
    const engine = CyberpunkTestEngine.createWithFixture({
      field: [{ card: source, hasLag: false }],
      hand: [other],
    });
    engine.attackRival(source, { as: P1 });
    const pending = engine.getState().G.turnMetadata.pendingChoice;
    if (!pending || pending.type !== "chooseTrigger")
      throw new Error("Both effects must become pending");
    expect(pending.payload.options).toHaveLength(2);
    const first = pending.payload.options.find(
      (option) => option.abilityText === "Put a Unit on the field",
    );
    if (!first) throw new Error("Expected field effect");
    engine.executeMove("resolveTrigger", { args: { triggerId: first.triggerId } }, P1);
    const optional = engine.getState().G.turnMetadata.pendingChoice;
    if (!optional || optional.type !== "chooseTrigger")
      throw new Error("Expected optional trigger");
    engine.executeMove(
      "resolveTrigger",
      { args: { triggerId: optional.payload.options[0]!.triggerId } },
      P1,
    );
    // The only eligible target is selected automatically after the optional
    // trigger is accepted.
    expect(engine.getState().G.turnMetadata.pendingChoice).toBeUndefined();
    expect(engine.getCard(other, "field", P1).meta.powerModifier).toBe(0);
    const id = engine.findCardId(other, "field", P1);
    expect(
      engine
        .getState()
        .G.activeEffects.some((effect) => effect.targetCardId === id && effect.powerModifier === 2),
    ).toBe(true);
  });

  for (const placement of ["ability", "effect"] as const) {
    it(`checks the ${placement} condition when the pending effect resolves`, () => {
      const condition = {
        condition: "cardStat" as const,
        target: { selector: "self" as const },
        property: "power" as const,
        comparison: "gte" as const,
        value: 5,
      };
      const unit = createMockUnit({
        power: 3,
        abilities: [
          {
            kind: "triggered",
            text: "Increase power",
            trigger: { trigger: "attack" },
            effects: [
              { effect: "modifyPower", target: { selector: "self" }, value: 2, duration: "turn" },
            ],
          },
          {
            kind: "triggered",
            text: "Draw if power 5+",
            trigger: { trigger: "attack" },
            ...(placement === "ability" ? { conditions: [condition] } : {}),
            effects: [
              {
                effect: "draw",
                player: "friendly",
                amount: 1,
                ...(placement === "effect" ? { conditions: [condition] } : {}),
              },
            ],
          },
        ],
      });
      const drawn = createMockUnit({ name: "Drawn card" });
      const engine = CyberpunkTestEngine.createWithFixture(
        { field: [{ card: unit, spent: false, hasLag: false }], deck: [drawn] },
        undefined,
        { preserveDeckOrder: true },
      );
      engine.attackRival(unit, { as: P1 });
      const pending = engine.getState().G.turnMetadata.pendingChoice;
      if (!pending || pending.type !== "chooseTrigger")
        throw new Error("Both attack effects must become pending");
      expect(pending.payload.options).toHaveLength(2);
      const buff = pending.payload.options.find(
        (option) => option.abilityText === "Increase power",
      );
      if (!buff) throw new Error("Expected power increase");
      engine.executeMove("resolveTrigger", { args: { triggerId: buff.triggerId } }, P1);
      expect(engine.getCardsInZone("hand", P1).map((card) => card.definitionId)).toContain(
        drawn.id,
      );
    });

    it(`skips the ${placement} condition when it becomes false before resolution`, () => {
      const condition = {
        condition: "cardStat" as const,
        target: { selector: "self" as const },
        property: "power" as const,
        comparison: "gte" as const,
        value: 5,
      };
      const unit = createMockUnit({
        power: 5,
        abilities: [
          {
            kind: "triggered",
            text: "Reduce power",
            trigger: { trigger: "attack" },
            effects: [
              { effect: "modifyPower", target: { selector: "self" }, value: -2, duration: "turn" },
            ],
          },
          {
            kind: "triggered",
            text: "Draw if power 5+",
            trigger: { trigger: "attack" },
            ...(placement === "ability" ? { conditions: [condition] } : {}),
            effects: [
              {
                effect: "draw",
                player: "friendly",
                amount: 1,
                ...(placement === "effect" ? { conditions: [condition] } : {}),
              },
            ],
          },
        ],
      });
      const drawn = createMockUnit({ name: "Drawn card" });
      const engine = CyberpunkTestEngine.createWithFixture(
        { field: [{ card: unit, spent: false, hasLag: false }], deck: [drawn] },
        undefined,
        { preserveDeckOrder: true },
      );
      engine.attackRival(unit, { as: P1 });
      const pending = engine.getState().G.turnMetadata.pendingChoice;
      if (!pending || pending.type !== "chooseTrigger")
        throw new Error("Both attack effects must become pending");
      const debuff = pending.payload.options.find(
        (option) => option.abilityText === "Reduce power",
      );
      if (!debuff) throw new Error("Expected power reduction");
      engine.executeMove("resolveTrigger", { args: { triggerId: debuff.triggerId } }, P1);
      expect(engine.getCardsInZone("hand", P1)).toHaveLength(0);
      expect(engine.getCardsInZone("deck", P1).map((card) => card.definitionId)).toContain(
        drawn.id,
      );
    });
  }
});
