import { expect, it } from "bun:test";
import {
  LorcanaMultiplayerTestEngine as Engine,
  createMockCharacter,
  createMockAction,
  PLAYER_ONE,
  PLAYER_TWO,
} from "../../../testing";

for (const deferred of [false, true])
  it(`resumes the parent effect after a revealed action (${deferred ? "deferred" : "immediate"})`, async () => {
    const action = createMockAction({
      id: `paid-child-${deferred}`,
      name: "Child Action",
      cost: 1,
      abilities: [
        {
          type: "action",
          effect: deferred
            ? {
                type: "choice",
                options: [
                  { type: "gain-lore", amount: 2, target: "CONTROLLER" },
                  { type: "gain-lore", amount: 3, target: "CONTROLLER" },
                ],
              }
            : { type: "gain-lore", amount: 3, target: "CONTROLLER" },
        },
      ],
    });
    const source = createMockCharacter({
      id: `paid-parent-${deferred}`,
      name: "Parent",
      cost: 1,
      lore: 1,
      abilities: [
        {
          type: "triggered",
          trigger: { event: "quest", on: "SELF", timing: "whenever" },
          effect: {
            type: "sequence",
            steps: [
              { type: "reveal-top-card", target: "CONTROLLER" },
              { type: "play-card", from: "revealed", target: "CONTROLLER" },
              { type: "gain-lore", amount: 4, target: "CONTROLLER" },
            ],
          },
        },
      ],
    });
    const g = Engine.createWithFixture(
      { play: [{ card: source, isDrying: false }], deck: [action], inkwell: 1 },
      { deck: [] },
    );
    try {
      const p = g.asPlayerOne();
      expect(p.quest(source)).toBeSuccessfulCommand();
      if (deferred) {
        expect(g.getLore(PLAYER_ONE)).toBe(1);
        expect(p.resolveNextPending({ choiceIndex: 1 })).toBeSuccessfulCommand();
      }
      expect(g.getLore(PLAYER_ONE)).toBe(8);
      expect(g.asServer().getCardZone(action)).toBe("discard");
      expect(p.getPendingEffects()).toHaveLength(0);
      expect(p.getBagCount()).toBe(0);
    } finally {
      await g.dispose();
    }
  });

for (const accept of [false, true])
  it(`the parent's optional tail can suspend again after the child (${accept})`, async () => {
    const action = createMockAction({
      id: `tail-child-${accept}`,
      name: "Child",
      cost: 1,
      abilities: [
        {
          type: "action",
          effect: {
            type: "choice",
            options: [
              { type: "gain-lore", amount: 2, target: "CONTROLLER" },
              { type: "gain-lore", amount: 3, target: "CONTROLLER" },
            ],
          },
        },
      ],
    });
    const source = createMockCharacter({
      id: `tail-parent-${accept}`,
      name: "Parent",
      cost: 1,
      lore: 1,
      abilities: [
        {
          type: "triggered",
          trigger: { event: "quest", on: "SELF", timing: "whenever" },
          effect: {
            type: "sequence",
            steps: [
              { type: "reveal-top-card", target: "CONTROLLER" },
              { type: "play-card", from: "revealed", target: "CONTROLLER" },
              { type: "optional", effect: { type: "gain-lore", amount: 4, target: "CONTROLLER" } },
            ],
          },
        },
      ],
    });
    const g = Engine.createWithFixture(
      { play: [{ card: source, isDrying: false }], deck: [action], inkwell: 1 },
      { deck: [] },
    );
    try {
      const p = g.asPlayerOne();
      expect(p.quest(source)).toBeSuccessfulCommand();
      if (p.getBagCount()) expect(p.resolvePendingByCard(source, {})).toBeSuccessfulCommand();
      expect(p.resolveNextPending({ choiceIndex: 1 })).toBeSuccessfulCommand();
      expect(g.getLore(PLAYER_ONE)).toBe(4);
      expect(p.getPendingEffects()).toHaveLength(1);
      expect(p.resolveNextPending({ resolveOptional: accept })).toBeSuccessfulCommand();
      expect(g.getLore(PLAYER_ONE)).toBe(accept ? 8 : 4);
      expect(p.getPendingEffects()).toHaveLength(0);
      expect(g.asServer().getCardZone(action)).toBe("discard");
    } finally {
      await g.dispose();
    }
  });

