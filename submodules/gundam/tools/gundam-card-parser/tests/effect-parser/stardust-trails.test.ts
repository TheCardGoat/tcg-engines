import { describe, expect, test } from "vite-plus/test";
import { parseEffect } from "../../scripts/parseEffect.ts";

describe("printed commands and compact keyword spacing", () => {
  test.each(["Main", "Action"])(
    "pairs from trash only after the %s instruction finishes",
    (timing) => {
      const [effect] = parseEffect(
        `【${timing}】Choose 1 enemy Unit with 3 or less HP. Rest it. After activating this card's 【${timing}】, you may pair this card from your trash with one of your (MF) Units.\n【Pilot】[Schwarz Bruder]`,
        "command",
      );
      expect(effect).toMatchObject({
        type: "command",
        activation: { timing: [timing.toLowerCase()] },
        directives: [
          {
            action: {
              action: "rest",
              target: {
                owner: "opponent",
                attributeFilters: [{ attribute: "hp", comparison: "lte", value: 3 }],
              },
            },
          },
        ],
        afterResolution: [
          {
            optional: true,
            action: {
              action: "pairSourceFromZone",
              requiredZone: "trash",
              target: {
                owner: "friendly",
                cardType: "unit",
                attributeFilters: [{ attribute: "trait", comparison: "includes", value: "mf" }],
              },
            },
          },
        ],
      });
    },
  );
  test("keeps both targeting groups in a single modal damage choice", () => {
    const [effect] = parseEffect(
      "【Action】When playing this card, choose 1 of the following effects and activate it：\n■Choose 1 enemy Unit that is Lv.2 or lower. Destroy it.\n■Choose 1 friendly Unit and 1 enemy Unit that is Lv.5 or higher. Deal 2 damage to them.",
      "command",
    );
    expect(effect?.directives).toMatchObject([
      {
        kind: "chooseOne",
        options: [
          {},
          {
            directives: [
              {
                action: {
                  action: "resolveThenQueue",
                  followUp: {
                    directives: [
                      {
                        action: {
                          action: "dealDamage",
                          amount: 2,
                          target: { owner: "friendly", cardType: "unit", count: 1 },
                        },
                      },
                      {
                        sharesTargetChoiceWithPrevious: true,
                        action: {
                          action: "dealDamage",
                          amount: 2,
                          target: {
                            owner: "opponent",
                            cardType: "unit",
                            count: 1,
                            attributeFilters: [{ attribute: "level", comparison: "gte", value: 5 }],
                          },
                        },
                      },
                    ],
                  },
                },
              },
            ],
          },
        ],
      },
    ]);
  });
  test("requires both targets for an active Unit rest instruction", () => {
    const [effect] = parseEffect(
      "【Main】Choose 1 active friendly (Earth Federation) Unit and 1 active enemy Unit. Rest them.",
      "command",
    );
    expect(effect?.directives[1]).toMatchObject({
      sharesTargetChoiceWithPrevious: true,
      action: { action: "rest", target: { owner: "opponent", state: "active" } },
    });
  });
  test.each(["Blocker", "High-Maneuver", "First Strike", "Repair 2", "Breach 1"])(
    "recognizes compact %s text inside an ability without adding a printed keyword",
    (keyword) => {
      const text = `【During Pair】This Unit gains<${keyword}>.`;
      const [effect] = parseEffect(text, "unit");
      expect(effect?.directives).toEqual(
        parseEffect(text.replace("gains<", "gains <"), "unit")[0]?.directives,
      );
      expect(effect).toMatchObject({
        activation: { conditions: [{ type: "duringPair" }] },
        directives: [{ action: { action: "grantKeyword" } }],
      });
    },
  );
});

test("distinguishes attack targets from blockers", () => {
  expect(parseEffect("【Once per Turn】When this Unit is attacked, draw 1.", "unit")).toMatchObject(
    [
      {
        activation: {
          timing: ["attack"],
          conditions: [{ type: "eventAttackTargetsSelf" }],
          restrictions: [{ type: "oncePerTurn" }],
        },
      },
    ],
  );
  expect(
    parseEffect("【Once per Turn】When this Unit activates<Blocker>, set it as active.", "pilot"),
  ).toMatchObject([
    {
      activation: {
        timing: ["onBlocked"],
        conditions: [{ type: "eventSourceIsSelf" }],
        restrictions: [{ type: "oncePerTurn" }],
      },
    },
  ]);
});

test("scopes a ready restriction to the enemy player's own effects", () => {
  expect(
    parseEffect("【During Pair】Enemy Units can't be set as active by enemy effects.", "unit"),
  ).toMatchObject([
    {
      type: "constant",
      activation: { conditions: [{ type: "duringPair" }] },
      directives: [
        {
          action: {
            action: "restrictUnit",
            target: { owner: "opponent", cardType: "unit", count: "all" },
            restrictions: ["cannotReadyByOwnEffect"],
          },
        },
      ],
    },
  ]);
});

test("stages the Shield before checking both the turn and the paired Pilot", () => {
  const [effect] = parseEffect(
    "【Deploy】Add 1 of your Shields to your hand. Then, if it is your turn and you have a (Neo Zeon) Unit paired with a Pilot that is Lv.3 or lower in play, choose 1 enemy Unit with<Blocker> and 3 or less AP. Destroy it.",
    "base",
  );
  expect(effect?.directives).toMatchObject([
    {
      action: {
        action: "resolveThenQueue",
        first: { action: "addShieldToHand", count: 1 },
        followUp: {
          directives: [
            {
              condition: {
                type: "and",
                conditions: [
                  { type: "isTurn", whose: "friendly" },
                  {
                    type: "unitCount",
                    hasTrait: "neo zeon",
                    attributeFilters: [
                      { attribute: "pairedPilotLevel", comparison: "lte", value: 3 },
                    ],
                  },
                ],
              },
              thenDirectives: [
                {
                  action: {
                    action: "destroy",
                    target: {
                      owner: "opponent",
                      hasKeyword: "Blocker",
                      attributeFilters: [{ attribute: "ap", comparison: "lte", value: 3 }],
                    },
                  },
                },
              ],
            },
          ],
        },
      },
    },
  ]);
});

test("bounds a choice by a separate friendly keyword filter", () => {
  const [effect] = parseEffect(
    "【Main】/【Action】Choose a number of enemy Units up to the number of white Units with<Blocker> you have in play. They get AP-2 during this turn.",
    "command",
  );
  expect(effect?.directives).toMatchObject([
    {
      action: {
        action: "statModifier",
        amount: -2,
        target: {
          owner: "opponent",
          count: {
            min: 1,
            maxMatching: {
              owner: "friendly",
              hasKeyword: "Blocker",
              attributeFilters: [{ attribute: "color", value: "white" }],
            },
          },
        },
      },
    },
  ]);
});
test("uses one replacement amount against the chosen Unit", () => {
  const [effect] = parseEffect(
    "【Action】Choose 1 enemy Unit. It gets AP-2 during this battle. If it has<High-Maneuver>, AP-6 instead.",
    "command",
  );
  expect(effect?.directives).toMatchObject([
    {
      action: {
        action: "statModifier",
        amount: -2,
        duration: "thisBattle",
        insteadIfKeyword: { keyword: "HighManeuver", amount: -6 },
      },
    },
  ]);
});

