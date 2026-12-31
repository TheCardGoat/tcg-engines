import { expect, test, describe } from "vite-plus/test";
import { parseActions } from "../../../src/effect-parser/index.ts";
import { buildCardEffects } from "../../../src/effect-parser/index.ts";

describe("parseActions — ModifyPowerAction", () => {
  test("counts the controller's named cards across the field", () => {
    const result = buildCardEffects(
      "[Your Turn] This Character gains +1000 power for each of your [Kung Fu Jugon].",
    );
    expect(result?.permanentEffects).toEqual([
      {
        conditions: [{ condition: "turn", value: "your" }],
        actions: [
          {
            action: "modifyPower",
            target: { player: "self", zones: ["character"], count: { amount: 1 }, self: true },
            value: 1000,
            valuePerCardGroup: {
              size: 1,
              target: {
                player: "self",
                zones: ["field"],
                count: { amount: "all" },
                filters: [{ filter: "name", value: "Kung Fu Jugon" }],
              },
            },
            duration: "permanent",
          },
        ],
      },
    ]);
  });

  test("shared named and trait power excludes the named card from the trait action", () => {
    const result = parseActions(
      'your [Edward.Newgate] and all your Characters with a type including "Whitebeard Pirates" gain +2000 power',
    );

    expect(result.parsed).toEqual([
      {
        action: "modifyPower",
        target: {
          player: "self",
          zones: ["leader", "character"],
          count: { amount: "all" },
          filters: [{ filter: "name", value: "Edward.Newgate" }],
        },
        value: 2000,
        duration: "permanent",
      },
      {
        action: "modifyPower",
        target: {
          player: "self",
          zones: ["character"],
          count: { amount: "all" },
          filters: [
            { filter: "trait", value: "Whitebeard Pirates", match: "includes" },
            { filter: "excludeName", value: "Edward.Newgate" },
          ],
        },
        value: 2000,
        duration: "permanent",
      },
    ]);
    expect(result.unparsed).toBe("");
  });

  test("keeps a named Character and trait Character power bonus through the next End Phase", () => {
    const result = parseActions(
      'all of your [Donquixote Rosinante] and "Heart Pirates" type Characters gain +1000 power until the end of your opponent\'s next End Phase',
    );
    expect(result.parsed).toMatchObject([
      {
        action: "modifyPower",
        target: {
          zones: ["character"],
          filters: [{ filter: "name", value: "Donquixote Rosinante" }],
        },
        value: 1000,
        duration: "untilEndOfOpponentNextEndPhase",
      },
      {
        action: "modifyPower",
        target: {
          zones: ["character"],
          filters: [
            { filter: "trait", value: "Heart Pirates", match: "exact" },
            { filter: "excludeName", value: "Donquixote Rosinante" },
          ],
        },
        value: 1000,
        duration: "untilEndOfOpponentNextEndPhase",
      },
    ]);
    expect(result.unparsed).toBe("");
  });

  describe("self-target patterns", () => {
    test("this Character gains +N power (permanent)", () => {
      const result = parseActions("this Character gains +2000 power");
      expect(result.parsed).toHaveLength(1);
      expect(result.parsed[0]).toEqual({
        action: "modifyPower",
        target: { player: "self", zones: ["character"], count: { amount: 1 }, self: true },
        value: 2000,
        duration: "permanent",
      });
      expect(result.unparsed).toBe("");
    });

    test("this Character gains +N power during this turn", () => {
      const result = parseActions("this Character gains +3000 power during this turn");
      expect(result.parsed[0]).toMatchObject({
        action: "modifyPower",
        value: 3000,
        duration: "thisTurn",
      });
    });

    test("this card gains +N power during this battle", () => {
      const result = parseActions("this card gains +3000 power during this battle");
      expect(result.parsed[0]).toMatchObject({
        action: "modifyPower",
        target: { player: "self", zones: ["character"], count: { amount: 1 }, self: true },
        value: 3000,
        duration: "thisBattle",
      });
    });
  });

  describe("targeted patterns", () => {
    test('Up to 1 of your "Slash" attribute Characters gains power during this turn', () => {
      const result = parseActions(
        'Up to 1 of your "Slash" attribute Characters gains +3000 power during this turn',
      );

      expect(result.parsed).toEqual([
        {
          action: "modifyPower",
          target: {
            player: "self",
            zones: ["character"],
            count: { amount: 1, upTo: true },
            filters: [{ filter: "attribute", value: "slash" }],
          },
          value: 3000,
          duration: "thisTurn",
        },
      ]);
      expect(result.unparsed).toBe("");
    });

    test("Up to 1 of your Leader or Character cards gains +N power during this battle", () => {
      const result = parseActions(
        "Up to 1 of your Leader or Character cards gains +4000 power during this battle",
      );
      expect(result.parsed).toHaveLength(1);
      expect(result.parsed[0]).toEqual({
        action: "modifyPower",
        target: {
          player: "self",
          zones: ["leader", "character"],
          count: { amount: 1, upTo: true },
        },
        value: 4000,
        duration: "thisBattle",
      });
    });

    test("Up to 1 of your [Name] cards gains +N power during this turn", () => {
      const result = parseActions(
        "Up to 1 of your [Portgas.D.Ace] cards gains +3000 power during this turn",
      );
      expect(result.parsed).toEqual([
        {
          action: "modifyPower",
          target: {
            player: "self",
            zones: ["leader", "character"],
            count: { amount: 1, upTo: true },
            filters: [{ filter: "name", value: "Portgas.D.Ace" }],
          },
          value: 3000,
          duration: "thisTurn",
        },
      ]);
      expect(result.unparsed).toBe("");
    });

    test("Your Leader gains +N power during this battle", () => {
      const result = parseActions("Your Leader gains +3000 power during this battle");
      expect(result.parsed).toHaveLength(1);
      expect(result.parsed[0]).toEqual({
        action: "modifyPower",
        target: { player: "self", zones: ["leader"], count: { amount: 1 } },
        value: 3000,
        duration: "thisBattle",
      });
    });
  });

  describe("Give patterns (opponent, negative power)", () => {
    test("parses the Unicode minus sign used by the official card list", () => {
      const result = parseActions(
        "Give up to 1 of your opponent's Characters \u22122000 power during this turn",
      );

      expect(result.unparsed).toBe("");
      expect(result.parsed[0]).toMatchObject({
        action: "modifyPower",
        value: -2000,
        duration: "thisTurn",
      });
    });

    test("Give up to 1 of your opponent's Characters -N power during this turn", () => {
      const result = parseActions(
        "Give up to 1 of your opponent's Characters -2000 power during this turn",
      );
      expect(result.parsed).toHaveLength(1);
      expect(result.parsed[0]).toEqual({
        action: "modifyPower",
        target: {
          player: "opponent",
          zones: ["character"],
          count: { amount: 1, upTo: true },
        },
        value: -2000,
        duration: "thisTurn",
      });
    });

    test("Give up to 1 of your opponent's Characters -1000 power during this turn", () => {
      const result = parseActions(
        "Give up to 1 of your opponent's Characters -1000 power during this turn",
      );
      expect(result.parsed[0]).toMatchObject({
        action: "modifyPower",
        value: -1000,
        duration: "thisTurn",
      });
    });
  });

  describe("handles 'for every' variable-amount patterns", () => {
    test("parses 'for every card in your hand' pattern", () => {
      const result = parseActions("This Character gains +1000 power for every card in your hand");
      expect(result.parsed[0]).toMatchObject({
        action: "modifyPower",
        value: 1000,
        valuePerCardGroup: {
          size: 1,
          target: {
            player: "self",
            zones: ["hand"],
            count: { amount: "all" },
          },
        },
      });
    });

    test("preserves the divisor and card category for trash scaling", () => {
      const result = parseActions(
        "This Character gains +1000 power for every 5 Events in your trash",
      );
      expect(result.parsed[0]).toMatchObject({
        action: "modifyPower",
        value: 1000,
        valuePerCardGroup: {
          size: 5,
          target: {
            player: "self",
            zones: ["trash"],
            count: { amount: "all" },
            filters: [{ filter: "cardCategory", value: "event" }],
          },
        },
      });
    });
  });

  describe("compound actions with modifyPower", () => {
    test("draw + modifyPower", () => {
      const result = parseActions("draw 1 card and this Character gains +2000 power");
      expect(result.parsed).toHaveLength(2);
      expect(result.parsed[0]).toMatchObject({ action: "draw", amount: 1 });
      expect(result.parsed[1]).toMatchObject({ action: "modifyPower", value: 2000 });
    });

    test("Give -N power. Then, draw", () => {
      const result = parseActions(
        "Give up to 1 of your opponent's Characters -2000 power during this turn. Then, draw 1 card",
      );
      expect(result.parsed).toHaveLength(2);
      expect(result.parsed[0]).toMatchObject({ action: "modifyPower", value: -2000 });
      expect(result.parsed[1]).toMatchObject({ action: "draw", amount: 1 });
    });
  });

  describe("real card integration", () => {
    test("[Counter] Your Leader gains +3000 power during this battle", () => {
      const result = buildCardEffects(
        "[Counter] Your Leader gains +3000 power during this battle.",
      );
      expect(result).toBeDefined();
      const block = result!.effects![0]!;
      expect(block.trigger).toBe("counter");
      expect(block.actions[0]).toEqual({
        action: "modifyPower",
        target: { player: "self", zones: ["leader"], count: { amount: 1 } },
        value: 3000,
        duration: "thisBattle",
      });
    });

    test("[On Play] Give -2000 power during this turn and draw", () => {
      const result = buildCardEffects(
        "[On Play] Give up to 1 of your opponent's Characters -2000 power during this turn and draw 1 card.",
      );
      expect(result).toBeDefined();
      const block = result!.effects![0]!;
      expect(block.trigger).toBe("onPlay");
      expect(block.actions).toHaveLength(2);
      expect(block.actions[0]).toMatchObject({ action: "modifyPower", value: -2000 });
      expect(block.actions[1]).toMatchObject({ action: "draw", amount: 1 });
    });

    test("[Your Turn] This Character gains +3000 power (permanent effect)", () => {
      const result = buildCardEffects(
        "[Your Turn] This Character gains +3000 power.\n[On K.O.] Draw 1 card.",
      );
      expect(result).toBeDefined();
      expect(result!.permanentEffects).toHaveLength(1);
      expect(result!.permanentEffects![0]!.conditions).toEqual([
        { condition: "turn", value: "your" },
      ]);
      expect(result!.permanentEffects![0]!.actions[0]).toMatchObject({
        action: "modifyPower",
        value: 3000,
        duration: "permanent",
      });
      expect(result!.effects).toHaveLength(1);
      expect(result!.effects![0]!.trigger).toBe("onKo");
    });
  });
});

