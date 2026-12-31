import { describe, expect, it } from "vite-plus/test";
import { createMockGear, createMockUnit } from "../testing/card-mocks.ts";
import { getEffectivePower } from "../active-effects/index.ts";
import { CyberpunkTestEngine, P1, P2 } from "../testing/test-engine.ts";

describe("DEFEATED last-known information (CR 11.23.3)", () => {
  it("uses the defeated Unit's adjusted field power while resolving its condition", () => {
    const unit = createMockUnit({
      power: 3,
      abilities: [
        {
          kind: "triggered",
          text: "When defeated, if power 5+, draw",
          trigger: { trigger: "defeated" },
          conditions: [
            {
              condition: "cardStat",
              target: { selector: "self" },
              property: "power",
              comparison: "gte",
              value: 5,
            },
          ],
          effects: [{ effect: "draw", player: "friendly", amount: 1 }],
        },
      ],
    });
    const attacker = createMockUnit({ power: 8 });
    const drawn = createMockUnit({ name: "Drawn card" });
    const engine = CyberpunkTestEngine.createWithFixture(
      { field: [{ card: attacker, hasLag: false, spent: false }] },
      { field: [{ card: unit, powerModifier: 2, spent: true }], deck: [drawn] },
      { preserveDeckOrder: true },
    );
    engine.attackUnit(attacker, unit, { as: P1 });
    engine.resolveFullFight({ as: P1 });
    expect(engine.getCardsInZone("trash", P2).map((card) => card.definitionId)).toContain(unit.id);
    expect(engine.getCardsInZone("hand", P2).map((card) => card.definitionId)).toContain(drawn.id);
  });

  it("uses the host's last power for a DEFEATED effect inherited from Gear", () => {
    const unit = createMockUnit({ power: 3 });
    const gear = createMockGear({
      power: 1,
      abilities: [
        {
          kind: "triggered",
          source: { selector: "host" },
          text: "When defeated, if this Unit has power 5+, draw",
          trigger: { trigger: "defeated" },
          conditions: [
            {
              condition: "cardStat",
              target: { selector: "host" },
              property: "power",
              comparison: "gte",
              value: 5,
            },
          ],
          effects: [{ effect: "draw", player: "friendly", amount: 1 }],
        },
      ],
    });
    const attacker = createMockUnit({ power: 8 });
    const drawn = createMockUnit({ name: "Drawn card" });
    const engine = CyberpunkTestEngine.createWithFixture(
      { field: [{ card: attacker, hasLag: false, spent: false }] },
      {
        field: [{ card: unit, powerModifier: 1, spent: true, attachedGears: [gear] }],
        deck: [drawn],
      },
      { preserveDeckOrder: true },
    );
    engine.attackUnit(attacker, unit, { as: P1 });
    engine.resolveFullFight({ as: P1 });
    expect(engine.getCardsInZone("trash", P2).map((card) => card.definitionId)).toEqual(
      expect.arrayContaining([unit.id, gear.id]),
    );
    expect(engine.getCardsInZone("hand", P2).map((card) => card.definitionId)).toContain(drawn.id);
  });
  it("uses the defeated Unit's last spent and Lag state in its conditions", () => {
    const unit = createMockUnit({
      power: 2,
      abilities: [
        {
          kind: "triggered",
          text: "When defeated while spent and lagging, draw",
          trigger: { trigger: "defeated" },
          conditions: [
            { condition: "cardState", target: { selector: "self" }, state: "spent" },
            { condition: "hasLag", target: { selector: "self" } },
          ],
          effects: [{ effect: "draw", player: "friendly", amount: 1 }],
        },
      ],
    });
    const attacker = createMockUnit({ power: 8 });
    const drawn = createMockUnit({ name: "Drawn" });
    const engine = CyberpunkTestEngine.createWithFixture(
      { field: [{ card: attacker, hasLag: false }] },
      { field: [{ card: unit, spent: true, hasLag: true }], deck: [drawn] },
      { preserveDeckOrder: true },
    );
    engine.attackUnit(attacker, unit, { as: P1 });
    engine.resolveFullFight({ as: P1 });
    expect(engine.getCardsInZone("hand", P2).map((card) => card.definitionId)).toContain(drawn.id);
  });

  it("uses the defeated Unit's last power and equipment in a filtered condition", () => {
    const gear = createMockGear({ power: 1 });
    const unit = createMockUnit({
      power: 3,
      abilities: [
        {
          kind: "triggered",
          text: "When defeated, if this was equipped and has power 5+, draw",
          trigger: { trigger: "defeated" },
          conditions: [
            {
              condition: "targetExists",
              target: {
                selector: "card",
                controller: "friendly",
                zones: ["trash"],
                cardTypes: ["unit"],
                hasAttachedCards: true,
                minPower: 5,
              },
            },
          ],
          effects: [{ effect: "draw", player: "friendly", amount: 1 }],
        },
      ],
    });
    const attacker = createMockUnit({ power: 8 });
    const drawn = createMockUnit({ name: "Drawn" });
    const engine = CyberpunkTestEngine.createWithFixture(
      { field: [{ card: attacker, hasLag: false }] },
      {
        field: [{ card: unit, spent: true, powerModifier: 1, attachedGears: [gear] }],
        deck: [drawn],
      },
      { preserveDeckOrder: true },
    );
    engine.attackUnit(attacker, unit, { as: P1 });
    engine.resolveFullFight({ as: P1 });
    expect(engine.getCardsInZone("hand", P2).map((card) => card.definitionId)).toContain(drawn.id);
    expect(engine.getCard(gear, "trash", P2).meta.attachedToId).toBeNull();
  });

  it("remembers whether the defeated Unit stole a Gig this turn", () => {
    const unit = createMockUnit({
      power: 2,
      abilities: [
        {
          kind: "triggered",
          text: "When defeated, if this Unit stole a Gig this turn, draw",
          trigger: { trigger: "defeated" },
          conditions: [{ condition: "hasStolenGigThisTurn", target: { selector: "self" } }],
          effects: [{ effect: "draw", player: "friendly", amount: 1 }],
        },
      ],
    });
    const attacker = createMockUnit({ power: 8 });
    const drawn = createMockUnit({ name: "Drawn" });
    const engine = CyberpunkTestEngine.createWithFixture(
      { field: [{ card: attacker, hasLag: false }] },
      { field: [{ card: unit, spent: true }], deck: [drawn] },
      { preserveDeckOrder: true },
    );
    engine.judgeSetCardMeta(unit, { hasStolenGigThisTurn: true }, { as: P2 });
    engine.attackUnit(attacker, unit, { as: P1 });
    engine.resolveFullFight({ as: P1 });
    expect(engine.getCardsInZone("hand", P2).map((card) => card.definitionId)).toContain(drawn.id);
  });

  it("counts its last equipped Gear after a target choice without treating it as equipped in trash", () => {
    const gearA = createMockGear({ name: "First Gear" });
    const gearB = createMockGear({ name: "Second Gear" });
    const other = createMockUnit({ name: "Other Unit" });
    const other2 = createMockUnit({ name: "Another Unit" });
    const drawnA = createMockUnit({ name: "First draw" });
    const drawnB = createMockUnit({ name: "Second draw" });
    const unit = createMockUnit({
      power: 2,
      abilities: [
        {
          kind: "triggered",
          text: "When defeated, choose another Unit; draw for each equipped Gear",
          trigger: { trigger: "defeated" },
          bindings: [
            {
              id: "other",
              target: {
                selector: "card",
                controller: "friendly",
                zones: ["field"],
                cardTypes: ["unit"],
                selection: { mode: "choose", min: 1, max: 1 },
              },
            },
          ],
          effects: [
            {
              effect: "draw",
              player: "friendly",
              amount: {
                type: "perCount",
                target: {
                  selector: "card",
                  zones: ["field"],
                  cardTypes: ["gear"],
                  attachedTo: { selector: "self" },
                },
                multiplier: 1,
              },
            },
          ],
        },
      ],
    });
    const attacker = createMockUnit({ power: 8 });
    const engine = CyberpunkTestEngine.createWithFixture(
      { field: [{ card: attacker, hasLag: false }] },
      {
        field: [{ card: unit, spent: true, attachedGears: [gearA, gearB] }, other, other2],
        deck: [drawnA, drawnB],
      },
      { preserveDeckOrder: true },
    );
    engine.attackUnit(attacker, unit, { as: P1 });
    engine.resolveFullFight({ as: P1 });
    engine.resolveEffectTarget(other, { as: P2 });
    expect(engine.getCardsInZone("hand", P2).map((card) => card.definitionId)).toEqual([
      drawnA.id,
      drawnB.id,
    ]);
    expect(
      engine
        .getCardsInZone("trash", P2)
        .filter((card) => card.definitionId === gearA.id || card.definitionId === gearB.id)
        .every((card) => !card.meta.attachedToId),
    ).toBe(true);
  });

  it("uses the defeated host's power for an inherited effect's sourcePower", () => {
    const other = createMockUnit({ name: "Other Unit", power: 1 });
    const other2 = createMockUnit({ name: "Second Unit", power: 1 });
    const gear = createMockGear({
      power: 1,
      abilities: [
        {
          kind: "triggered",
          source: { selector: "host" },
          text: "When defeated give another Unit this Unit's power",
          trigger: { trigger: "defeated" },
          effects: [
            {
              effect: "modifyPower",
              target: {
                selector: "card",
                controller: "friendly",
                zones: ["field"],
                cardTypes: ["unit"],
                selection: { mode: "choose", min: 1, max: 1 },
              },
              value: { type: "sourcePower" },
              duration: "turn",
            },
          ],
        },
      ],
    });
    const unit = createMockUnit({ power: 3 });
    const attacker = createMockUnit({ power: 8 });
    const engine = CyberpunkTestEngine.createWithFixture(
      { field: [{ card: attacker, hasLag: false }] },
      {
        field: [
          { card: unit, spent: true, powerModifier: 1, attachedGears: [gear] },
          other,
          other2,
        ],
      },
    );
    engine.attackUnit(attacker, unit, { as: P1 });
    engine.resolveFullFight({ as: P1 });
    engine.resolveEffectTarget(other, { as: P2 });
    expect(getEffectivePower(engine.getState(), engine.findCardId(other, "field", P2))).toBe(6);
  });
});