test("keeps the affected Unit separate from the cards it counts", () => {
  const [ap] = parseEffect(
    "Increase this Unit's AP by an amount equal to the number of cards in your hand.",
    "unit",
  );
  expect(ap?.directives).toMatchObject([
    {
      action: {
        action: "statModifierByCount",
        stat: "ap",
        amountPerMatch: 1,
        countFilter: { owner: "friendly", zone: "hand" },
        target: { owner: "self" },
      },
    },
  ]);
  const [breach] = parseEffect(
    "【When Paired】During this turn, this Unit gains the same number of<Breach 1> as the number of (Neo Zeon)/(Long-Range Weapon) Units you have in play.",
    "pilot",
  );
  expect(breach?.directives).toMatchObject([
    {
      action: {
        action: "grantKeyword",
        keyword: "Breach",
        keywordValue: 1,
        duration: "thisTurn",
        countFilter: {
          owner: "friendly",
          cardType: "unit",
          attributeFilters: [{ attribute: "or" }],
        },
        target: { owner: "self" },
      },
    },
  ]);
});
test("applies the attack restriction to the same group as the ready effect", () => {
  const [effect] = parseEffect(
    "【Activate･Main】【Once per Turn】④：Set all your (Dianna Counter)/(Militia) Units with<Blocker> as active. They can't attack during this turn.",
    "unit",
  );
  expect(effect?.directives).toMatchObject([
    {
      action: {
        action: "setActive",
        target: {
          owner: "friendly",
          hasKeyword: "Blocker",
          attributeFilters: [{ attribute: "or" }],
          count: "all",
        },
        cantAttackDuration: "thisTurn",
      },
    },
  ]);
});

test("scopes paid Unit costs and draws to this turn before choosing targets", () => {
  const [attack] = parseEffect(
    "【Attack】If you have paid a total of ③ or more for your Units' effects this turn, choose 1 enemy Unit. It gets AP-5 during this battle.",
    "unit",
  );
  expect(attack?.activation.conditions).toEqual([
    { type: "unitEffectResourcesPaidThisTurn", minimum: 3 },
  ]);
  expect(attack?.directives).toMatchObject([
    {
      action: {
        action: "statModifier",
        stat: "ap",
        amount: -5,
        target: { owner: "opponent", cardType: "unit", count: 1 },
      },
    },
  ]);
  const [act] = parseEffect(
    "【Activate･Action】【Once per Turn】If you have drawn with an effect during this turn, choose 1 of your Units. It recovers 2 HP.",
    "pilot",
  );
  expect(act?.activation).toMatchObject({
    timing: ["activate:action"],
    conditions: [{ type: "drewByEffectThisTurn" }],
    restrictions: [{ type: "oncePerTurn" }],
  });
  expect(act?.directives).toMatchObject([
    {
      action: {
        action: "recoverHP",
        amount: 2,
        target: { owner: "friendly", cardType: "unit", count: 1 },
      },
    },
  ]);
});
test("places the rested Resource before choosing an eligible one to ready", () => {
  const [effect] = parseEffect(
    "【Main】Place 1 rested Resource. Then, if you have not set one of your Resources as active with an effect this turn, choose a number of your Resources equal to the number of enemy players. Set them as active.",
    "command",
  );
  expect(effect?.directives).toMatchObject([
    {
      action: {
        action: "resolveThenQueue",
        first: { action: "placeResource", state: "rested" },
        followUp: {
          directives: [
            {
              condition: { type: "hasNotReadiedOwnResourceByEffectThisTurn" },
              thenDirectives: [
                {
                  action: {
                    action: "setActive",
                    target: {
                      owner: "friendly",
                      zone: "resourceArea",
                      cardType: "resource",
                      count: 1,
                    },
                  },
                },
              ],
            },
          ],
        },
      },
    },
  ]);
});

test("distinguishes any damage from effect damage while attacking", () => {
  const [unit] = parseEffect(
    "【Once per Turn】During your turn, when this Unit destroys an enemy Unit with damage, deal 1 damage to all enemy Units with 3 or less AP.",
    "unit",
  );
  expect(unit?.activation).toMatchObject({
    timing: ["onDestroyByBattle", "onUnitDestroyedByEffectDamage"],
    conditions: [
      { type: "isTurn", whose: "friendly" },
      { type: "eventSourceIsSelf" },
      { type: "eventDefeatedCardMatches", target: { owner: "opponent", cardType: "unit" } },
    ],
    restrictions: [{ type: "oncePerTurn" }],
  });
  const [pilot] = parseEffect(
    "【Once per Turn】When an enemy Unit is destroyed with effect damage while this Unit is attacking, draw 1.",
    "pilot",
  );
  expect(pilot?.activation).toMatchObject({
    timing: ["onUnitDestroyedByEffectDamage"],
    conditions: [
      { type: "selfIsAttacking" },
      { type: "eventDefeatedCardMatches", target: { owner: "opponent", cardType: "unit" } },
    ],
    restrictions: [{ type: "oncePerTurn" }],
  });
});
test("checks Pair history before the Base is rested", () => {
  const [base] = parseEffect(
    "【Activate･Main】Rest this Base：If a friendly Unit paired with a Pilot has destroyed an enemy Unit with battle damage this turn, choose 1 enemy Unit that is Lv.4 or lower. Deal 1 damage to it.",
    "base",
  );
  expect(base).toMatchObject({
    cost: { restSelf: true },
    activation: { conditions: [{ type: "pairedUnitDestroyedEnemyInBattleThisTurn" }] },
    directives: [
      {
        action: {
          action: "dealDamage",
          amount: 1,
          target: {
            owner: "opponent",
            attributeFilters: [{ attribute: "level", comparison: "lte", value: 4 }],
          },
        },
      },
    ],
  });
});

test("one optional choose instruction needs both sides for damage (Q522)", () => {
  const [card] = parseEffect(
    "【Deploy】You may choose 1 of your Units and 1 enemy Unit. Deal 1 damage to them.",
    "unit",
  );
  expect(card?.directives).toMatchObject([
    {
      action: {
        action: "dealDamage",
        amount: 1,
        target: { owner: "friendly", cardType: "unit", count: 1 },
      },
      optional: true,
    },
    {
      action: {
        action: "dealDamage",
        amount: 1,
        target: { owner: "opponent", cardType: "unit", count: 1 },
      },
      dependsOnPrevious: true,
      sharesTargetChoiceWithPrevious: true,
    },
  ]);
});
test.each([
  "【Action】Choose 1 friendly Base and 1 enemy Unit with 3 or less HP. Rest them.",
  "【Deploy】Choose 1 of your active (League Militaire) Units and 1 enemy Unit that is Lv.3 or lower. Rest them.",
])("preserves joint rest selection in %s", (text) => {
  const [card] = parseEffect(text, text.startsWith("【Action") ? "command" : "unit");
  expect(card?.directives).toMatchObject([
    { action: { action: "rest", target: { owner: "friendly", count: 1 } } },
    {
      action: { action: "rest", target: { owner: "opponent", count: 1 } },
      sharesTargetChoiceWithPrevious: true,
    },
  ]);
});

describe("Battle damage and Bases", () => {
  test("requires both this damage recipient and a rested friendly AEUG Unit", () => {
    const [effect] = parseEffect(
      "【Once per Turn】When this Base receives battle damage while you have a rested (AEUG) Unit in play, choose 1 enemy Unit. Deal 1 damage to it.",
      "base",
    );
    expect(effect).toMatchObject({
      activation: {
        timing: ["onBattleDamageReceived"],
        conditions: [
          { type: "unitCount", state: "rested", owner: "friendly", hasTrait: "aeug", count: 1 },
          { type: "eventCardIsSelf" },
        ],
        restrictions: [{ type: "oncePerTurn" }],
      },
      directives: [
        {
          action: {
            action: "dealDamage",
            amount: 1,
            target: { owner: "opponent", cardType: "unit", count: 1 },
          },
        },
      ],
    });
  });
  test("keeps the Shield condition around the printed Base token", () => {
    const [effect] = parseEffect(
      "【Destroyed】If you have any Shields in play, deploy 1 [Axis]((Neo Zeon)･AP0･HP5) Base token.",
      "base",
    );
    expect(effect).toMatchObject({
      activation: { timing: ["destroyed"] },
      directives: [
        {
          condition: { type: "shieldCount", owner: "friendly", comparison: "gte", count: 1 },
          thenDirectives: [{ action: { action: "deployBaseToken", printedCardNumber: "T-037" } }],
        },
      ],
    });
  });
});

