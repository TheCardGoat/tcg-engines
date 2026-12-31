import { expect, it } from "vite-plus/test";
import { getCard, contender, action, clashCard } from "@tcg/alpha-clash-cards";
import { effectiveKeywords } from "../../index.ts";
import { Spec } from "../../testing/index.ts";

const moxie = getCard("ac-ac1-019");
const recall = getCard("ac-ac4-113");
const controlling = getCard("ac-ac4-080");
const sacrifice = getCard("ac-ac4-108");
const haven = getCard("ac-ac1-055");
const gur = getCard("ac-ac3-007");
const morac = getCard("ac-ac3-011");
const blackResource = getCard("ac-ac1-019");
const blueResource = getCard("ac-ac4-113");
const blackContender = contender({
  id: "meta-test-black",
  name: "Black contender fixture",
  colors: ["black"],
  affiliation: "harbinger",
  health: 30,
  attack: 1,
  defense: 0,
  text: "",
  symbols: ["destroyer"],
});

const banishBoard = action({
  id: "meta-test-banish-board",
  name: "Banish board fixture",
  colors: [],
  cost: { total: 0 },
  text: "",
  subtype: "basic",
  effects: [
    {
      type: "banish",
      target: { type: "card", controller: "friendly", zones: ["clash"], cardTypes: ["clash"] },
    },
  ],
});
const banishChosen = action({
  id: "meta-test-banish-chosen",
  name: "Banish chosen fixture",
  colors: [],
  cost: { total: 0 },
  text: "",
  subtype: "basic",
  effects: [
    {
      type: "banish",
      target: { type: "card", controller: "friendly", zones: ["oblivion"], chosen: true },
    },
  ],
});

const sendChosen = action({
  id: "meta-send-chosen",
  name: "Send chosen fixture",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "sendToOblivion",
      target: { type: "card", controller: "any", zones: ["clash", "clashground"], chosen: true },
    },
  ],
});
const returnChosen = action({
  id: "meta-return-chosen",
  name: "Return chosen fixture",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", controller: "any", zones: ["clash"], chosen: true },
    },
  ],
});
const damageChosen = action({
  id: "meta-damage-chosen",
  name: "Damage chosen fixture",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "dealDamage",
      target: { type: "card", controller: "any", zones: ["clash"], chosen: true },
      amount: 2,
      damageType: "non-clash",
    },
  ],
});

function chooseLabel(game: Spec, label: string): void {
  const choice = game.state.pendingChoices[0];
  if (choice?.kind !== "modal") throw new Error("Expected modal choice");
  const option = choice.options.find((option) => option.label.includes(label));
  if (!option) throw new Error(`Missing option: ${label}`);
  answer(game, option.id);
}

function answerCurrent(game: Spec, optionId: string): void {
  const choice = game.state.pendingChoices[0];
  if (!choice) throw new Error("No pending choice");
  game.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId });
}

function answer(game: Spec, optionId: string): void {
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  const choice = game.state.pendingChoices[0];
  if (!choice) throw new Error("No pending choice");
  game.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId });
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
}

function resolveToChoice(game: Spec): void {
  while (!game.state.pendingChoices.length && game.state.responseWindow) {
    game.asPlayer(game.state.responseWindow.openFor).passRound();
  }
}

function settle(game: Spec): void {
  for (let i = 0; i < 20; i++) {
    game.resolveTriggerOrder();
    game.resolveTriggerTargets();
    const choice = game.state.pendingChoices[0];
    if (choice) {
      if (choice.kind !== "option") return;
      game.run({
        type: "resolveChoice",
        playerId: choice.playerId,
        choiceId: choice.id,
        optionId: "no",
      });
    } else if (game.state.responseWindow) {
      game.asPlayer(game.state.responseWindow.openFor).passRound();
    } else return;
  }
  throw new Error("Standby did not settle");
}

it("Sharpshooter Moxie stops a cheap Clash without firing its Enter trigger", () => {
  const game = Spec.fromFixture({
    playerOne: { hand: [haven], resource: [haven] },
    playerTwo: {
      accessory: [{ card: moxie, faceDown: true, setOnTurn: 1 }],
      resource: [blackResource],
    },
  });
  const incoming = game.playerOne.play(haven);
  game.playerTwo.respond(moxie);
  settle(game);
  expect(game.zone(incoming)).toBe("oblivion");
  expect(game.state.pendingChoices).toHaveLength(0);
});

it("Sharpshooter rejects a cost-three Clash before spending resources or moving the Trap", () => {
  const game = Spec.fromFixture({
    playerOne: { hand: [morac], resource: [blackResource, blackResource, blackResource] },
    playerTwo: {
      accessory: [{ card: moxie, faceDown: true, setOnTurn: 1 }],
      resource: [blackResource],
    },
  });
  game.playerOne.play(morac);
  expect(game.playerTwo.respondFail(moxie)).toContain("response condition");
  expect(game.zone(game.playerTwo.at(moxie, "accessory"))).toBe("accessory");
  expect(game.state.standby).toHaveLength(1);
  expect(
    Object.values(game.state.cards).filter(
      (c) => c.controller === "player-two" && c.zone === "resource" && c.ready,
    ),
  ).toHaveLength(1);
});

it("Controlling the Situation engages the chosen ally and the incoming opposing Clash", () => {
  const game = Spec.fromFixture({
    playerOne: { hand: [gur], resource: [blackResource] },
    playerTwo: {
      clash: [haven],
      accessory: [{ card: controlling, faceDown: true, setOnTurn: 1 }],
      resource: [haven],
    },
  });
  const incoming = game.playerOne.play(gur);
  game.playerTwo.respond(controlling, incoming);
  resolveToChoice(game);
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  answer(game, game.playerTwo.at(haven, "clash").instanceId);
  settle(game);
  expect(game.zone(incoming)).toBe("clash");
  expect(game.ready(incoming)).toBe(false);
  expect(game.ready(game.playerTwo.at(haven, "clash"))).toBe(false);
});

it("Controlling the Situation can activate without a friendly Clash", () => {
  const game = Spec.fromFixture({
    playerOne: { hand: [gur], resource: [blackResource] },
    playerTwo: {
      accessory: [{ card: controlling, faceDown: true, setOnTurn: 1 }],
      resource: [haven],
    },
  });
  const incoming = game.playerOne.play(gur);
  game.playerTwo.respond(controlling, incoming);
  settle(game);
  expect(game.zone(incoming)).toBe("clash");
  expect(game.ready(incoming)).toBe(false);
});