it("resumes multiple nested action parents from innermost to outermost", async () => {
  const child = createMockAction({
    id: "nested-child",
    name: "Child",
    cost: 1,
    abilities: [
      {
        type: "action",
        effect: {
          type: "choice",
          options: [
            { type: "gain-lore", amount: 2, target: "CONTROLLER" },
            { type: "gain-lore", amount: 3, target: "CONTROLLER" },
          ],
        },
      },
    ],
  });
  const parent = createMockAction({
    id: "nested-parent",
    name: "Parent Action",
    cost: 1,
    abilities: [
      {
        type: "action",
        effect: {
          type: "sequence",
          steps: [
            { type: "reveal-top-card", target: "CONTROLLER" },
            { type: "play-card", from: "revealed", target: "CONTROLLER" },
            { type: "gain-lore", amount: 4, target: "CONTROLLER" },
          ],
        },
      },
    ],
  });
  const source = createMockCharacter({
    id: "nested-source",
    name: "Source",
    cost: 1,
    lore: 1,
    abilities: [
      {
        type: "triggered",
        trigger: { event: "quest", on: "SELF", timing: "whenever" },
        effect: {
          type: "sequence",
          steps: [
            { type: "reveal-top-card", target: "CONTROLLER" },
            { type: "play-card", from: "revealed", target: "CONTROLLER" },
            { type: "gain-lore", amount: 5, target: "CONTROLLER" },
          ],
        },
      },
    ],
  });
  const g = Engine.createWithFixture(
    { play: [{ card: source, isDrying: false }], deck: [child, parent], inkwell: 2 },
    { deck: [] },
  );
  try {
    const p = g.asPlayerOne();
    expect(p.quest(source)).toBeSuccessfulCommand();
    if (p.getBagCount()) expect(p.resolvePendingByCard(source, {})).toBeSuccessfulCommand();
    expect(p.resolveNextPending({ choiceIndex: 1 })).toBeSuccessfulCommand();
    expect(g.getLore(PLAYER_ONE)).toBe(13);
    expect(g.asServer().getCardZone(child)).toBe("discard");
    expect(g.asServer().getCardZone(parent)).toBe("discard");
    expect(p.getPendingEffects()).toHaveLength(0);
  } finally {
    await g.dispose();
  }
});

it("retains the parent continuation across successive child target prompts", async () => {
  const child = createMockAction({
    id: "staged-paid-child",
    name: "Two Targets",
    cost: 1,
    abilities: [
      {
        type: "action",
        effect: {
          type: "sequence",
          steps: [
            {
              type: "exert",
              target: {
                selector: "chosen",
                count: 1,
                owner: "you",
                zones: ["play"],
                cardTypes: ["character"],
              },
            },
            {
              type: "exert",
              target: {
                selector: "chosen",
                count: 1,
                owner: "opponent",
                zones: ["play"],
                cardTypes: ["character"],
              },
            },
          ],
        },
      },
    ],
  });
  const source = createMockCharacter({
    id: "staged-paid-source",
    name: "Revealing Parent",
    cost: 1,
    lore: 1,
    abilities: [
      {
        type: "triggered",
        trigger: { event: "quest", on: "SELF", timing: "whenever" },
        effect: {
          type: "sequence",
          steps: [
            { type: "reveal-top-card", target: "CONTROLLER" },
            { type: "play-card", from: "revealed", target: "CONTROLLER" },
            { type: "gain-lore", amount: 4, target: "CONTROLLER" },
          ],
        },
      },
    ],
  });
  const friend = createMockCharacter({ id: "staged-paid-friend", name: "Friend", cost: 1 });
  const opponent = createMockCharacter({ id: "staged-paid-opponent", name: "Opponent", cost: 1 });
  const g = Engine.createWithFixture(
    { play: [{ card: source, isDrying: false }, friend], deck: [child], inkwell: 1 },
    { play: [opponent], deck: [] },
  );
  try {
    const p = g.asPlayerOne();
    expect(p.quest(source)).toBeSuccessfulCommand();
    if (p.getBagCount()) expect(p.resolvePendingByCard(source, {})).toBeSuccessfulCommand();
    expect(g.getLore(PLAYER_ONE)).toBe(1);
    expect(
      p.resolveNextPending({ targets: [g.findCardInstanceId(friend, "play", PLAYER_ONE)] }),
    ).toBeSuccessfulCommand();
    expect(g.getLore(PLAYER_ONE)).toBe(1);
    expect(p.getPendingEffects()).toHaveLength(1);
    expect(
      p.resolveNextPending({ targets: [g.findCardInstanceId(opponent, "play", PLAYER_TWO)] }),
    ).toBeSuccessfulCommand();
    expect(g.isExerted(friend)).toBe(true);
    expect(g.isExerted(opponent)).toBe(true);
    expect(g.getLore(PLAYER_ONE)).toBe(5);
    expect(g.asServer().getCardZone(child)).toBe("discard");
    expect(p.getPendingEffects()).toHaveLength(0);
    expect(p.getBagCount()).toBe(0);
  } finally {
    await g.dispose();
  }
});