describe("token deployment instructions", () => {
  test("preserves each name, nested traits and rested state in both options", () => {
    const [card] = parseEffect(
      "【Main】Deploy 1 rested [Turn X (Arms)]((Ghingnham Fleet) (Long-Range Weapon)･AP2･HP3) Unit token or 1 rested [Turn X (Legs)]((Ghingnham Fleet) (Long-Range Weapon)･AP3･HP2) Unit token.",
      "command",
    );
    expect(card?.directives).toMatchObject([
      {
        kind: "chooseOne",
        options: [
          {
            label: "Turn X (Arms)",
            directives: [
              {
                action: {
                  action: "deployToken",
                  token: {
                    name: "Turn X (Arms)",
                    traits: ["ghingnham fleet", "long-range weapon"],
                    ap: 2,
                    hp: 3,
                    deployState: "rested",
                  },
                },
              },
            ],
          },
          {
            label: "Turn X (Legs)",
            directives: [
              {
                action: {
                  action: "deployToken",
                  token: {
                    name: "Turn X (Legs)",
                    traits: ["ghingnham fleet", "long-range weapon"],
                    ap: 3,
                    hp: 2,
                    deployState: "rested",
                  },
                },
              },
            ],
          },
        ],
      },
    ]);
  });
  test("keeps separate recipients after destroying a Unit", () => {
    const [card] = parseEffect(
      "【Main】Choose 1 enemy Unit that is Lv.4 or lower. Destroy it. Then, deploy 1 [Sazabi]((Neo Zeon)･AP4･HP4) Unit token. The destroyed Unit's owner deploys 1 [Nu Gundam]((Londo Bell)･AP3･HP3･<First Strike>) Unit token.",
      "command",
    );
    expect(card?.directives).toMatchObject([
      { action: { action: "destroy" } },
      { action: { action: "deployToken", token: { name: "Sazabi" } } },
      {
        action: {
          action: "deployToken",
          recipient: "destroyedUnitOwner",
          token: { name: "Nu Gundam", keywordEffects: [{ keyword: "FirstStrike" }] },
        },
      },
    ]);
  });
});
test("Turn X requires a rested token and deploys both parts on the same condition", () => {
  const parsed = parseEffect(
    "Enemy Units choose one of your rested Unit tokens as their attack target if possible when attacking.\n【Attack】If you have no (Ghingnham Fleet) Unit tokens in play, deploy 1 rested [Turn X (Arms)]((Ghingnham Fleet) (Long-Range Weapon)･AP2･HP3) Unit token and 1 rested [Turn X (Legs)]((Ghingnham Fleet) (Long-Range Weapon)･AP3･HP2) Unit token.",
    "unit",
  );
  expect(parsed).toMatchObject([
    {
      type: "constant",
      directives: [
        {
          action: {
            action: "forceAttackTarget",
            attackTarget: { owner: "friendly", cardType: "unit", state: "rested", isToken: true },
          },
        },
      ],
    },
    {
      activation: { timing: ["attack"] },
      directives: [
        {
          condition: {
            type: "unitCount",
            owner: "friendly",
            hasTrait: "ghingnham fleet",
            comparison: "eq",
            count: 0,
            isToken: true,
          },
          thenDirectives: [
            {
              action: {
                action: "deployToken",
                token: { name: "Turn X (Arms)", deployState: "rested" },
              },
            },
            {
              action: {
                action: "deployToken",
                token: { name: "Turn X (Legs)", deployState: "rested" },
              },
            },
          ],
        },
      ],
    },
  ]);
});

describe("defensive constant effects", () => {
  test("Full Armor Unicorn compares both current AP values before spending its protection", () => {
    const [look, protection] = parseEffect(
      "【Deploy】Look at the top 3 cards of your deck. You may reveal a number of cards equal to the number of enemy players among them and add them to your hand. Return the remaining cards randomly to the bottom of your deck.\n【During Pair】【Once per Turn】When this Unit would receive battle damage from an enemy Unit with AP equal to or less than it, it doesn't receive that damage.",
      "unit",
    );
    expect(look).toMatchObject({
      directives: [
        { action: { action: "lookAtTopDeck", tutorFilter: { owner: "friendly", count: 1 } } },
      ],
    });
    expect(protection).toMatchObject({
      type: "constant",
      activation: { conditions: [{ type: "duringPair" }], restrictions: [{ type: "oncePerTurn" }] },
      directives: [
        {
          action: {
            action: "preventDamage",
            damageType: "battle",
            unitFilter: {
              owner: "opponent",
              attributeFilters: [
                { attribute: "ap", comparison: "lte", value: { ref: "source", stat: "ap" } },
              ],
            },
          },
        },
      ],
    });
  });
  test("Acguy checks the recipient's HP, not the damage amount", () => {
    const [card] = parseEffect(
      "During your opponent's turn, while this Unit is rested, friendly (Marine) Units with 2 or less HP can't receive enemy effect damage.",
      "unit",
    );
    expect(card).toMatchObject({
      activation: { conditions: [{ type: "isTurn", whose: "opponent" }, { type: "selfIsRested" }] },
      directives: [
        {
          action: {
            action: "preventDamage",
            source: "enemy",
            damageType: "effect",
            target: {
              owner: "friendly",
              cardType: "unit",
              attributeFilters: [
                { attribute: "trait", comparison: "includes", value: "marine" },
                { attribute: "hp", comparison: "lte", value: 2 },
              ],
            },
          },
        },
      ],
    });
  });
  test("Duo uses the linked Unit's level for both sources of damage to a Base", () => {
    const [, card] = parseEffect(
      "【Burst】Add this card to your hand.\n【During Link】While this Unit is rested, friendly Bases can't receive damage from enemy Units whose Lv. are equal to or lower than this Unit.",
      "pilot",
    );
    expect(card).toMatchObject({
      activation: { conditions: [{ type: "duringLink" }, { type: "selfIsRested" }] },
      directives: [
        {
          action: {
            action: "preventDamage",
            target: { owner: "friendly", cardType: "base" },
            unitFilter: {
              owner: "opponent",
              cardType: "unit",
              attributeFilters: [
                { attribute: "level", comparison: "lte", value: { ref: "source", stat: "level" } },
              ],
            },
          },
        },
      ],
    });
  });
});
test("Char's Z'Gok counts other friendly Marines and returns only a chosen low-level enemy", () => {
  expect(
    parseEffect(
      "【During Pair】While 2 or more other friendly (Marine) Units are in play, enemy Units can't choose this Unit as their attack target.\n【Deploy】If another friendly (Marine) Unit is in play, choose 1 enemy Unit that is Lv.2 or lower. Return it to the bottom of its owner's deck.",
      "unit",
    ),
  ).toMatchObject([
    {
      activation: {
        conditions: [
          { type: "duringPair" },
          {
            type: "unitCount",
            owner: "friendly",
            excludeSelf: true,
            hasTrait: "marine",
            count: 2,
            comparison: "gte",
          },
        ],
      },
      directives: [
        {
          action: {
            action: "restrictUnit",
            target: { owner: "self" },
            restrictions: ["cannotBeAttacked"],
          },
        },
      ],
    },
    {
      activation: {
        timing: ["deploy"],
        conditions: [
          { type: "unitCount", owner: "friendly", excludeSelf: true, hasTrait: "marine", count: 1 },
        ],
      },
      directives: [
        {
          action: {
            action: "returnToDeck",
            position: "bottom",
            target: {
              owner: "opponent",
              cardType: "unit",
              count: 1,
              attributeFilters: [{ attribute: "level", comparison: "lte", value: 2 }],
            },
          },
        },
      ],
    },
  ]);
});