it("Sacrificial Strength readies exactly the two resources chosen after sacrificing a Clash", () => {
  const game = Spec.fromFixture({
    playerOne: { hand: [gur], resource: [blackResource] },
    playerTwo: {
      clash: [haven],
      accessory: [{ card: sacrifice, faceDown: true, setOnTurn: 1 }],
      resource: [
        { card: blackResource, ready: false },
        { card: blueResource, ready: false },
        { card: haven, ready: false },
      ],
    },
  });
  game.playerOne.play(gur);
  game.playerTwo.respond(sacrifice);
  settle(game);
  answer(game, game.playerTwo.at(haven, "clash").instanceId);
  const resources = Object.values(game.state.cards).filter(
    (c) => c.controller === "player-two" && c.zone === "resource",
  );
  for (const resource of resources.slice(0, 2)) {
    const choice = game.state.pendingChoices[0];
    expect(choice.kind).toBe("target");
    game.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: resource.instanceId,
    });
  }
  expect(game.zone(game.playerTwo.at(haven, "oblivion"))).toBe("oblivion");
  expect(resources.map((c) => c.ready)).toEqual([true, true, false]);
  expect(game.state.pendingChoices).toHaveLength(0);
});

it("Cybernetic Recall returns cheap Clash cards from both boards and keeps expensive cards", () => {
  const game = Spec.fromFixture({
    playerOne: { hand: [gur], clash: [haven, morac], resource: [blackResource] },
    playerTwo: { hand: [recall], clash: [gur], resource: [blueResource, blackResource] },
  });
  const ownHaven = game.playerOne.inst(haven);
  const opposingGur = game.playerTwo.inst(gur);
  const incoming = game.playerOne.play(gur);
  game.playerTwo.respond(recall);
  settle(game);
  expect(game.zone(ownHaven)).toBe("hand");
  expect(game.zone(opposingGur)).toBe("hand");
  expect(game.playerOne.zone(morac)).toBe("clash");
  expect(game.zone(incoming)).toBe("clash");
});

it("Haven uses its errata: another friendly Earth Clash is required to draw", () => {
  const alone = Spec.fromFixture({ playerOne: { hand: [haven], resource: [haven] } });
  alone.playerOne.play(haven);
  settle(alone);
  expect(alone.state.pendingChoices).toHaveLength(0);
  expect(alone.playerOne.handCount()).toBe(0);
  const ally = getCard("ac-ac1-038");
  expect(ally.planet).toBe("Earth");
  const together = Spec.fromFixture({
    playerOne: { hand: [haven], clash: [ally], resource: [haven] },
  });
  together.playerOne.play(haven);
  // Stop at the optional Enter choice, then accept through the public action.
  while (!together.state.pendingChoices.length && together.state.responseWindow)
    together.asPlayer(together.state.responseWindow.openFor).passRound();
  const choice = together.state.pendingChoices[0];
  expect(choice?.kind).toBe("option");
  together.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: "yes",
  });
  expect(together.playerOne.handCount()).toBe(1);
});

it("Bombardment uses its Basic Action errata and counts cards actually diminished", () => {
  const bomb = getCard("ac-ac6-033");
  expect(bomb.cardType).toBe("action");
  const game = Spec.fromFixture({
    playerOne: { hand: [bomb], resource: [blackResource], deck: [gur] },
    playerTwo: { clash: [morac] },
  });
  const target = game.playerTwo.at(morac, "clash");
  game.playerOne.play(bomb, target);
  resolveToChoice(game);
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  expect(game.state.pendingChoices[0].kind).toBe("count");
  answer(game, "3");
  expect(game.state.cards[target.instanceId].phaseDamage).toBe(1);
  expect(game.zone(target)).toBe("clash");
  expect(game.playerOne.at(gur, "oblivion").zone).toBe("oblivion");
  expect(game.state.deckOrder["player-one"]).toHaveLength(0);
  expect(game.state.moveLog.find((entry) => entry.type === "effect.diminish")?.message).toBe(
    `${game.state.players["player-one"].name} diminishes 1 card (3 requested).`,
  );
});

it.each([0, 3])("Bombardment logs the resolved diminish amount %i", (amount) => {
  const bomb = getCard("ac-ac6-033");
  const game = Spec.fromFixture({
    playerOne: { hand: [bomb], resource: [blackResource], deck: [gur, gur, gur] },
    playerTwo: { clash: [morac] },
  });
  game.playerOne.play(bomb, game.playerTwo.at(morac, "clash"));
  resolveToChoice(game);
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  answer(game, String(amount));
  expect(game.state.moveLog.filter((entry) => entry.type === "effect.diminish")).toEqual([
    expect.objectContaining({
      playerId: "player-one",
      public: true,
      message: `${game.state.players["player-one"].name} diminishes ${amount} cards.`,
    }),
  ]);
  expect(game.state.deckOrder["player-one"]).toHaveLength(3 - amount);
});

it("Bombardment can diminish zero and deals no damage", () => {
  const bomb = getCard("ac-ac6-033");
  const game = Spec.fromFixture({
    playerOne: { hand: [bomb], resource: [blackResource], deck: [gur] },
    playerTwo: { clash: [morac] },
  });
  game.playerOne.play(bomb, game.playerTwo.at(morac, "clash"));
  resolveToChoice(game);
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  answer(game, "0");
  expect(game.state.deckOrder["player-one"]).toHaveLength(1);
  expect(game.playerTwo.at(morac, "clash").phaseDamage).toBe(0);
});

it("Restoration rejects a non-black Contender before costs or buffs", () => {
  const restoration = getCard("ac-ac2-006");
  const game = Spec.fromFixture({ playerOne: { hand: [restoration], clash: [gur], resource: 1 } });
  expect(game.playerOne.playFail(restoration, game.playerOne.at(gur, "clash"))).toContain(
    "Contender is black",
  );
  expect(game.playerOne.handCount()).toBe(1);
});

it("Avenging Guy, Taking Aim engages as its cost, buffs the chosen Clash, and expires at end of turn", () => {
  const avenging = getCard("ac-ac5-043");
  const game = Spec.fromFixture({ playerOne: { clash: [avenging, gur] } });
  const target = game.playerOne.at(gur, "clash");
  game.playerOne.activate(avenging, 0, target);
  expect(game.playerOne.ready(avenging)).toBe(false);
  expect(game.atk(target)).toBe(4);
  expect(game.playerOne.activateFail(avenging, 0, target)).toContain("isn't ready");
  game.playerOne.endTurn();
  expect(game.atk(target)).toBe(2);
});

it("Avenging Guy rejects a missing target before paying the engage cost", () => {
  const avenging = getCard("ac-ac5-043");
  const game = Spec.fromFixture({ playerOne: { clash: [avenging] } });
  expect(game.playerOne.activateFail(avenging, 0)).toContain("not legal");
  expect(game.playerOne.ready(avenging)).toBe(true);
});