describe("parseActions — modifyPower unsigned values", () => {
  test("give without sign (positive)", () => {
    const result = parseActions(
      "give up to 1 of your opponent's Characters 1000 power during this turn",
    );
    expect(result.parsed).toHaveLength(1);
    expect(result.parsed[0]).toEqual({
      action: "modifyPower",
      target: {
        player: "opponent",
        zones: ["character"],
        count: { amount: 1, upTo: true },
      },
      value: 1000,
      duration: "thisTurn",
    });
  });

  test("gains without sign (positive)", () => {
    const result = parseActions("this Character gains 2000 power");
    expect(result.parsed).toHaveLength(1);
    expect(result.parsed[0]).toMatchObject({
      action: "modifyPower",
      value: 2000,
      duration: "permanent",
    });
  });
});

describe("parseActions — ModifyCostAction", () => {
  test("sets this card's cost while it is in hand", () => {
    const result = parseActions("give this card in your hand 3 cost");
    expect(result).toEqual({
      parsed: [
        {
          action: "setCost",
          target: {
            player: "self",
            zones: ["hand"],
            count: { amount: 1 },
            self: true,
          },
          value: 3,
        },
      ],
      unparsed: "",
    });
  });

  test("Give -2 cost during this turn", () => {
    const result = parseActions(
      "Give up to 1 of your opponent's Characters -2 cost during this turn",
    );
    expect(result.parsed).toHaveLength(1);
    expect(result.parsed[0]).toEqual({
      action: "modifyCost",
      target: {
        player: "opponent",
        zones: ["character"],
        count: { amount: 1, upTo: true },
      },
      value: -2,
      duration: "thisTurn",
    });
    expect(result.unparsed).toBe("");
  });

  test("Give -4 cost", () => {
    const result = parseActions(
      "Give up to 1 of your opponent's Characters -4 cost during this turn",
    );
    expect(result.parsed).toHaveLength(1);
    expect(result.parsed[0]).toMatchObject({
      action: "modifyCost",
      value: -4,
    });
  });

  test("unsigned positive cost", () => {
    const result = parseActions(
      "Give up to 1 of your opponent's Characters 1 cost during this turn",
    );
    expect(result.parsed).toHaveLength(1);
    expect(result.parsed[0]).toMatchObject({
      action: "modifyCost",
      value: 1,
    });
  });

  test("Give -2 cost to 2 Characters", () => {
    const result = parseActions(
      "Give up to 2 of your opponent's Characters -2 cost during this turn",
    );
    expect(result.parsed).toHaveLength(1);
    expect(result.parsed[0]).toMatchObject({
      action: "modifyCost",
      value: -2,
      target: { count: { amount: 2, upTo: true } },
    });
  });

  test("compound: modifyCost + trash", () => {
    const result = parseActions(
      "Give up to 1 of your opponent's Characters -4 cost during this turn and trash 2 cards from your hand",
    );
    expect(result.parsed).toHaveLength(2);
    expect(result.parsed[0]).toMatchObject({ action: "modifyCost", value: -4 });
    expect(result.parsed[1]).toMatchObject({ action: "trashFromHand", amount: 2 });
  });

  test("buildCardEffects: [On Play] modify cost", () => {
    const result = buildCardEffects(
      "[On Play] Give up to 1 of your opponent's Characters -3 cost during this turn.",
    );
    expect(result).toBeDefined();
    const block = result!.effects![0]!;
    expect(block.trigger).toBe("onPlay");
    expect(block.actions[0]).toMatchObject({
      action: "modifyCost",
      value: -3,
      duration: "thisTurn",
    });
  });
});