describe("private searches", () => {
  test("one conditional search with two eligible traits and a level limit", () => {
    const [card] = parseEffect(
      "<High-Maneuver> (This Unit can't be blocked.)\n【Deploy】If there are 4 or more (Gjallarhorn) cards in your trash, look at the top 4 cards of your deck. You may deploy 1 (Gjallarhorn)/(Tekkadan) Unit card that is Lv.6 or lower among them. Return the remaining cards randomly to the bottom of your deck.",
      "unit",
    );
    expect(card?.directives).toMatchObject([
      {
        condition: {
          type: "cardInZone",
          owner: "friendly",
          zone: "trash",
          hasTrait: "gjallarhorn",
          count: 4,
        },
        thenDirectives: [
          {
            action: {
              action: "lookAtTopDeck",
              count: 4,
              tutorDestination: "battleArea",
              randomizeRemainingToBottom: true,
              tutorFilter: {
                cardType: "unit",
                attributeFilters: [
                  { attribute: "or", filters: [{ value: "gjallarhorn" }, { value: "tekkadan" }] },
                  { attribute: "level", comparison: "lte", value: 6 },
                ],
              },
            },
          },
        ],
      },
    ]);
  });
  test("pairs directly from the mandatory look", () => {
    const [card] = parseEffect(
      "【Deploy】Look at the top 4 cards of your deck. You may pair 1 (Biological CPU) Pilot card among them with this Unit. Return the remaining cards randomly to the bottom of your deck.",
      "unit",
    );
    expect(card?.directives).toMatchObject([
      {
        action: {
          action: "lookAtTopDeck",
          count: 4,
          tutorDestination: "pair",
          randomizeRemainingToBottom: true,
          tutorFilter: {
            cardType: "pilot",
            attributeFilters: [{ attribute: "trait", value: "biological cpu" }],
          },
        },
      },
    ]);
  });
  test("restricts eligible Pilots by the paired Unit's level", () => {
    const [, card] = parseEffect(
      "【Burst】Add this card to your hand.\n【When Paired】Look at the top 5 cards of your deck. You may reveal 1 Pilot card whose Lv. is equal to or lower than this Unit among them and add it to your hand. Return the remaining cards randomly to the bottom of your deck.",
      "pilot",
    );
    expect(card?.directives).toMatchObject([
      {
        action: {
          tutorFilter: {
            cardType: "pilot",
            attributeFilters: [
              { attribute: "level", comparison: "lte", value: { ref: "source", stat: "level" } },
            ],
          },
        },
      },
    ]);
  });
});

test("Final Duty performs the destruction before its untraited level 4 search", () => {
  expect(
    parseEffect(
      "【Main】Choose 1 of your Units. Destroy it. If you do, look at the top 4 cards of your deck. You may deploy 1 Unit card that is Lv.4 or lower among them. Return the remaining cards randomly to the bottom of your deck.",
      "command",
    ),
  ).toMatchObject([
    {
      directives: [
        {
          action: {
            action: "resolveThenQueue",
            first: { action: "destroy", target: { owner: "friendly", cardType: "unit", count: 1 } },
            followUp: {
              directives: [
                {
                  action: {
                    action: "lookAtTopDeck",
                    count: 4,
                    tutorDestination: "battleArea",
                    tutorFilter: {
                      cardType: "unit",
                      attributeFilters: [{ attribute: "level", comparison: "lte", value: 4 }],
                    },
                  },
                },
              ],
            },
          },
        },
      ],
    },
  ]);
});
test("GP02A destroys an enemy Base and uses all remaining cards for trash, even if no card is selected", () => {
  expect(
    parseEffect(
      "【When Paired】If there are 10 or more (Zeon) Unit cards in your trash, destroy every enemy player's Base.\n【Destroyed】Look at the top 3 cards of your deck. You may reveal 1 (Delaz Fleet) Unit card among them and add it to your hand. Place the remaining cards into your trash.",
      "unit",
    ),
  ).toMatchObject([
    {
      directives: [
        {
          condition: { type: "cardInZone", cardType: "unit", count: 10 },
          thenDirectives: [
            {
              action: {
                action: "destroy",
                target: { owner: "opponent", cardType: "base", count: "all" },
              },
            },
          ],
        },
      ],
    },
    {
      directives: [
        {
          action: {
            action: "lookAtTopDeck",
            return: "trash",
            count: 3,
            tutorFilter: { cardType: "unit", attributeFilters: [{ value: "delaz fleet" }] },
          },
        },
      ],
    },
  ]);
});
describe("Raging Onslaught and paired Pilots", () => {
  const lowShields = {
    type: "or",
    conditions: [
      { type: "shieldCount", owner: "friendly", comparison: "lte", count: 3 },
      { type: "shieldCount", owner: "opponent", comparison: "lte", count: 3 },
    ],
  };
  test("Ple-Twelve replaces the top card destination after a private look", () => {
    const [look] = parseEffect(
      "【When Linked】Look at the top 2 cards of your deck and return 1 to the top. Place the remaining card into your trash. If there is a player with 3 or less Shields, add the card to your hand instead of returning it to your deck.",
      "pilot",
    );
    expect(look).toMatchObject({
      activation: { timing: ["whenLinked"] },
      directives: [
        {
          condition: lowShields,
          thenDirectives: [
            {
              action: {
                action: "lookAtTopDeck",
                return: "trash",
                count: 2,
                tutorRequired: true,
                revealTutor: false,
              },
            },
          ],
          elseDirectives: [
            {
              action: {
                action: "lookAtTopDeck",
                return: "chooseTop",
                count: 2,
                remainingDestination: "trash",
              },
            },
          ],
        },
      ],
    });
  });
  test("Banshee filters the recovery before the discard", () => {
    const [recovery] = parseEffect(
      "【Destroyed】If there is a player with 3 or less Shields, choose 1 Unit card that is Lv.6 or higher from your trash. Add it to your hand. If you do, discard 1.",
      "unit",
    );
    expect(recovery).toMatchObject({
      activation: { timing: ["destroyed"], conditions: [lowShields] },
      directives: [
        {
          action: {
            action: "resolveThenQueue",
            first: {
              action: "addFromTrash",
              target: {
                owner: "friendly",
                zone: "trash",
                cardType: "unit",
                attributeFilters: [{ attribute: "level", comparison: "gte", value: 6 }],
              },
            },
            followUp: { directives: [{ action: { action: "discard", count: 1 } }] },
          },
        },
      ],
    });
  });
  test("Neo checks either of the host's traits and compares the paired Unit's AP", () => {
    const [damage] = parseEffect(
      "【When Paired】If this is a (Phantom Pain)/(Orb) Unit, choose 1 enemy Unit whose AP is equal to or less than this Unit. Deal 1 damage to it.",
      "pilot",
    );
    expect(damage).toMatchObject({
      activation: {
        timing: ["whenPaired"],
        conditions: [
          {
            type: "or",
            conditions: [
              { type: "selfHasTrait", trait: "phantom pain" },
              { type: "selfHasTrait", trait: "orb" },
            ],
          },
        ],
      },
      directives: [
        {
          action: {
            action: "dealDamage",
            amount: 1,
            target: {
              owner: "opponent",
              attributeFilters: [
                { attribute: "ap", comparison: "lte", value: { ref: "source", stat: "ap" } },
              ],
            },
          },
        },
      ],
    });
  });
});