it("New Host's Victory uses specific colored cost, not the printed total", () => {
  const host = getCard("ac-ac7-015");
  const game = Spec.fromFixture({
    playerOne: { contender: blackContender, clash: [host] },
    playerTwo: { clash: [{ card: morac, ready: false }] },
  });
  game.playerOne.attack(host, game.playerTwo.at(morac, "clash"));
  game.clashToDamage();
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  expect(game.playerTwo.health()).toBe(24);
  expect(game.playerTwo.zone(morac)).toBe("oblivion");
});

it("New Host's Void gains health only when the other Contender has more health", () => {
  const host = getCard("ac-ac7-015");
  for (const [own, opponent, expectedOwn, expectedOpponent] of [
    [20, 25, 21, 24],
    [25, 25, 25, 25],
  ] as const) {
    const game = Spec.fromFixture({
      definitions: [banishBoard],
      playerOne: { contender: blackContender, health: own, hand: [banishBoard], clash: [host] },
      playerTwo: { health: opponent },
    });
    game.playerOne.play(banishBoard);
    settle(game);
    expect(game.playerOne.health()).toBe(expectedOwn);
    expect(game.playerTwo.health()).toBe(expectedOpponent);
    expect(game.playerOne.zone(host)).toBe("banished");
  }
});

it("The owner chooses the order of multiple Void cards after the banishing effect completes", () => {
  const host = getCard("ac-ac7-015");
  const game = Spec.fromFixture({
    definitions: [banishBoard],
    playerOne: { contender: blackContender, health: 20, hand: [banishBoard], clash: [host, host] },
  });
  const copies = game.playerOne.instances(host);
  game.playerOne.play(banishBoard);
  resolveToChoice(game);
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  expect(copies.every((card) => game.zone(card) === "banished")).toBe(true);
  expect(game.playerOne.health()).toBe(20);
  const choice = game.state.pendingChoices[0];
  expect(choice.kind).toBe("modal");
  expect(choice.playerId).toBe("player-one");
  answer(game, "1");
  expect(game.playerOne.health()).toBe(22);
  expect(game.playerTwo.health()).toBe(23);
});

it("Breach the Void triggers its draw when banished from Oblivion", () => {
  const breach = getCard("ac-ac7-004");
  const game = Spec.fromFixture({
    definitions: [banishChosen],
    playerOne: { hand: [banishChosen], oblivion: [breach] },
  });
  const banished = game.playerOne.at(breach, "oblivion");
  game.playerOne.play(banishChosen, banished);
  settle(game);
  expect(game.zone(banished)).toBe("banished");
  expect(game.playerOne.handCount()).toBe(1);
  expect(game.state.banishedThisTurn["player-one"]).toBe(1);
});

it("Breach the Void upgrades after you banish a card and grants an optional draw", () => {
  const breach = getCard("ac-ac7-004");
  const host = getCard("ac-ac7-015");
  for (const upgraded of [false, true]) {
    const game = Spec.fromFixture({
      definitions: [banishChosen],
      playerOne: {
        contender: blackContender,
        hand: [banishChosen, breach],
        clash: [host],
        oblivion: [gur],
        resource: [blackResource],
      },
    });
    if (upgraded) {
      game.playerOne.play(banishChosen, game.playerOne.at(gur, "oblivion"));
      settle(game);
    }
    const attacker = game.playerOne.at(host, "clash");
    game.playerOne.attack(attacker, game.playerTwo.contender());
    game.playerTwo.passRound();
    game.resolveTriggerOrder();
    game.resolveTriggerTargets();
    game.playerTwo.passRound();
    game.resolveTriggerOrder();
    game.resolveTriggerTargets();
    game.playerOne.playAndResolve(breach, attacker);
    game.resolveTriggerOrder();
    game.resolveTriggerTargets();
    expect(game.atk(attacker)).toBe(upgraded ? 5 : 4);
    expect(game.dfn(attacker)).toBe(upgraded ? 6 : 5);
    expect(effectiveKeywords(game.state, attacker.instanceId).includes("undisputed")).toBe(
      upgraded,
    );
    if (upgraded) {
      answer(game, "yes");
      expect(game.playerOne.handCount()).toBe(1);
    } else expect(game.state.pendingChoices).toHaveLength(0);
  }
});

it("Restoration lets the player choose from either Oblivion, enters engaged, and returns to its owner", () => {
  const restoration = getCard("ac-ac2-006");
  const game = Spec.fromFixture({
    playerOne: {
      contender: blackContender,
      hand: [restoration, getCard("ac-ac6-033")],
      clash: [gur, getCard("ac-ac1-038")],
      resource: [blackResource, blackResource],
    },
    playerTwo: { oblivion: [haven, gur], hand: [recall], resource: [blueResource, blackResource] },
  });
  const revived = game.playerTwo.at(haven, "oblivion");
  const attacker = game.playerOne.at(gur, "clash");
  game.playerOne.attack(attacker, game.playerTwo.contender());
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  game.playerOne.playAndResolve(restoration, attacker);
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  expect(game.atk(attacker)).toBe(3);
  answer(game, "yes");
  answer(game, revived.instanceId);
  expect(game.zone(revived)).toBe("clash");
  expect(game.ready(revived)).toBe(false);
  expect(revived.controller).toBe("player-one");
  expect(revived.owner).toBe("player-two");
  answer(game, "no"); // Haven's Enter trigger sees the revived card's controller's board.
  game.playerTwo.passRound();
  game.resolveTriggerOrder(); // Decline the defender's Clash Buff.
  game.playerOne.passRound();
  game.resolveTriggerOrder(); // Pass the pre-damage window.
  game.playerTwo.passRound();
  game.resolveTriggerOrder(); // Resolve clash damage.
  expect(game.state.clash).toBeNull();
  game.playerOne.play(getCard("ac-ac6-033"), revived);
  game.playerTwo.respond(recall);
  resolveToChoice(game);
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  expect(game.zone(revived)).toBe("hand");
  expect(revived.controller).toBe("player-two");
  expect(revived.owner).toBe("player-two");
  expect(game.state.pendingChoices).toHaveLength(0); // Bombardment lost its sole target.
});