describe("parseActions — grantKeyword", () => {
  test("this Character gains Rush during this turn without keyword brackets", () => {
    const result = parseActions("this Character gains Rush during this turn");
    expect(result.unparsed).toBe("");
    expect(result.parsed).toEqual([
      {
        action: "grantKeyword",
        target: {
          player: "self",
          zones: ["character"],
          count: { amount: 1 },
          self: true,
        },
        keyword: "rush",
        duration: "thisTurn",
      },
    ]);
  });

  test("this Character gains [Rush] during this turn", () => {
    const result = parseActions("this Character gains [Rush] during this turn");
    expect(result.unparsed).toBe("");
    expect(result.parsed).toEqual([
      {
        action: "grantKeyword",
        target: {
          player: "self",
          zones: ["character"],
          count: { amount: 1 },
          self: true,
        },
        keyword: "rush",
        duration: "thisTurn",
      },
    ]);
  });

  test("this Character gains [Blocker]", () => {
    const result = parseActions("this Character gains [Blocker]");
    expect(result.unparsed).toBe("");
    expect(result.parsed).toEqual([
      {
        action: "grantKeyword",
        target: {
          player: "self",
          zones: ["character"],
          count: { amount: 1 },
          self: true,
        },
        keyword: "blocker",
        duration: "permanent",
      },
    ]);
  });

  test("your Leader gains [Double Attack] during this turn", () => {
    const result = parseActions("your Leader gains [Double Attack] during this turn");
    expect(result.unparsed).toBe("");
    expect(result.parsed).toEqual([
      {
        action: "grantKeyword",
        target: { player: "self", zones: ["leader"], count: { amount: 1 } },
        keyword: "doubleAttack",
        duration: "thisTurn",
      },
    ]);
  });

  test("a typed Character grant uses exact trait matching", () => {
    const result = parseActions(
      "up to 1 of your {Sky Island} type Characters gains [Double Attack] during this turn",
    );
    expect(result.unparsed).toBe("");
    expect(result.parsed).toEqual([
      {
        action: "grantKeyword",
        target: {
          player: "self",
          zones: ["character"],
          count: { amount: 1, upTo: true },
          filters: [{ filter: "trait", value: "Sky Island", match: "exact" }],
        },
        keyword: "doubleAttack",
        duration: "thisTurn",
      },
    ]);
  });

  test("this Character gains [Rush: Character] during this turn", () => {
    const result = parseActions("this Character gains [Rush: Character] during this turn");
    expect(result.unparsed).toBe("");
    expect(result.parsed).toEqual([
      {
        action: "grantKeyword",
        target: {
          player: "self",
          zones: ["character"],
          count: { amount: 1 },
          self: true,
        },
        keyword: "rushCharacter",
        duration: "thisTurn",
      },
    ]);
  });

  test("natural Rush: Character reminder wording", () => {
    expect(
      parseActions("this Character can attack Characters on the turn in which it is played"),
    ).toEqual({
      parsed: [
        {
          action: "grantKeyword",
          target: {
            player: "self",
            zones: ["character"],
            count: { amount: 1 },
            self: true,
          },
          keyword: "rushCharacter",
          duration: "permanent",
        },
      ],
      unparsed: "",
    });
  });

  test("played-turn Leader restriction does not grant Rush", () => {
    expect(
      parseActions("this Character cannot attack a Leader on the turn in which it is played"),
    ).toEqual({
      parsed: [
        {
          action: "cannotAttackTargets",
          attacker: {
            player: "self",
            zones: ["character"],
            count: { amount: 1 },
            self: true,
          },
          filters: [{ filter: "cardCategory", value: "leader" }],
          condition: { condition: "playedThisTurn" },
          duration: "permanent",
        },
      ],
      unparsed: "",
    });
  });

  test("this Leader gain [Banish] during this turn", () => {
    const result = parseActions("this Leader gain [Banish] during this turn");
    expect(result.unparsed).toBe("");
    expect(result.parsed).toEqual([
      {
        action: "grantKeyword",
        target: {
          player: "self",
          zones: ["leader"],
          count: { amount: 1 },
          self: true,
        },
        keyword: "banish",
        duration: "thisTurn",
      },
    ]);
  });
});