test("GFreD gains a delayed end-of-turn choice only on a qualified deployment", () => {
  const [, grant] = parseEffect(
    "【Activate･Main】【Once per Turn】②, rest this Unit：Choose 1 (Alphacide) Unit card that is Lv.5 or lower from your trash. Deploy it.\n【Deploy】If another friendly (Alphacide) Unit is in play, this Unit gains the following effect during this turn:\n\r\n■At the end of the turn, choose 2 of your Resources. Set them as active.",
    "unit",
  );
  expect(grant).toMatchObject({
    activation: {
      timing: ["deploy"],
      conditions: [{ type: "unitCount", excludeSelf: true, hasTrait: "alphacide", count: 1 }],
    },
    directives: [
      {
        action: {
          action: "createDelayedTrigger",
          eventType: "turnEnded",
          duration: "thisTurn",
          eventCardFilter: { owner: "self", cardType: "unit" },
          effect: {
            directives: [
              {
                action: {
                  action: "setActive",
                  target: { owner: "friendly", zone: "resourceArea", count: 2 },
                },
              },
            ],
          },
        },
      },
    ],
  });
});
test("Val Walo checks the trait of the card moved by this effect, including a non-Unit", () => {
  const [continuous, deploy] = parseEffect(
    "While there are 5 or more (Zeon) Unit cards in your trash, this Unit gains<High-Maneuver>.\n\r\n(This Unit can't be blocked.)\n【Deploy】Place the top card of your deck into your trash. If you place a (Zeon) card with this effect, choose 1 enemy Unit with 4 or less AP. Rest it.",
    "unit",
  );
  expect(continuous).toMatchObject({
    activation: {
      conditions: [{ type: "cardInZone", cardType: "unit", hasTrait: "zeon", count: 5 }],
    },
    directives: [{ action: { action: "grantKeyword", keyword: "HighManeuver" } }],
  });
  expect(deploy).toMatchObject({
    directives: [
      {
        action: {
          action: "millDeck",
          count: 1,
          ifMilledTrait: {
            trait: "zeon",
            followUp: {
              directives: [
                {
                  action: {
                    action: "rest",
                    target: {
                      owner: "opponent",
                      cardType: "unit",
                      count: 1,
                      attributeFilters: [{ attribute: "ap", comparison: "lte", value: 4 }],
                    },
                  },
                },
              ],
            },
          },
        },
      },
    ],
  });
});

test("Infinite Justice completes its optional exile before choosing an active enemy", () => {
  const [deploy] = parseEffect(
    "【Deploy】You may choose 3 Unit cards from your trash. Exile them from the game. If you do, choose 1 active enemy Unit. Return it to its owner's hand.",
    "unit",
  );
  expect(deploy).toMatchObject({
    directives: [
      {
        optional: true,
        action: {
          action: "resolveThenQueue",
          first: {
            action: "exile",
            target: { zone: "trash", cardType: "unit", owner: "friendly", count: 3 },
          },
          followUp: {
            directives: [
              {
                action: {
                  action: "returnToHand",
                  target: { owner: "opponent", state: "active", count: 1 },
                },
              },
            ],
          },
        },
      },
    ],
  });
});

test.each(["Attack", "Deploy"])(
  "the opponent chooses two cards from their own trash at %s",
  (timing) => {
    const [effect] = parseEffect(
      `【${timing}】Choose 1 enemy player. That player chooses 2 Unit cards from their trash. Exile them from the game.`,
      "unit",
    );
    expect(effect).toMatchObject({
      directives: [
        {
          action: {
            action: "queueEffectForOpponent",
            effect: {
              directives: [
                {
                  action: {
                    action: "exile",
                    target: { owner: "friendly", cardType: "unit", zone: "trash", count: 2 },
                  },
                },
              ],
            },
          },
        },
      ],
    });
  },
);
test("a Command's later damage target does not block the earlier exile", () => {
  const [effect] = parseEffect(
    "【Main】/【Action】Choose 3 Unit cards from your trash. Exile them from the game. If you do, choose 1 enemy Unit. Deal 3 damage to it.",
    "command",
  );
  expect(effect?.activation.conditions).toBeUndefined();
  expect(effect).toMatchObject({
    directives: [
      {
        action: {
          action: "resolveThenQueue",
          first: { action: "exile", target: { count: 3 } },
          followUp: { directives: [{ action: { action: "dealDamage", amount: 3 } }] },
        },
      },
    ],
  });
});

test("the trash threshold replaces a level limit without changing damage", () => {
  const [effect] = parseEffect(
    "【Deploy】Choose 1 enemy Unit that is Lv.2 or lower. Deal 1 damage to it. If there are 4 or more (Gjallarhorn) cards in your trash, choose 1 enemy Unit instead.",
    "unit",
  );
  expect(effect?.directives).toEqual([
    expect.objectContaining({
      condition: expect.objectContaining({ type: "cardInZone", hasTrait: "gjallarhorn", count: 4 }),
      thenDirectives: [
        {
          action: {
            action: "dealDamage",
            amount: 1,
            target: { owner: "opponent", cardType: "unit", count: 1 },
          },
        },
      ],
      elseDirectives: [
        {
          action: {
            action: "dealDamage",
            amount: 1,
            target: {
              owner: "opponent",
              cardType: "unit",
              count: 1,
              attributeFilters: [{ attribute: "level", comparison: "lte", value: 2 }],
            },
          },
        },
      ],
    }),
  ]);
});
test("Heavyarms applies the conditional AP change to its first choice", () => {
  const [effect] = parseEffect(
    "【Deploy】Choose 1 enemy Unit that is Lv.3 or lower. Rest it. If you have another (G Team)/(Preventer) Unit in play, that enemy Unit gets AP-2 during this turn.",
    "unit",
  );
  expect(effect?.directives).toMatchObject([
    { action: { action: "rest", target: { count: 1 } } },
    {
      condition: { type: "unitCount", excludeSelf: true, hasTrait: ["g team", "preventer"] },
      thenDirectives: [
        {
          action: {
            action: "statModifier",
            amount: -2,
            duration: "thisTurn",
            usePreviousTargets: true,
          },
        },
      ],
    },
  ]);
});