it.each(["ac-ac3-092", "ac-ac3-142"])(
  "LINN %s records Bounty defeats and resolves the chosen non-Exclusive return before the next turn",
  (id) => {
    const linn = getCard(id);
    const kill = action({
      id: "meta-kill",
      name: "Kill fixture",
      colors: [],
      cost: { total: 0 },
      subtype: "basic",
      effects: [
        {
          type: "dealDamage",
          amount: 20,
          damageType: "non-clash",
          target: {
            type: "card",
            controller: "opponent",
            zones: ["clash"],
            cardTypes: ["clash"],
            chosen: true,
          },
        },
      ],
    });
    const expensive = clashCard({
      id: "linn-expensive",
      name: "Expensive",
      colors: [],
      cost: { total: 3 },
      attack: 1,
      defense: 1,
      affiliation: "alpha",
      text: "",
    });
    const exclusive = clashCard({
      id: "linn-exclusive",
      name: "Exclusive",
      colors: [],
      cost: { total: 0 },
      attack: 1,
      defense: 1,
      affiliation: "alpha",
      text: "",
      keywords: ["exclusive"],
    });
    const game = Spec.fromFixture({
      definitions: [kill, expensive, exclusive],
      playerOne: { hand: [linn, kill], resource: [linn, linn, linn] },
      playerTwo: { clash: [gur], oblivion: [linn, expensive, exclusive], deck: [haven, recall] },
    });
    game.playerOne.play(linn);
    resolveToChoice(game);
    game.resolveTriggerOrder();
    game.resolveTriggerTargets();
    answer(game, "yes");
    expect(game.playerTwo.at(gur, "clash").counters.bounty).toBe(1);
    expect(game.playerTwo.zone(haven)).toBe("oblivion");
    game.playerOne.play(kill, game.playerTwo.at(gur, "clash"));
    settle(game);
    game.playerOne.endTurn();
    expect(game.state.phase.name).toBe("endOfTurn");
    expect(game.state.activePlayer).toBe("player-one");
    const choice = game.state.pendingChoices[0];
    expect(choice.kind).toBe("target");
    if (choice.kind !== "target") throw new Error("Expected return choice");
    expect(choice.candidates).not.toContain(game.playerTwo.at(linn, "oblivion").instanceId);
    expect(choice.candidates).not.toContain(game.playerTwo.at(expensive, "oblivion").instanceId);
    expect(choice.candidates).not.toContain(game.playerTwo.at(exclusive, "oblivion").instanceId);
    const returned = game.playerTwo.at(gur, "oblivion");
    game.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: returned.instanceId,
    });
    answer(game, "yes");
    expect(game.zone(returned)).toBe("clash");
    expect(returned.controller).toBe("player-one");
    expect(returned.owner).toBe("player-two");
    expect(game.state.activePlayer).toBe("player-two");
    expect(game.state.phase.name).toBe("expansion");
  },
);

it("Zhao Li shares the first Accessory limit across plays and sets and buffs only Earth Clash cards", () => {
  const zhao = getCard("ac-ac6-188");
  const game = Spec.fromFixture({
    playerOne: { clash: [zhao, haven, gur], hand: [moxie, controlling] },
  });
  const ownHaven = game.playerOne.at(haven, "clash");
  const ownGur = game.playerOne.at(gur, "clash");
  const baseline = {
    havenAttack: game.atk(ownHaven),
    havenDefense: game.dfn(ownHaven),
    gurAttack: game.atk(ownGur),
  };
  game.playerOne.set(moxie);
  expect(game.atk(ownHaven)).toBe(baseline.havenAttack + 1);
  expect(game.dfn(ownHaven)).toBe(baseline.havenDefense + 1);
  expect(game.atk(ownGur)).toBe(baseline.gurAttack);
  game.playerOne.set(controlling);
  expect(game.atk(ownHaven)).toBe(baseline.havenAttack + 1);
  game.playerOne.endTurn();
  expect(game.atk(ownHaven)).toBe(baseline.havenAttack + 1);
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  game.playerTwo.endTurn();
  expect(game.atk(ownHaven)).toBe(baseline.havenAttack);
});

it("Zhao Li draws once when its controller activates a Trap", () => {
  const zhao = getCard("ac-ac6-188");
  const game = Spec.fromFixture({
    playerOne: { hand: [gur], resource: [blackResource] },
    playerTwo: {
      clash: [zhao],
      accessory: [{ card: moxie, faceDown: true, setOnTurn: 1 }],
      resource: [blackResource],
      deck: [haven],
    },
  });
  game.playerOne.play(gur);
  game.playerTwo.respond(moxie);
  settle(game);
  expect(game.playerTwo.handCount()).toBe(1);
});

it("Clarity lets its owner order Foretell, reveal, and choose the attack bonus capped at three", () => {
  const clarity = getCard("ac-vtd1-001-p-black");
  const four = action({
    id: "meta-four-pips",
    name: "Four pips fixture",
    colors: ["black"],
    cost: { total: 5, pips: { black: 4 } },
    subtype: "basic",
    effects: [],
  });
  const game = Spec.fromFixture({
    definitions: [four],
    playerOne: { contender: clarity, deck: [four, recall, haven] },
  });
  game.playerOne.attack(game.playerOne.contender(), game.playerTwo.contender());
  answer(game, "0"); // Four-pip card stays on top.
  answer(game, "1"); // The second looked-at card goes to the bottom.
  expect(game.state.deckOrder["player-one"].map((id) => game.state.cards[id].definitionId)).toEqual(
    [four.id, haven.id, recall.id],
  );
  answer(game, "1"); // Put the revealed card into Oblivion.
  expect(game.playerOne.zone(four)).toBe("oblivion");
  expect(game.atk(game.playerOne.contender())).toBe(4);
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  game.clashToDamage();
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  expect(game.atk(game.playerOne.contender())).toBe(1);
});

it("Clarity can put the revealed card into hand and does not trigger when an ally attacks", () => {
  const clarity = getCard("ac-vtd1-001-p-black");
  const game = Spec.fromFixture({
    playerOne: { contender: clarity, clash: [gur], deck: [haven, recall] },
  });
  game.playerOne.attack(gur, game.playerTwo.contender());
  expect(game.state.pendingChoices).toHaveLength(0);
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  game.clashToDamage();
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  game.playerOne.attack(game.playerOne.contender(), game.playerTwo.contender());
  answer(game, "0");
  answer(game, "0");
  answer(game, "0");
  expect(game.playerOne.zone(haven)).toBe("hand");
  expect(game.atk(game.playerOne.contender())).toBe(1);
});

it("Absence completes its optional draw before Void and the opponent's Expansion", () => {
  const absence = getCard("ac-ac7-001");
  const host = getCard("ac-ac7-015");
  const game = Spec.fromFixture({
    playerOne: {
      contender: absence,
      health: 20,
      deck: [host, haven, recall],
      resource: [blackResource, blackResource],
    },
    playerTwo: { deck: [haven, recall] },
  });
  game.playerOne.activatePortal();
  answerCurrent(game, game.playerOne.contender().instanceId);
  game.playerOne.endTurn();
  answer(game, "yes");
  expect(game.playerOne.zone(host)).toBe("banished");
  expect(game.playerOne.health()).toBe(20); // Void waits until this ability completes.
  expect(game.playerTwo.handCount()).toBe(0);
  answer(game, "yes");
  expect(game.playerOne.zone(haven)).toBe("hand");
  expect(game.playerOne.health()).toBe(21);
  expect(game.playerTwo.health()).toBe(24);
  expect(game.playerTwo.handCount()).toBe(1);
});

