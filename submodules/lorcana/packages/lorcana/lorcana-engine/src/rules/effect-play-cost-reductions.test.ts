import { expect, it } from "bun:test";
import { getAppliedCostReductions } from "./derived-state";
import {
  createMockCharacter,
  createMockItem,
  LorcanaMultiplayerTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
} from "../testing";

const character = createMockCharacter({
  id: "effect-paid-character",
  name: "Paid Character",
  cost: 5,
});
const reducer = createMockItem({
  id: "effect-cost-reducer",
  name: "Next Character Reducer",
  cost: 2,
  abilities: [
    {
      type: "activated",
      cost: { exert: true },
      effect: {
        type: "cost-reduction",
        amount: 1,
        cardType: "character",
        duration: "next-play-this-turn",
        target: "CONTROLLER",
      },
    },
  ],
});

// CR 4.3.2.3: payment modifiers apply to a granted play too.
// Projection alone does not grant permission to play a card from another zone.
for (const zone of ["deck", "inkwell", "limbo"]) {
  for (const duringPlay of [false, true]) {
    it(`${zone} applies a pending reduction only during a granted play (${duringPlay})`, async () => {
      const engine = LorcanaMultiplayerTestEngine.createWithFixture(
        { play: [reducer], deck: [] },
        { deck: [] },
      );
      try {
        expect(engine.asPlayerOne().activateAbility(reducer)).toBeSuccessfulCommand();
        const application = getAppliedCostReductions({
          definition: character,
          state: engine.getAuthoritativeState(),
          ownerID: PLAYER_ONE,
          actorPlayerId: PLAYER_ONE,
          zoneID: `${zone}:${PLAYER_ONE}`,
          duringPlay,
          registry: undefined,
          getDefinitionByInstanceId: () => undefined,
          playMethod: "standard",
        });
        expect(application.reductionAmount).toBe(duringPlay ? 1 : 0);
        expect(application.consumeIndexes).toEqual(duringPlay ? [0] : []);
      } finally {
        await engine.dispose();
      }
    });
  }
}

it("does not apply another player's reduction or recognize an unknown source zone", async () => {
  const engine = LorcanaMultiplayerTestEngine.createWithFixture(
    { play: [reducer], deck: [] },
    { deck: [] },
  );
  try {
    expect(engine.asPlayerOne().activateAbility(reducer)).toBeSuccessfulCommand();
    for (const [ownerID, zoneID] of [
      [PLAYER_TWO, "deck"],
      [PLAYER_ONE, "unrecognized"],
    ] as const) {
      expect(
        getAppliedCostReductions({
          definition: character,
          state: engine.getAuthoritativeState(),
          ownerID,
          actorPlayerId: PLAYER_ONE,
          zoneID,
          duringPlay: true,
          registry: undefined,
          getDefinitionByInstanceId: () => undefined,
        }),
      ).toEqual({ reductionAmount: 0, consumeIndexes: [] });
    }
  } finally {
    await engine.dispose();
  }
});

const selfDiscount = createMockCharacter({
  id: "self-discount-non-hand",
  name: "Self Discount",
  cost: 5,
  abilities: [
    {
      type: "static",
      sourceZones: ["hand"],
      text: "You pay 2 ink less to play this character.",
      effect: { type: "cost-reduction", amount: 2, cardType: "character" },
    },
  ],
});
for (const zone of ["deck", "discard", "limbo", "inkwell"])
  it(`applies a self-discount during permitted ${zone} play without changing idle deck costs`, async () => {
    const g = LorcanaMultiplayerTestEngine.createWithFixture({ deck: [] }, { deck: [] });
    try {
      const args = {
        definition: selfDiscount,
        state: g.getAuthoritativeState(),
        ownerID: PLAYER_ONE,
        actorPlayerId: PLAYER_ONE,
        zoneID: zone,
        registry: undefined,
        getDefinitionByInstanceId: () => undefined,
      };
      expect(getAppliedCostReductions({ ...args, duringPlay: true }).reductionAmount).toBe(2);
      if (zone === "deck" || zone === "limbo" || zone === "inkwell")
        expect(getAppliedCostReductions(args).reductionAmount).toBe(0);
    } finally {
      await g.dispose();
    }
  });

for (const source of ["discard", "limbo"] as const)
  it(`pays a self-discount through an existing ${source} play permission`, async () => {
    const permission = createMockItem({
      id: `self-discount-permission-${source}`,
      name: "Permission",
      cost: 1,
      abilities:
        source === "discard"
          ? [{ type: "static", effect: { type: "play-from-discard", cardType: "character" } }]
          : [
              {
                type: "activated",
                cost: {},
                effect: { type: "enable-play-from-under", cardType: "character" },
              },
            ],
    });
    const g = LorcanaMultiplayerTestEngine.createWithFixture(
      {
        play:
          source === "limbo" ? [{ card: permission, cardsUnder: [selfDiscount] }] : [permission],
        discard: source === "discard" ? [selfDiscount] : [],
        deck: [],
        inkwell: 3,
      },
      { deck: [] },
    );
    try {
      const p = g.asPlayerOne();
      if (source === "limbo") {
        expect(p.playCard(selfDiscount)).not.toBeSuccessfulCommand();
        expect(g.asServer().getAvailableInk(PLAYER_ONE)).toBe(3);
        expect(p.activateAbility(permission)).toBeSuccessfulCommand();
      }
      expect(p.playCard(selfDiscount)).toBeSuccessfulCommand();
      expect(g.asServer().getAvailableInk(PLAYER_ONE)).toBe(0);
      expect(g.asServer().getCardZone(selfDiscount)).toBe("play");
    } finally {
      await g.dispose();
    }
  });