describe("parseCompoundKeywordPower", () => {
  test("gains [Double Attack] and +1000 power", () => {
    const result = parseActions("this Character gains [Double Attack] and +1000 power.");
    expect(result.parsed).toHaveLength(2);
    expect(result.parsed[0]).toMatchObject({
      action: "grantKeyword",
      keyword: "doubleAttack",
      duration: "permanent",
    });
    expect(result.parsed[1]).toMatchObject({
      action: "modifyPower",
      value: 1000,
      duration: "permanent",
    });
  });

  test("gains [Rush] and +2000 power during this turn", () => {
    const result = parseActions("this Character gains [Rush] and +2000 power during this turn.");
    expect(result.parsed).toHaveLength(2);
    expect(result.parsed[0]).toMatchObject({
      action: "grantKeyword",
      keyword: "rush",
      duration: "thisTurn",
    });
    expect(result.parsed[1]).toMatchObject({
      action: "modifyPower",
      value: 2000,
      duration: "thisTurn",
    });
  });
});

describe("parseCompoundKeywordCost", () => {
  test("preserves both [Blocker] and the implicit self cost modifier", () => {
    const result = parseActions("this Character gains [Blocker] and +3 cost.");
    expect(result).toEqual({
      parsed: [
        {
          action: "grantKeyword",
          target: {
            player: "self",
            zones: ["character"],
            count: { amount: 1 },
            self: true,
          },
          keyword: "blocker",
          duration: "permanent",
        },
        {
          action: "modifyCost",
          target: {
            player: "self",
            zones: ["character"],
            count: { amount: 1 },
            self: true,
          },
          value: 3,
          duration: "permanent",
        },
      ],
      unparsed: "",
    });
  });
});