it("Absence plays a Void Clash from Banish and pays its specific resource cost as health", () => {
  const absence = getCard("ac-ac7-001");
  const host = getCard("ac-ac7-015");
  const game = Spec.fromFixture({
    definitions: [banishChosen],
    playerOne: {
      contender: absence,
      health: 18,
      hand: [banishChosen],
      oblivion: [host],
      resource: [blackResource, blackResource, blackResource, blackResource],
    },
  });
  const copy = game.playerOne.at(host, "oblivion");
  game.playerOne.play(banishChosen, copy);
  settle(game);
  expect(game.playerOne.health()).toBe(19);
  game.run({ type: "playCard", playerId: "player-one", cardId: copy.instanceId });
  settle(game);
  expect(game.zone(copy)).toBe("clash");
  expect(game.playerOne.health()).toBe(17);
});

it("Overseer validates two targets in one Oblivion before sacrificing the chosen Clash", () => {
  const overseer = getCard("ac-ac4-008");
  const game = Spec.fromFixture({
    playerOne: {
      clash: [overseer, gur],
      oblivion: [haven],
      resource: [blackResource, blackResource],
    },
    playerTwo: { oblivion: [gur, morac] },
  });
  game.playerOne.activatePortal();
  const source = game.playerOne.at(overseer, "clash");
  const first = game.playerTwo.at(gur, "oblivion");
  const second = game.playerTwo.at(morac, "oblivion");
  expect(
    game.fail({
      type: "activateAbility",
      playerId: "player-one",
      cardId: source.instanceId,
      abilityIndex: 0,
      targetId: first.instanceId,
      targetIds: [game.playerOne.at(haven, "oblivion").instanceId],
    }),
  ).toContain("required legal targets");
  expect(game.playerOne.zone(gur)).toBe("clash");
  game.run({
    type: "activateAbility",
    playerId: "player-one",
    cardId: source.instanceId,
    abilityIndex: 0,
    targetId: first.instanceId,
    targetIds: [second.instanceId],
    sendCostCardIds: [game.playerOne.at(gur, "clash").instanceId],
  });
  resolveToChoice(game);
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  settle(game);
  expect(game.playerOne.zone(gur)).toBe("oblivion");
  expect(game.zone(first)).toBe("banished");
  expect(game.zone(second)).toBe("banished");
  expect(
    game.fail({
      type: "activateAbility",
      playerId: "player-one",
      cardId: source.instanceId,
      abilityIndex: 0,
      targetId: game.playerOne.at(haven, "oblivion").instanceId,
    }),
  ).toContain("already been activated");
});

it("Trugg returns the declared Discarded Clash, can set it, and readies the selected resource", () => {
  const trugg = getCard("ac-ac6-181");
  const game = Spec.fromFixture({
    playerOne: { clash: [trugg], oblivion: [haven, gur], resource: [blackResource, blueResource] },
  });
  game.playerOne.activatePortal();
  const returned = game.playerOne.at(gur, "oblivion");
  game.run({
    type: "activateAbility",
    playerId: "player-one",
    cardId: game.playerOne.at(trugg, "clash").instanceId,
    abilityIndex: 1,
    targetId: returned.instanceId,
  });
  resolveToChoice(game);
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  answer(game, "yes");
  const banishChoice = game.state.pendingChoices[0];
  if (banishChoice.kind !== "modal") throw new Error("Expected banish selection");
  const chosen = banishChoice.options.find((option) => option.label === haven.name);
  if (!chosen) throw new Error("Missing Haven selection");
  answer(game, chosen.id);
  answer(game, "yes");
  const resource = game.playerOne.at(blueResource, "resource");
  answer(game, resource.instanceId);
  expect(game.zone(returned)).toBe("accessory");
  expect(returned.faceDown).toBe(true);
  expect(game.ready(resource)).toBe(true);
  expect(game.playerOne.zone(haven)).toBe("banished");
});

it("Shadow Incarnate must attack and banishes a weaker live Clash before gaining its counter", () => {
  const shadow = getCard("ac-ac7-016");
  const weak = clashCard({
    id: "meta-weak",
    name: "Weak fixture",
    colors: [],
    cost: { total: 0 },
    affiliation: "rogue",
    attack: 0,
    defense: 1,
    text: "",
  });
  const game = Spec.fromFixture({
    definitions: [weak],
    playerOne: {
      contender: getCard("ac-ac7-001"),
      hand: [shadow],
      resource: [blackResource, blackResource, blackResource],
    },
    playerTwo: { clash: [weak, getCard("ac-pg-003")] },
  });
  const copy = game.playerOne.play(shadow);
  settle(game);
  expect(game.playerOne.health()).toBe(24);
  expect(game.playerOne.endTurnFail()).toContain("attack");
  game.playerOne.attack(copy, game.playerTwo.contender());
  const victim = game.playerTwo.at(weak, "clash");
  const choice = game.state.pendingChoices[0];
  if (choice.kind !== "target") throw new Error("Expected target");
  expect(choice.candidates).not.toContain(
    game.playerTwo.at(getCard("ac-pg-003"), "clash").instanceId,
  );
  game.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: victim.instanceId,
  });
  expect(game.zone(victim)).toBe("banished");
  expect(copy.counters["+1/+1"]).toBe(1);
  expect(game.atk(copy)).toBe(2);
});

it("Cataclysmic Surge banishes defeated cards and preserves New Host's Victory", () => {
  const catac = getCard("ac-ac7-200");
  const host = getCard("ac-ac7-015");
  const game = Spec.fromFixture({
    playerOne: {
      contender: getCard("ac-ac7-001"),
      health: 20,
      clashground: [catac],
      clash: [host],
    },
    playerTwo: { clash: [{ card: morac, ready: false }] },
  });
  game.playerOne.attack(host, game.playerTwo.at(morac, "clash"));
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  game.clashToDamage();
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  expect(game.playerTwo.zone(morac)).toBe("banished");
  expect(game.playerTwo.health()).toBe(24);
});

it("Cataclysmic Surge acts before Ready and Draw and banishes itself on leaving play", () => {
  const catac = getCard("ac-ac7-200");
  const game = Spec.fromFixture({
    definitions: [sendChosen],
    playerOne: { contender: getCard("ac-ac7-001"), clashground: [catac] },
    playerTwo: { hand: [haven, sendChosen], deck: [recall] },
  });
  game.playerOne.endTurn();
  expect(game.playerTwo.handCount()).toBe(2);
  chooseLabel(game, "Banish");
  chooseLabel(game, haven.name);
  expect(game.playerTwo.zone(haven)).toBe("banished");
  expect(game.playerTwo.handCount()).toBe(2);
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  game.playerTwo.play(sendChosen, game.playerOne.at(catac, "clashground"));
  settle(game);
  expect(game.playerOne.zone(catac)).toBe("banished");
  expect(game.state.nextReduction["player-one"][0]).toMatchObject({
    cardAlternatives: [{ cardTypes: ["clash"], characterName: "The Absence" }],
    color: "black",
  });
});