test("a chosen Marine enters rested from the controller's trash", () => {
  const [effect] = parseEffect(
    "【Main】Choose 1 (Marine) Unit card that is Lv.4 or lower from your trash. Deploy it rested.",
    "command",
  );
  expect(effect?.directives).toMatchObject([
    {
      action: {
        action: "deploy",
        deployState: "rested",
        target: {
          owner: "friendly",
          cardType: "unit",
          count: 1,
          zone: "trash",
          attributeFilters: [
            { attribute: "level", comparison: "lte", value: 4 },
            { attribute: "trait", comparison: "includes", value: "marine" },
          ],
        },
      },
    },
  ]);
});
test("Orca grants attack protection to the chosen Marine for one turn", () => {
  const [effect] = parseEffect(
    "【Action】Choose 1 friendly (Marine) Unit. Enemy Units can't choose it as their attack target this turn.\n【Pilot】[Marco Morassim]",
    "command",
  );
  expect(effect?.directives).toMatchObject([
    {
      action: {
        action: "restrictUnit",
        target: {
          owner: "friendly",
          cardType: "unit",
          count: 1,
          attributeFilters: [{ attribute: "trait", value: "marine" }],
        },
        restrictions: ["cannotBeAttacked"],
        duration: "thisTurn",
      },
    },
  ]);
});
test("the number of rested enemy Units is independent of the chosen enemy", () => {
  const [effect] = parseEffect(
    "【Attack】Choose 1 enemy Unit. Reduce its AP during this battle by an amount equal to the number of rested enemy Units.",
    "pilot",
  );
  expect(effect?.directives).toEqual([
    {
      action: {
        action: "statModifierByCount",
        target: { owner: "opponent", cardType: "unit", count: 1 },
        countFilter: { owner: "opponent", cardType: "unit", state: "rested" },
        amountPerMatch: -1,
        stat: "ap",
        duration: "thisBattle",
      },
    },
  ]);
});
test("Q498 chooses one friendly Unit token and deploys a fresh rested copy", () => {
  const [effect] = parseEffect(
    "【Deploy】Choose 1 of your Unit tokens. Deploy 1 rested Unit token of the same kind.",
    "unit",
  );
  expect(effect?.directives).toEqual([
    {
      action: {
        action: "deployMatchingToken",
        target: { owner: "friendly", cardType: "unit", count: 1, isToken: true },
        deployState: "rested",
      },
    },
  ]);
});
test("Q493–494 offer a single choice containing separately filtered Unit and Base targets", () => {
  const [effect] = parseEffect(
    "【During Pair】【Activate･Action】【Once per Turn】Choose 1 of your (Neo Zeon)/(Long-Range Weapon) Units or 1 of your (Neo Zeon) Bases. During this battle, battle damage this Unit would receive is dealt to that Unit/Base instead.",
    "unit",
  );
  expect(effect).toMatchObject({
    activation: {
      timing: ["activate:action"],
      conditions: [{ type: "duringPair" }],
      restrictions: [{ type: "oncePerTurn" }],
    },
    directives: [
      {
        action: {
          action: "redirectBattleDamage",
          target: { owner: "self", cardType: "unit" },
          duration: "thisBattle",
          redirectTo: {
            owner: "friendly",
            cardType: ["unit", "base"],
            count: 1,
            attributeFilters: [
              {
                attribute: "or",
                filters: [
                  {
                    attribute: "and",
                    filters: [
                      { attribute: "zone", value: "battleArea" },
                      {
                        attribute: "or",
                        filters: [
                          { attribute: "trait", value: "neo zeon" },
                          { attribute: "trait", value: "long-range weapon" },
                        ],
                      },
                    ],
                  },
                  {
                    attribute: "and",
                    filters: [
                      { attribute: "zone", value: "baseSection" },
                      { attribute: "trait", value: "neo zeon" },
                    ],
                  },
                ],
              },
            ],
          },
        },
      },
    ],
  });
});

test("A Miracle keeps both turn and attack-history requirements", () => {
  const [effect] = parseEffect(
    "【Action】If it is your opponent's turn and no enemy Units have attacked this turn, draw 2.",
    "command",
  );
  expect(effect?.directives).toMatchObject([
    {
      condition: {
        type: "and",
        conditions: [
          { type: "isTurn", whose: "opponent" },
          { type: "noEnemyUnitsAttackedThisTurn" },
        ],
      },
      thenDirectives: [{ action: { action: "draw", count: 2 } }],
    },
  ]);
});
test("Xavier checks either trait on the milled card, never on the enemy Units", () => {
  const [effect] = parseEffect(
    "【During Link】【Attack】Place the top card of your deck into your trash. If you place a (Zeon)/(Alphacide) card with this effect, all enemy Units get AP-1 during this battle.",
    "pilot",
  );
  expect(effect?.directives).toEqual([
    {
      action: {
        action: "millDeckThenStatModifierIfTrait",
        count: 1,
        owner: "self",
        traits: ["zeon", "alphacide"],
        stat: "ap",
        amount: -1,
        duration: "thisBattle",
        target: { owner: "opponent", cardType: "unit", count: "all" },
      },
    },
  ]);
});

test("a friendly faction Base gates the attacker alone", () => {
  const [effect] = parseEffect(
    "【Attack】If a friendly (Earth Federation) Base is in play, this Unit gets AP+2 during this turn.",
    "unit",
  );
  expect(effect).toMatchObject({
    activation: {
      timing: ["attack"],
      conditions: [
        {
          type: "cardInZone",
          cardType: "base",
          owner: "friendly",
          zone: "baseSection",
          hasTrait: "earth federation",
          count: 1,
        },
      ],
    },
    directives: [
      {
        action: { action: "statModifier", amount: 2, target: { owner: "self", cardType: "unit" } },
      },
    ],
  });
});
test("an enemy level condition checks an in-play Unit", () => {
  const [effect] = parseEffect(
    "While an enemy Unit that is Lv.5 or higher is in play, this Unit gets AP+3.",
    "unit",
  );
  expect(effect?.activation.conditions).toEqual([
    {
      type: "cardInZone",
      cardType: "unit",
      owner: "opponent",
      zone: "battleArea",
      count: 1,
      comparison: "gte",
      attributeFilters: [{ attribute: "level", comparison: "gte", value: 5 }],
    },
  ]);
});
test("an opponent's turn is separate from the beneficiary of a linked bonus", () => {
  const [effect] = parseEffect(
    "【During Link】All your (Ghingnham Fleet) Units get AP+1 during your opponent's turn.",
    "pilot",
  );
  expect(effect).toMatchObject({
    activation: { conditions: [{ type: "duringLink" }, { type: "isTurn", whose: "opponent" }] },
    directives: [
      {
        action: {
          action: "statModifier",
          target: { owner: "friendly", cardType: "unit", count: "all" },
        },
      },
    ],
  });
});

test("Galluss J rests before selection and checks the chosen Link Unit's actual bonus", () => {
  const [effect] = parseEffect(
    "【Deploy】Rest this Unit. Then, choose 1 of your (Neo Zeon) Units that is Lv.3 or higher. It gets AP+1 during this turn. If you increase a Link Unit's AP with this effect, set this Unit as active.",
    "unit",
  );
  expect(effect?.directives).toMatchObject([
    {
      action: {
        action: "resolveThenQueue",
        first: { action: "rest", target: { owner: "self" } },
        followUp: {
          directives: [
            {
              action: {
                action: "statModifier",
                stat: "ap",
                amount: 1,
                readySourceOnLinkApIncrease: true,
                target: { count: 1 },
              },
            },
          ],
        },
      },
    },
  ]);
});

test("Kapool checks for a Marine at destruction, before it leaves play", () => {
  const [effect] = parseEffect(
    "【Destroyed】If it is your opponent's turn and a friendly (Marine) Unit is in play, draw 1.",
    "unit",
  );
  expect(effect).toMatchObject({
    activation: {
      timing: ["destroyed"],
      conditions: [
        {
          type: "and",
          conditions: [
            { type: "isTurn", whose: "opponent" },
            { type: "unitCount", hasTrait: "marine" },
          ],
        },
      ],
    },
    directives: [{ action: { action: "draw", count: 1 } }],
  });
});
test("GP01 gates both the return and discard on the active turn", () => {
  const [effect] = parseEffect(
    "【During Link】【Destroyed】If it is your turn, return this Unit's paired Pilot to its owner's hand. Then, discard 1.",
    "unit",
  );
  expect(effect).toMatchObject({
    activation: {
      timing: ["destroyed"],
      conditions: [{ type: "duringLink" }, { type: "isTurn", whose: "friendly" }],
    },
    directives: [
      {
        action: {
          action: "resolveThenQueue",
          first: { action: "returnPairedPilotToHand" },
          followUp: { directives: [{ action: { action: "discard", count: 1 } }] },
        },
      },
    ],
  });
});

