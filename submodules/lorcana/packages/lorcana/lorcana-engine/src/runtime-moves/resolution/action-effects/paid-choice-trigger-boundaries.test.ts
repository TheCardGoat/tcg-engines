import { expect, it } from "bun:test";
import {
  LorcanaMultiplayerTestEngine as Engine,
  createMockAction,
  createMockCharacter,
  PLAYER_ONE,
} from "../../../testing";

for (const funding of [0, 1])
  it(`funding choice ${funding} cannot choose an unrelated character for an ability`, async () => {
    const child = createMockAction({
      id: "funded-child",
      name: "Child",
      cost: 1,
      abilities: [
        { type: "action", effect: { type: "gain-lore", amount: 3, target: "CONTROLLER" } },
      ],
    });
    const observer = createMockCharacter({
      id: "chosen-observer",
      name: "Observer",
      cost: 1,
      abilities: [
        {
          type: "triggered",
          trigger: { event: "be-chosen", on: "SELF", timing: "whenever" },
          effect: { type: "gain-lore", amount: 7, target: "CONTROLLER" },
        },
      ],
    });
    const source = createMockCharacter({
      id: "funding-source",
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
            ],
          },
        },
      ],
    });
    const g = Engine.createWithFixture(
      {
        play: [{ card: source, isDrying: false }, observer],
        deck: [child],
        inkwell: 1,
        inkDrops: 1,
      },
      { deck: [] },
    );
    try {
      const p = g.asPlayerOne();
      expect(p.quest(source)).toBeSuccessfulCommand();
      if (p.getBagCount()) expect(p.resolvePendingByCard(source, {})).toBeSuccessfulCommand();
      expect(p.getPendingEffects()[0]?.selectionContext?.purpose).toBe("card-play-payment");
      expect(
        p.resolveNextPending({
          choiceIndex: funding,
          targets: [g.getCardInstanceIdsInZone("play", PLAYER_ONE)[1]!],
        }),
      ).toBeSuccessfulCommand();
      expect(g.getLore(PLAYER_ONE)).toBe(4);
      expect(p.getBagCount()).toBe(0);
      expect(p.getPendingEffects()).toHaveLength(0);
    } finally {
      await g.dispose();
    }
  });

it("an observer trigger records usage only when its parent finishes", async () => {
  const child = createMockAction({
    id: "usage-child",
    name: "Child",
    cost: 0,
    abilities: [
      {
        type: "action",
        effect: {
          type: "choice",
          options: [
            { type: "gain-lore", amount: 3, target: "CONTROLLER" },
            { type: "gain-lore", amount: 2, target: "CONTROLLER" },
          ],
        },
      },
    ],
  });
  const source = createMockCharacter({
    id: "usage-source",
    name: "Source",
    cost: 1,
    abilities: [
      {
        type: "triggered",
        trigger: {
          event: "play",
          on: { cardType: "action", controller: "you", name: "Initial" },
          timing: "whenever",
          restrictions: [{ type: "once-per-turn" }],
        },
        effect: {
          type: "optional",
          effect: {
            type: "sequence",
            steps: [
              { type: "reveal-top-card", target: "CONTROLLER" },
              { type: "play-card", from: "revealed", target: "CONTROLLER" },
              { type: "optional", effect: { type: "gain-lore", amount: 4, target: "CONTROLLER" } },
            ],
          },
        },
      },
    ],
  });
  const other = createMockCharacter({
    id: "other-play-trigger",
    name: "Other",
    cost: 1,
    abilities: [
      {
        type: "triggered",
        trigger: {
          event: "play",
          on: { cardType: "action", controller: "you", name: "Initial" },
          timing: "whenever",
        },
        effect: { type: "gain-lore", amount: 0, target: "CONTROLLER" },
      },
    ],
  });
  const first = createMockAction({
    id: "usage-first",
    name: "Initial",
    cost: 0,
    abilities: [{ type: "action", effect: { type: "gain-lore", amount: 0, target: "CONTROLLER" } }],
  });
  const second = createMockAction({
    id: "usage-second",
    name: "Initial",
    cost: 0,
    abilities: [{ type: "action", effect: { type: "gain-lore", amount: 0, target: "CONTROLLER" } }],
  });
  const g = Engine.createWithFixture(
    { play: [source, other], hand: [first, second], deck: [child, child], inkwell: 0 },
    { deck: [] },
  );
  try {
    const p = g.asPlayerOne();
    expect(p.playCard(first)).toBeSuccessfulCommand();
    if (p.getBagCount())
      expect(p.resolvePendingByCard(source, { resolveOptional: true })).toBeSuccessfulCommand();
    expect(p.resolveNextPending({ choiceIndex: 0 })).toBeSuccessfulCommand();
    expect(g.getLore(PLAYER_ONE)).toBe(3);

    expect(p.resolveNextPending({ resolveOptional: false })).toBeSuccessfulCommand();
    if (p.getBagCount()) expect(p.resolvePendingByCard(other, {})).toBeSuccessfulCommand();
    expect(p.playCard(second)).toBeSuccessfulCommand();
    if (p.getBagCount())
      expect(p.resolvePendingByCard(source, { resolveOptional: true })).toBeSuccessfulCommand();
    expect(p.getPendingEffects()).toHaveLength(1);
    expect(p.resolveNextPending({ choiceIndex: 0 })).toBeSuccessfulCommand();
    expect(p.resolveNextPending({ resolveOptional: true })).toBeSuccessfulCommand();
    expect(g.getLore(PLAYER_ONE)).toBe(10);
    expect(p.getPendingEffects()).toHaveLength(0);
  } finally {
    await g.dispose();
  }
});

it("a genuine deferred effect choice still emits its chosen trigger", async () => {
  const observer = createMockCharacter({
    id: "genuine-observer",
    name: "Observer",
    cost: 1,
    abilities: [
      {
        type: "triggered",
        trigger: { event: "be-chosen", on: "SELF", timing: "whenever" },
        effect: { type: "gain-lore", amount: 7, target: "CONTROLLER" },
      },
    ],
  });
  const action = createMockAction({
    id: "genuine-choice",
    name: "Choose",
    cost: 0,
    abilities: [
      {
        type: "action",
        effect: {
          type: "exert",
          target: {
            selector: "chosen",
            count: 1,
            owner: "you",
            zones: ["play"],
            cardTypes: ["character"],
          },
        },
      },
    ],
  });
  const g = Engine.createWithFixture({ play: [observer], hand: [action], deck: [] }, { deck: [] });
  try {
    const p = g.asPlayerOne();
    expect(p.playCard(action)).toBeSuccessfulCommand();
    expect(
      p.resolveNextPending({ targets: [g.getCardInstanceIdsInZone("play", PLAYER_ONE)[0]!] }),
    ).toBeSuccessfulCommand();
    expect(g.getLore(PLAYER_ONE)).toBe(7);
    expect(p.getPendingEffects()).toHaveLength(0);
  } finally {
    await g.dispose();
  }
});