it("From Life to Death pays four health for four black pips, removes a Clash, and banishes itself", () => {
  const removal = getCard("ac-ac5-032");
  const game = Spec.fromFixture({
    playerOne: { clash: [gur] },
    playerTwo: { hand: [removal], resource: [blackResource] },
  });
  const attacker = game.playerOne.at(gur, "clash");
  game.playerOne.attack(attacker, game.playerTwo.contender());
  const card = game.playerTwo.at(removal, "hand");
  expect(
    game.fail({
      type: "respond",
      playerId: "player-two",
      cardId: card.instanceId,
      targetId: attacker.instanceId,
      healthReduction: 5,
    }),
  ).toContain("health");
  expect(game.playerTwo.health()).toBe(25);
  game.run({
    type: "respond",
    playerId: "player-two",
    cardId: card.instanceId,
    targetId: attacker.instanceId,
    healthReduction: 4,
  });
  settle(game);
  expect(game.playerTwo.health()).toBe(21);
  expect(game.zone(attacker)).toBe("oblivion");
  expect(game.zone(card)).toBe("banished");
});

it("Shadowstrike can sacrifice two allies while Portal is open and heals the initial attacking stat", () => {
  const shadowstrike = getCard("ac-ac7-028");
  const open = action({
    id: "meta-open",
    name: "Open fixture",
    colors: [],
    cost: { total: 0 },
    subtype: "basic",
    effects: [{ type: "activatePortal" }],
  });
  const run = Spec.fromFixture({
    definitions: [open],
    playerOne: { hand: [open], clash: [morac] },
    playerTwo: {
      health: 18,
      clash: [haven, gur],
      accessory: [{ card: shadowstrike, faceDown: true, setOnTurn: 1 }],
    },
  });
  run.playerOne.play(open);
  settle(run);
  const attacker = run.playerOne.at(morac, "clash");
  run.playerOne.attack(attacker, run.playerTwo.contender());
  run.run({
    type: "respond",
    playerId: "player-two",
    cardId: run.playerTwo.at(shadowstrike, "accessory").instanceId,
    targetId: attacker.instanceId,
    costReductionSacrificeIds: [
      run.playerTwo.at(haven, "clash").instanceId,
      run.playerTwo.at(gur, "clash").instanceId,
    ],
  });
  settle(run);
  expect(run.playerOne.zone(morac)).toBe("oblivion");
  expect(run.playerTwo.zone(haven)).toBe("oblivion");
  expect(run.playerTwo.zone(gur)).toBe("oblivion");
  expect(run.playerTwo.health()).toBe(20);
});

it("Colonel attaches the selected Weapon for free and protects armed Earth Clash cards from non-clash damage", () => {
  const colonel = getCard("ac-ac5-011");
  const binoculars = getCard("ac-ac1-016");
  const game = Spec.fromFixture({
    definitions: [damageChosen],
    playerOne: {
      hand: [colonel, damageChosen],
      clash: [haven],
      accessory: [binoculars],
      resource: [blackResource, blackResource, blackResource],
    },
  });
  game.playerOne.play(colonel);
  resolveToChoice(game);
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  const host = game.playerOne.at(haven, "clash");
  chooseLabel(game, binoculars.name);
  expect(game.playerOne.at(binoculars, "clash").attachedTo).toBe(host.instanceId);
  game.playerOne.play(damageChosen, host);
  settle(game);
  expect(game.zone(host)).toBe("clash");
  expect(host.phaseDamage).toBe(0);
});

it("Marcus sacrifices itself and the chosen ally to negate an Action", () => {
  const marcus = getCard("ac-pg-003");
  const game = Spec.fromFixture({
    definitions: [damageChosen],
    playerOne: { hand: [damageChosen] },
    playerTwo: { clash: [marcus, gur] },
  });
  const ally = game.playerTwo.at(gur, "clash");
  game.playerOne.play(damageChosen, ally);
  game.playerTwo.activate(marcus, 0);
  resolveToChoice(game);
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  chooseLabel(game, gur.name);
  game.resolveOblivionOrder();
  settle(game);
  expect(game.playerTwo.zone(marcus)).toBe("oblivion");
  expect(game.zone(ally)).toBe("oblivion");
  expect(game.state.moveLog.some((log) => log.type === "effect.negate")).toBe(true);
});

it("Entropy's Palace declares its Enter damage target and each player chooses Banish cards", () => {
  const entropy = getCard("ac-ac7-175");
  const game = Spec.fromFixture({
    playerOne: {
      hand: [entropy],
      oblivion: [haven, recall, moxie],
      resource: [blackResource, blackResource, blackResource],
    },
    playerTwo: { clash: [gur], oblivion: [haven, recall, moxie] },
  });
  const victim = game.playerTwo.at(gur, "clash");
  game.playerOne.play(entropy, victim);
  resolveToChoice(game);
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  chooseLabel(game, haven.name);
  chooseLabel(game, recall.name);
  chooseLabel(game, "Done");
  expect(game.zone(victim)).toBe("banished");
  expect(game.state.pendingChoices[0].playerId).toBe("player-two");
  chooseLabel(game, moxie.name);
  chooseLabel(game, recall.name);
  expect(game.playerTwo.zone(moxie)).toBe("banished");
  expect(game.playerTwo.zone(recall)).toBe("banished");
  expect(game.playerTwo.zone(haven)).toBe("oblivion");
});

it("Engaged Harbinger of Death resists opposing Oblivion effects but can return to hand", () => {
  const clarity = getCard("ac-ac2-121");
  const game = Spec.fromFixture({
    definitions: [sendChosen, returnChosen],
    playerOne: { hand: [sendChosen, returnChosen] },
    playerTwo: { clash: [{ card: clarity, ready: false }] },
  });
  const target = game.playerTwo.at(clarity, "clash");
  game.playerOne.play(sendChosen, target);
  settle(game);
  expect(game.zone(target)).toBe("clash");
  game.playerOne.play(returnChosen, target);
  settle(game);
  expect(game.zone(target)).toBe("hand");
});

it("Marcus's Challenge discount reduces a black Clashground pip for this turn", () => {
  const marcus = getCard("ac-pg-003");
  const ground = getCard("ac-ac3-003");
  const boost = action({
    id: "meta-marcus-boost",
    name: "Boost fixture",
    colors: [],
    cost: { total: 0 },
    subtype: "basic",
    effects: [
      {
        type: "modifyStats",
        target: { type: "card", controller: "friendly", zones: ["clash"] },
        attack: 2,
        defense: 1,
        duration: "endOfTurn",
      },
    ],
  });
  const run = Spec.fromFixture({
    definitions: [boost, sendChosen],
    playerOne: {
      clash: [marcus],
      hand: [boost, ground, ground, sendChosen],
      resource: [blackResource],
    },
  });
  run.playerOne.play(boost);
  settle(run);
  run.playerOne.attack(marcus, run.playerTwo.contender());
  run.playerTwo.passRound();
  run.clashToDamage();
  const played = run.playerOne.play(ground);
  settle(run);
  expect(run.zone(played)).toBe("clashground");
  run.playerOne.play(sendChosen, played);
  settle(run);
  run.playerOne.endTurn();
  run.playerTwo.turn("skip");
  run.playerTwo.endTurn();
  run.playerOne.turn("skip");
  expect(run.playerOne.playFail(ground)).toContain("resource");
});