test("ZZ Gundam keeps its AEUG damage bonus separate from the deploy effect", () => {
  const [a, b] = parseEffect(
    "When your (AEUG) cards deal damage to enemy Units, increase the damage dealt by 1.\n【Deploy】Deal 2 damage to all enemy Units.",
    "unit",
  );
  expect(a).toMatchObject({
    type: "constant",
    directives: [
      {
        action: {
          action: "increaseDamage",
          amount: 1,
          source: {
            owner: "friendly",
            attributeFilters: [{ attribute: "trait", comparison: "includes", value: "aeug" }],
          },
          target: { owner: "opponent", cardType: "unit" },
        },
      },
    ],
  });
  expect(b).toMatchObject({
    activation: { timing: ["deploy"] },
    directives: [{ action: { amount: 2 } }],
  });
});

test.each([
  [
    "a Unit with the [Mashymre Cello] link condition",
    [{ attribute: "linkName", comparison: "includes", value: "Mashymre Cello" }],
  ],
  [
    "a (Dianna Counter) Unit that is Lv.5 or higher",
    [
      { attribute: "trait", comparison: "includes", value: "dianna counter" },
      { attribute: "level", comparison: "gte", value: 5 },
    ],
  ],
])("preserves the Pilot discount when paired with %s", (partner, attributeFilters) => {
  const [discount, burst] = parseEffect(
    `When playing this card from your hand and pairing it with ${partner}, it gets cost -1.\n【Burst】Add this card to your hand.`,
    "pilot",
  );
  expect(discount).toMatchObject({
    type: "constant",
    directives: [
      {
        action: {
          action: "pairingCostReduction",
          amount: 1,
          unit: { owner: "friendly", cardType: "unit", attributeFilters },
        },
      },
    ],
  });
  expect(burst).toMatchObject({ activation: { timing: ["burst"] } });
});

test.each([
  ["During this turn, when it receives enemy damage, reduce it by 3.", 3],
  ["During this turn, when it receives enemy battle damage, reduce it by 1.", 1],
  ["During this turn, when it receives battle damage from an enemy Unit, reduce it by 2.", 2],
])("keeps a reduction for every qualifying hit: %s", (phrase, amount) => {
  const [effect] = parseEffect(
    `【When Paired】Choose 1 friendly (Marine) Unit. ${phrase}`,
    "pilot",
  );
  expect(effect?.directives).toMatchObject([
    { action: { action: "reduceNextDamage", duration: "thisTurn", consuming: false, amount } },
  ]);
});
test("an explicit next hit is still consumed", () => {
  const [effect] = parseEffect(
    "【When Paired】Choose 1 friendly (Marine) Unit. During this turn, reduce the next damage it receives by 2.",
    "pilot",
  );
  expect(effect?.directives).toMatchObject([
    { action: { action: "reduceNextDamage", duration: "thisTurn", amount: 2 } },
  ]);
  expect(effect?.directives[0]).not.toMatchObject({ action: { consuming: false } });
});

test("an unknown instruction after a choice cannot silently disappear behind a successful Shield action", () => {
  const [effect] = parseEffect(
    "【Deploy】Add 1 of your Shields to your hand. Then, choose 1 enemy Unit. Invert its AP.",
    "base",
  );
  expect(JSON.stringify(effect?.directives)).toContain("unparsedText");
});

test("Soleil takes its Shield before choosing an unpaired Unit and counts both traits", () => {
  const [effect] = parseEffect(
    "【Deploy】Add 1 of your Shields to your hand. Then, choose 1 enemy Unit with no paired Pilot. Reduce its AP by an amount equal to the number of friendly (Dianna Counter)/(Militia) Units during this turn.",
    "base",
  );
  expect(effect?.directives).toMatchObject([
    {
      action: {
        action: "resolveThenQueue",
        first: { action: "addShieldToHand", count: 1 },
        followUp: {
          directives: [
            {
              action: {
                action: "statModifierByCount",
                target: {
                  owner: "opponent",
                  count: 1,
                  attributeFilters: [{ attribute: "paired", comparison: "eq", value: false }],
                },
                countFilter: { owner: "friendly", cardType: "unit" },
                amountPerMatch: -1,
                duration: "thisTurn",
              },
            },
          ],
        },
      },
    },
  ]);
});

test("Yomagn'tho branches on the freshly milled cards, not just the turn owner", () => {
  const [effect] = parseEffect(
    "【Deploy】Add 1 of your Shields to your hand. Then, if it is your turn, place the top 2 cards of your deck into your trash. If you place an (Alphacide) card with this effect, choose 1 enemy Unit with 2 or less AP. Destroy it.",
    "base",
  );
  expect(effect?.directives).toMatchObject([
    {
      action: {
        action: "resolveThenQueue",
        first: { action: "addShieldToHand", count: 1 },
        condition: { type: "isTurn", whose: "friendly" },
        followUp: {
          directives: [
            {
              action: {
                action: "millDeck",
                count: 2,
                owner: "self",
                ifMilledTrait: {
                  trait: "alphacide",
                  followUp: {
                    directives: [
                      {
                        action: {
                          action: "destroy",
                          target: {
                            owner: "opponent",
                            count: 1,
                            attributeFilters: [{ attribute: "ap", comparison: "lte", value: 2 }],
                          },
                        },
                      },
                    ],
                  },
                },
              },
            },
          ],
        },
      },
    },
  ]);
});

test("Nyaan gives a delayed effect to the damage source and never destroys the chosen ally", () => {
  const [effect] = parseEffect(
    "【When Paired】Choose 1 friendly Unit. It gains the following effect during this turn: ■When this Unit deals battle damage to an enemy Unit that is Lv.4 or lower, destroy that enemy Unit.",
    "pilot",
  );
  expect(effect?.directives).toMatchObject([
    {
      action: {
        action: "createDelayedTrigger",
        eventType: "battleDamageDealtToUnit",
        duration: "thisTurn",
        eventSourceFilter: { owner: "friendly", cardType: "unit", count: 1 },
        eventCardFilter: {
          owner: "opponent",
          attributeFilters: [{ attribute: "level", comparison: "lte", value: 4 }],
        },
        effect: { directives: [{ action: { action: "destroyEventCard" } }] },
      },
    },
  ]);
});
test("Wise Leader's Pride watches a battle kill by the chosen Unit even on defense", () => {
  const [effect] = parseEffect(
    "【Action】Choose 1 friendly Unit. It gains the following effect during this battle： ■When this Unit destroys an enemy Unit with battle damage, choose 1 enemy Unit with 2 or less AP. Destroy it.",
    "command",
  );
  expect(effect?.directives).toMatchObject([
    {
      action: {
        action: "createDelayedTrigger",
        eventType: "unitDestroyed",
        eventDamageType: "battle",
        duration: "thisBattle",
        eventSourceFilter: { owner: "friendly", cardType: "unit", count: 1 },
        eventCardFilter: { owner: "opponent", cardType: "unit" },
        effect: {
          directives: [
            {
              action: {
                action: "destroy",
                target: {
                  owner: "opponent",
                  count: 1,
                  attributeFilters: [{ attribute: "ap", comparison: "lte", value: 2 }],
                },
              },
            },
          ],
        },
      },
    },
  ]);
});