// Each payment/child decision is consumed before the parent's separate "may".
for (const deferred of [false, true])
  for (const funding of [0, 1])
    for (const accept of [false, true])
      it(`keeps a separate parent optional after funding ${funding}, child deferred ${deferred}, accept ${accept}`, async () => {
        const child = createMockAction({
          id: `funding-child-${deferred}-${funding}-${accept}`,
          name: "Paid Child",
          cost: 1,
          abilities: [
            {
              type: "action",
              effect: deferred
                ? {
                    type: "choice",
                    options: [
                      { type: "gain-lore", amount: 2, target: "CONTROLLER" },
                      { type: "gain-lore", amount: 3, target: "CONTROLLER" },
                    ],
                  }
                : { type: "gain-lore", amount: 3, target: "CONTROLLER" },
            },
          ],
        });
        const source = createMockCharacter({
          id: `funding-parent-${deferred}-${funding}-${accept}`,
          name: "Parent",
          cost: 1,
          lore: 1,
          abilities: [
            {
              type: "triggered",
              trigger: { event: "quest", on: "SELF", timing: "whenever" },
              effect: {
                type: "sequence",
                steps: [
                  { type: "reveal-top-card", target: "CONTROLLER" },
                  { type: "play-card", from: "revealed", target: "CONTROLLER" },
                  {
                    type: "optional",
                    effect: { type: "gain-lore", amount: 4, target: "CONTROLLER" },
                  },
                ],
              },
            },
          ],
        });
        const g = Engine.createWithFixture(
          { play: [{ card: source, isDrying: false }], deck: [child], inkwell: 1, inkDrops: 1 },
          { deck: [] },
        );
        try {
          const p = g.asPlayerOne();
          expect(p.quest(source)).toBeSuccessfulCommand();
          if (p.getBagCount()) expect(p.resolvePendingByCard(source, {})).toBeSuccessfulCommand();
          expect(p.getPendingEffects()[0]?.selectionContext?.purpose).toBe("card-play-payment");
          expect(p.resolveNextPending({ choiceIndex: funding })).toBeSuccessfulCommand();
          if (deferred) expect(p.resolveNextPending({ choiceIndex: 1 })).toBeSuccessfulCommand();
          expect(g.getLore(PLAYER_ONE)).toBe(4);
          expect(p.getPendingEffects()).toHaveLength(1);
          expect(p.resolveNextPending({ resolveOptional: accept })).toBeSuccessfulCommand();
          expect(g.getLore(PLAYER_ONE)).toBe(accept ? 8 : 4);
          expect(g.asServer().getCardZone(child)).toBe("discard");
          expect(p.getPendingEffects()).toHaveLength(0);
          expect(p.getBagCount()).toBe(0);
        } finally {
          await g.dispose();
        }
      });