it("Amazon Rainforest draws one extra Expansion card, then requires the chosen discard", () => {
  const amazon = getCard("ac-ac1-025");
  const game = Spec.fromFixture({
    playerOne: { clashground: [amazon], deck: [haven, recall, gur] },
  });
  game.playerOne.endTurn();
  const first = game.state.pendingChoices[0];
  if (first.kind !== "target") throw new Error("Expected discard choice");
  answer(game, first.candidates[0]);
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  game.playerTwo.endTurn();
  expect(game.playerOne.handCount()).toBe(2);
  answer(game, game.playerOne.at(recall, "hand").instanceId);
  expect(game.playerOne.handCount()).toBe(1);
  expect(game.playerOne.zone(recall)).toBe("oblivion");
});

it("Chaotic Unmaking pays its discard before Standby and taxes each opponent draw with Portal open", () => {
  const chaotic = getCard("ac-ac7-186");
  const game = Spec.fromFixture({
    portalOpen: true,
    playerOne: { hand: [chaotic, haven], resource: [blackResource, blackResource, blackResource] },
    playerTwo: { deck: [recall, gur] },
  });
  const source = game.playerOne.at(chaotic, "hand");
  const discarded = game.playerOne.at(haven, "hand");
  game.run({
    type: "playCard",
    playerId: "player-one",
    cardId: source.instanceId,
    discardCostIds: [discarded.instanceId],
  });
  expect(game.zone(discarded)).toBe("oblivion");
  settle(game);
  game.playerOne.endTurn();
  expect(game.playerTwo.health()).toBe(24);
  expect(game.playerTwo.handCount()).toBe(1);
});

it("Endbringer revives the chosen Harbinger and applies both its stats and Necrotic", () => {
  const endbringer = getCard("ac-ac2-010");
  const overseer = getCard("ac-ac4-008");
  const game = Spec.fromFixture({
    portalOpen: true,
    playerOne: { clash: [endbringer], oblivion: [overseer], deck: [haven, recall] },
    playerTwo: { clash: [gur, haven] },
  });
  game.playerOne.endTurn();
  expect(game.state.pendingChoices[0].playerId).toBe("player-two");
  chooseLabel(game, gur.name);
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  game.playerTwo.endTurn();
  const revived = game.playerOne.at(overseer, "oblivion");
  answer(game, "yes");
  expect(game.zone(revived)).toBe("clash");
  expect(game.atk(revived)).toBe(3);
  expect(game.dfn(revived)).toBe(3);
  expect(effectiveKeywords(game.state, revived.instanceId)).toContain("necrotic");
});

it("Colonel taxes the controller of a Clash returned from either player's Oblivion", () => {
  const colonel = getCard("ac-ac5-011");
  const revive = action({
    id: "meta-revive",
    name: "Revive fixture",
    colors: [],
    cost: { total: 0 },
    subtype: "basic",
    effects: [
      {
        type: "tutor",
        controller: "friendly",
        target: {
          type: "card",
          controller: "any",
          zones: ["oblivion"],
          cardTypes: ["clash"],
          chosen: true,
        },
        destination: "clash",
      },
    ],
  });
  const game = Spec.fromFixture({
    definitions: [revive],
    playerOne: { hand: [revive], clash: [colonel] },
    playerTwo: { oblivion: [gur] },
  });
  const returned = game.playerTwo.at(gur, "oblivion");
  game.playerOne.play(revive, returned);
  settle(game);
  expect(returned.controller).toBe("player-one");
  expect(game.playerOne.health()).toBe(28);
  expect(game.playerTwo.health()).toBe(25);
});

it("Entropy's Palace loses two health for its owner when it leaves play", () => {
  const entropy = getCard("ac-ac7-175");
  const game = Spec.fromFixture({
    definitions: [sendChosen],
    playerOne: { hand: [sendChosen], clashground: [entropy] },
  });
  game.playerOne.play(sendChosen, game.playerOne.at(entropy, "clashground"));
  settle(game);
  expect(game.playerOne.health()).toBe(28);
});

it("Queued triggers can be copied while a choice is open and resolve only in the copied game", () => {
  const observer = (id: string) =>
    clashCard({
      id,
      name: id,
      colors: [],
      cost: { total: 0 },
      affiliation: "rogue",
      attack: 1,
      defense: 2,
      text: "",
      abilities: [
        {
          kind: "triggered",
          text: "Optional heal fixture",
          trigger: { event: "sentToOblivion" },
          observer: { controller: "friendly", cardTypes: ["clash"] },
          optional: true,
          effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
        },
      ],
    });
  const first = observer("meta-observer-one"),
    second = observer("meta-observer-two");
  const game = Spec.fromFixture({
    definitions: [first, second, sendChosen],
    playerOne: { health: 20, hand: [sendChosen], clash: [first, second, gur] },
  });
  game.playerOne.play(sendChosen, game.playerOne.at(gur, "clash"));
  resolveToChoice(game);
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  expect(game.state.pendingTriggers.length).toBeGreaterThan(0);
  const copy = Spec.fromState(structuredClone(game.state));
  answer(copy, "yes");
  answer(copy, "no");
  expect(copy.playerOne.health()).toBe(21);
  expect(game.playerOne.health()).toBe(20);
  expect(game.state.pendingChoices).toHaveLength(1);
  expect(game.state.pendingTriggers.length).toBeGreaterThan(0);
});

it("Challenge choices remain in the Damage Step until Portal effects finish (504.2g.2)", () => {
  const absence = getCard("ac-ac7-001");
  const game = Spec.fromFixture({
    playerOne: { contender: absence },
    playerTwo: { contender: blackContender },
  });
  game.playerOne.attack(absence, game.playerTwo.contender());
  game.clashToDamage();
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  expect(game.state.phase.name).toBe("clash");
  expect(game.state.clash?.step).toBe("damage");
  expect(game.state.pendingChoices[0]?.kind).toBe("option");
  answerCurrent(game, "yes");
  expect(game.state.phase.name).toBe("clash");
  answerCurrent(game, game.playerOne.contender().instanceId);
  expect(game.state.phase.name).toBe("primary");
  expect(game.state.clash).toBeNull();
});