describe("parseCompoundPowerCost", () => {
  test("preserves the implicit self target for both permanent modifiers", () => {
    const result = parseActions("this Character gains +2000 power and +5 cost.");
    expect(result).toEqual({
      parsed: [
        {
          action: "modifyPower",
          target: {
            player: "self",
            zones: ["character"],
            count: { amount: 1 },
            self: true,
          },
          value: 2000,
          duration: "permanent",
        },
        {
          action: "modifyCost",
          target: {
            player: "self",
            zones: ["character"],
            count: { amount: 1 },
            self: true,
          },
          value: 5,
          duration: "permanent",
        },
      ],
      unparsed: "",
    });
  });
});

describe("trait-qualified Leader target", () => {
  test("preserves the trait restriction on a Leader power modifier", () => {
    const result = parseActions(
      'Your "Supernovas" type Leader gains +1000 power until the end of your opponent\'s next turn.',
    );
    expect(result).toEqual({
      parsed: [
        {
          action: "modifyPower",
          target: {
            player: "self",
            zones: ["leader"],
            count: { amount: 1 },
            filters: [{ filter: "trait", value: "Supernovas", match: "exact" }],
          },
          value: 1000,
          duration: "untilEndOfOpponentNextTurn",
        },
      ],
      unparsed: "",
    });
  });
});