test("Anavel Gato compares the damage source to the protected Unit, not the Pilot", () => {
  const [effect] = parseEffect(
    "【Attack】During this battle, when this Unit receives battle damage from an enemy Unit whose Lv. is equal to or lower than it, reduce it by 2.",
    "pilot",
  );
  expect(effect?.directives).toMatchObject([
    {
      action: {
        action: "reduceNextDamage",
        damageType: "battle",
        duration: "thisBattle",
        amount: 2,
        unitFilter: {
          owner: "opponent",
          cardType: "unit",
          attributeFilters: [
            { attribute: "level", comparison: "lte", value: { ref: "source", stat: "level" } },
          ],
        },
      },
    },
  ]);
});

test("Shamblo snapshots another Marine at the start of the opponent's turn and protects both sections", () => {
  const [effect] = parseEffect(
    "If another friendly (Marine) Unit is in play at the start of your opponent's turn, during this turn, when a friendly shield area card receives enemy effect damage, reduce it by 5.",
    "unit",
  );
  expect(effect).toMatchObject({
    type: "triggered",
    activation: {
      timing: ["startOfTurn"],
      conditions: [
        { type: "isTurn", whose: "opponent" },
        { type: "unitCount", excludeSelf: true, hasTrait: "marine" },
      ],
    },
    directives: [
      {
        action: {
          action: "reduceDamageToZone",
          duration: "thisTurn",
          protectedArea: { kind: "shieldArea" },
          source: "enemy",
          damageType: "effect",
          amount: 5,
        },
      },
    ],
  });
});
test("battle-only Shield protection does not apply to Breach effect damage", () => {
  const [effect] = parseEffect(
    "While this Unit is rested, friendly Shields can't receive battle damage from enemy Units.",
    "unit",
  );
  expect(effect?.directives).toMatchObject([
    {
      action: {
        action: "preventDamageToZone",
        protectedArea: { kind: "zone", zone: "shieldArea" },
        damageType: "battle",
      },
    },
  ]);
});

test("Neo Core Fighter separates all three destruction costs from free deployment of Lv.8 or higher", () => {
  const [effect] = parseEffect(
    "【Activate･Main】Destroy 2 of your (Gundam Team) Units with unique card names that are Lv.3 and this Unit：Deploy 1 (Gundam Team) Unit card that is Lv.8 or higher from your hand.",
    "unit",
  );
  expect(effect).toMatchObject({
    cost: {
      destroySelf: true,
      destroyUnits: {
        count: 2,
        uniqueNames: true,
        filter: {
          owner: "friendly",
          cardType: "unit",
          excludeSource: true,
          attributeFilters: [
            { attribute: "trait", value: "gundam team" },
            { attribute: "level", comparison: "eq", value: 3 },
          ],
        },
      },
    },
    directives: [
      {
        action: {
          action: "deploy",
          target: {
            zone: "hand",
            cardType: "unit",
            count: 1,
            attributeFilters: [
              { attribute: "trait", value: "gundam team" },
              { attribute: "level", comparison: "gte", value: 8 },
            ],
          },
        },
      },
    ],
  });
});
test("Red Gundam pays a friendly token before gaining Breach, ignoring the reminder text", () => {
  const [effect] = parseEffect(
    "【Activate･Main】【Once per Turn】Destroy 1 friendly Unit token：This Unit gains <Breach 3> during this turn. (During your turn, when this Unit destroys an enemy Unit with battle damage, deal the specified amount of damage to the first card in that opponent's shield area.)",
    "unit",
  );
  expect(effect).toMatchObject({
    cost: {
      destroyUnits: { count: 1, filter: { owner: "friendly", cardType: "unit", isToken: true } },
    },
    directives: [
      {
        action: {
          action: "grantKeyword",
          keyword: "Breach",
          keywordValue: 3,
          duration: "thisTurn",
        },
      },
    ],
  });
});

test.each(["battle damage", "damage"])("keeps the correct shield-area trigger for %s", (damage) => {
  const [effect] = parseEffect(
    `【During Pair】【Once per Turn】When this Unit destroys an enemy shield area card with ${damage}, choose 1 enemy Unit that is Lv.3 or lower. Rest it.`,
    "unit",
  );
  expect(effect?.activation.timing).toContain("onShieldAreaCardDestroyByBattle");
  expect(
    effect?.activation.conditions?.some(
      (c) => c.type === "eventDamageType" && c.damageType === "battle",
    ),
  ).toBe(damage === "battle damage");
});

test("Q496–497 track a friendly trait source and any enemy card defeated by its damage", () => {
  const [effect] = parseEffect(
    "During your turn, when one of your (Neo Zeon) Units destroys an enemy card with damage, this Unit recovers 1 HP.",
    "unit",
  );
  expect(effect).toMatchObject({
    type: "triggered",
    activation: {
      timing: [
        "onDestroyByBattle",
        "onUnitDestroyedByEffectDamage",
        "onShieldAreaCardDestroyByBattle",
      ],
      conditions: [
        { type: "isTurn", whose: "friendly" },
        {
          type: "eventSourceMatches",
          target: {
            owner: "friendly",
            cardType: "unit",
            attributeFilters: [{ attribute: "trait", comparison: "includes", value: "neo zeon" }],
          },
        },
        { type: "eventDefeatedCardMatches", target: { owner: "opponent" } },
      ],
    },
    directives: [{ action: { action: "recoverHP", amount: 1 } }],
  });
});
test("a qualified Pair without a per-turn restriction remains repeatable", () => {
  const [effect] = parseEffect(
    "【During Pair･Lv.5 or Higher Pilot】During your turn, when this Unit destroys an enemy Unit with damage, deal 2 damage to all enemy Units with 5 or less AP.",
    "unit",
  );
  expect(effect).toMatchObject({
    type: "triggered",
    activation: {
      qualification: { attribute: "level", comparison: "gte", value: 5 },
      timing: ["onDestroyByBattle", "onUnitDestroyedByEffectDamage"],
    },
    directives: [{ action: { action: "dealDamageAll", amount: 2 } }],
  });
  expect(effect?.activation.conditions).toContainEqual({ type: "duringPair" });
  expect(effect?.activation.restrictions).toBeUndefined();
});

test("ST12-001 keeps both the Pilot qualification and the per-turn restriction for either damage source", () => {
  const [effect] = parseEffect(
    "【During Pair･Lv.5 or Higher Pilot】【Once per Turn】During your turn, when this Unit destroys an enemy Unit with damage, deal 2 damage to all enemy Units with 5 or less AP.",
    "unit",
  );
  expect(effect?.activation).toMatchObject({
    qualification: { attribute: "level", comparison: "gte", value: 5 },
    restrictions: [{ type: "oncePerTurn" }],
    timing: ["onDestroyByBattle", "onUnitDestroyedByEffectDamage"],
    conditions: [
      { type: "duringPair" },
      { type: "isTurn", whose: "friendly" },
      { type: "eventSourceIsSelf" },
      { type: "eventDefeatedCardMatches", target: { owner: "opponent", cardType: "unit" } },
    ],
  });
});

test("both GD01-005 wordings condition the Pilot return and subsequent discard on a Link", () => {
  const texts = [
    "【During Pair】【Destroyed】If this is a Link Unit, return its paired Pilot to its owner's hand. Then, discard 1.<br>",
    "【During Link】【Destroyed】Return this Unit's paired Pilot to its owner's hand. Then, discard 1.<br>",
  ];
  for (const text of texts) {
    const [effect] = parseEffect(text, "unit");
    expect(effect?.activation).toEqual({
      timing: ["destroyed"],
      conditions: [{ type: "duringLink" }],
    });
    expect(effect?.directives).toMatchObject([
      {
        action: {
          action: "resolveThenQueue",
          first: { action: "returnPairedPilotToHand" },
          followUp: { directives: [{ action: { action: "discard", count: 1 } }] },
        },
      },
    ]);
  }
});