it("Death's Defeat choice resolves before Death leaves the Clash Zone (504.2g)", () => {
  const dreadful = getCard("ac-ac2-009");
  const game = Spec.fromFixture({
    playerOne: { clash: [dreadful] },
    playerTwo: { contender: blackContender, health: 25 },
  });
  const death = game.playerOne.at(dreadful, "clash");
  game.playerOne.attack(death, game.playerTwo.contender());
  game.clashToDamage();
  game.resolveTriggerOrder();
  expect(game.state.pendingChoices[0]).toMatchObject({
    kind: "target",
    triggerTarget: expect.any(Object),
  });
  expect(game.playerOne.zone(death)).toBe("clash");
  expect(game.state.phase.name).toBe("clash");
  expect(game.state.pendingDefeats).toEqual([
    { cardId: death.instanceId, destination: "oblivion" },
  ]);
  const beforeDraw = game.state.deckOrder["player-two"].length;
  const declaration = game.state.pendingChoices[0];
  game.run({
    type: "resolveChoice",
    playerId: declaration.playerId,
    choiceId: declaration.id,
    optionId: game.playerTwo.contender().instanceId,
  });
  expect(game.playerTwo.health()).toBe(21); // two clash damage, then two health lost
  expect(game.state.deckOrder["player-two"]).toHaveLength(beforeDraw - 1);
  expect(game.playerOne.zone(death)).toBe("oblivion");
  expect(game.state.phase.name).toBe("primary");
  expect(game.state.pendingDefeats).toEqual([]);
});

it("damage and terminal results are logged once per event", () => {
  const game = Spec.fromFixture({ playerOne: { clash: [gur] }, playerTwo: { health: 1 } });
  game.playerOne.attack(gur, game.playerTwo.contender());
  game.clashToDamage();
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  expect(game.state.phase.name).toBe("complete");
  expect(game.state.moveLog.filter((log) => log.type === "effect.damage")).toHaveLength(2);
  expect(game.state.moveLog.filter((log) => log.type === "framework.gameOver")).toHaveLength(1);
});

it("simultaneous Challenges resolve from the top of APNAP Standby, including Portal cascades", () => {
  const clarity = getCard("ac-vtd1-001-p-black"),
    absence = getCard("ac-ac7-001");
  const game = Spec.fromFixture({
    playerOne: { contender: clarity, health: 10, oblivion: [haven] },
    playerTwo: { contender: absence, health: 10 },
  });
  game.playerOne.attack(clarity, game.playerTwo.contender());
  answer(game, "0");
  answer(game, "0");
  answer(game, "0");
  game.clashToDamage();
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  expect(game.state.pendingChoices[0]?.sourceId).toBe(game.playerTwo.contender().instanceId);
  answerCurrent(game, "yes");
  // A new Portal trigger goes above the older unresolved Clarity Challenge.
  expect(game.state.pendingChoices[0]?.sourceId).toBe(game.playerTwo.contender().instanceId);
  answerCurrent(game, game.playerTwo.contender().instanceId);
  expect(game.state.pendingChoices[0]?.sourceId).toBe(game.playerOne.contender().instanceId);
  answer(game, game.playerOne.at(haven, "oblivion").instanceId);
  expect(game.state.phase.name).toBe("primary");
  expect(game.state.placedTriggerCount).toBe(0);
});

it("Defeat and Victory share the Damage-Step APNAP batch (504.2g.1)", () => {
  const host = getCard("ac-ac7-015"),
    death = getCard("ac-ac2-009");
  const game = Spec.fromFixture({
    playerOne: { contender: blackContender, clash: [host] },
    playerTwo: { clash: [{ card: death, ready: false }] },
  });
  game.playerOne.attack(host, game.playerTwo.at(death, "clash"));
  game.clashToDamage();
  game.resolveTriggerOrder();
  expect(game.state.pendingChoices[0]).toMatchObject({
    kind: "target",
    triggerTarget: expect.any(Object),
  });
  // Declare the active player's Victory target before the nonactive player's Defeat target.
  expect(game.state.pendingChoices[0]?.sourceId).toBe(game.playerOne.at(host, "clash").instanceId);
  const victory = game.state.pendingChoices[0];
  game.run({
    type: "resolveChoice",
    playerId: victory.playerId,
    choiceId: victory.id,
    optionId: game.playerTwo.contender().instanceId,
  });
  expect(game.state.pendingChoices[0]?.sourceId).toBe(game.playerTwo.at(death, "clash").instanceId);
  expect(
    game.state.pendingTriggers.some((trigger) => trigger.ability.trigger.event === "victory"),
  ).toBe(true);
  const logStart = game.state.moveLog.length;
  const declaration = game.state.pendingChoices[0];
  game.run({
    type: "resolveChoice",
    playerId: declaration.playerId,
    choiceId: declaration.id,
    optionId: game.playerTwo.contender().instanceId,
  });
  // Resolution remains LIFO: nonactive Defeat (loss + draw), then active Victory (loss).
  expect(
    game.state.moveLog
      .slice(logStart)
      .filter((entry) => ["effect.health", "effect.draw"].includes(entry.type))
      .map((entry) => entry.type),
  ).toEqual(["effect.health", "effect.draw", "effect.health"]);
  expect(game.playerTwo.zone(death)).toBe("oblivion");
  expect(game.state.phase.name).toBe("primary");
});

it("end-of-Clash attack grants persist through Challenge choices and expire after them", () => {
  const clarity = getCard("ac-vtd1-001-p-black");
  const game = Spec.fromFixture({
    playerOne: { contender: clarity, health: 10, deck: [morac, haven] },
    playerTwo: { contender: blackContender },
  });
  game.playerOne.attack(clarity, game.playerTwo.contender());
  answer(game, "0");
  answer(game, "0");
  chooseLabel(game, "Oblivion");
  game.clashToDamage();
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  expect(game.playerOne.atk(clarity)).toBe(2);
  expect(game.state.phase.name).toBe("clash");
  answer(game, game.playerOne.at(morac, "oblivion").instanceId);
  expect(game.playerOne.atk(clarity)).toBe(1);
  expect(game.state.phase.name).toBe("primary");
});

it("Clarity's Challenge sees the health threshold reached by simultaneous counterstrike damage", () => {
  const clarity = getCard("ac-vtd1-001-p-black");
  const game = Spec.fromFixture({
    playerOne: { contender: clarity, health: 16, oblivion: [haven] },
    playerTwo: { contender: blackContender },
  });
  game.playerOne.attack(clarity, game.playerTwo.contender());
  answer(game, "0");
  answer(game, "0");
  answer(game, "0");
  game.clashToDamage();
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  expect(game.playerOne.health()).toBe(15);
  expect(game.state.pendingChoices[0]?.sourceId).toBe(game.playerOne.contender().instanceId);
  answer(game, game.playerOne.at(haven, "oblivion").instanceId);
  expect(game.state.phase.name).toBe("primary");
});