describe("setPower action", () => {
  test("set this Character's power to 0", () => {
    const result = parseActions("set this Character's power to 0");
    expect(result.parsed).toHaveLength(1);
    expect(result.parsed[0]).toMatchObject({
      action: "setPower",
      value: 0,
      duration: "permanent",
    });
    expect(result.unparsed).toBe("");
  });

  test("set this Leader's power to 5000 during this turn", () => {
    const result = parseActions("set this Leader\u2019s power to 5000 during this turn");
    expect(result.parsed).toHaveLength(1);
    expect(result.parsed[0]).toMatchObject({
      action: "setPower",
      value: 5000,
      duration: "thisTurn",
    });
  });
});

test("EB04-048 preserves both scaled permanent stats and its paid On Play draw", () => {
  const effects = buildCardEffects(
    'If your Leader\'s type includes "CP", this Character gains +1000 power and +2 cost for every 5 cards in your trash.\n[On Play] You may trash 1 of your Characters: Draw 1 card.',
  );
  expect(effects?.permanentEffects?.[0]?.actions).toEqual([
    expect.objectContaining({
      action: "modifyPower",
      value: 1000,
      valuePerCardGroup: expect.objectContaining({ size: 5 }),
    }),
    expect.objectContaining({
      action: "modifyCost",
      value: 2,
      valuePerCardGroup: expect.objectContaining({ size: 5 }),
    }),
  ]);
  expect(effects?.effects?.[0]).toMatchObject({
    trigger: "onPlay",
    costs: [{ cost: "trashCharacter", amount: 1 }],
    actions: [{ action: "draw", player: "self", amount: 1 }],
  });
});

describe("copying Leader power", () => {
  test("copies current power when the source text does not say base power", () => {
    const result = parseActions(
      "This Character's base power becomes the same as your opponent's Leader during this turn.",
    );
    expect(result.parsed).toEqual([
      {
        action: "copyPower",
        target: { player: "opponent", zones: ["leader"], count: { amount: 1 } },
        duration: "thisTurn",
      },
    ]);
    expect(result.unparsed).toBe("");
  });

  test("preserves explicit source base power", () => {
    const result = parseActions(
      "This Character's base power becomes the same as your Leader's base power.",
    );
    expect(result.parsed).toEqual([
      {
        action: "setBasePowerFrom",
        target: { player: "self", zones: ["character"], count: { amount: 1 }, self: true },
        source: { player: "self", zones: ["leader"], count: { amount: 1 } },
        duration: "permanent",
      },
    ]);
    expect(result.unparsed).toBe("");
  });
});
