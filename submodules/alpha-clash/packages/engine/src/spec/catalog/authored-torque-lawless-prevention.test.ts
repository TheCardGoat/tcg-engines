import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { effectiveKeywords, previewResourceCost } from "../../index.ts";
import { Spec } from "../../testing/index.ts";
const torque = getCard("ac-ac2-106");
const hero: AcContenderCard = {
  id: "paid-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 4,
  defense: 0,
};
const other: AcClashCard = {
  id: "paid-other",
  name: "Torque, Helper",
  cardType: "clash",
  colors: ["red"],
  cost: { total: 0 },
  attack: 2,
  defense: 8,
};
const red: AcActionCard = {
  id: "paid-red",
  name: "Red",
  cardType: "action",
  subtype: "basic",
  colors: ["red"],
  cost: { total: 0 },
  effects: [],
};
const blue: AcActionCard = { ...red, id: "paid-blue", name: "Blue", colors: ["blue"] };
const damage: AcActionCard = {
  ...red,
  id: "paid-damage",
  name: "Damage",
  effects: [
    {
      type: "dealDamage",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      amount: 4,
      damageType: "clash",
    },
    { type: "draw", controller: "friendly", amount: 1 },
  ],
};
const nonclash: AcActionCard = {
  ...damage,
  id: "paid-nonclash",
  name: "Nonclash",
  effects: [
    {
      type: "dealDamage",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      amount: 4,
      damageType: "non-clash",
    },
  ],
};
const suppress: AcActionCard = {
  ...red,
  id: "paid-suppress",
  name: "Suppress",
  effects: [
    { type: "suppressAbilities", target: { type: "card", zones: ["clash"], chosen: true } },
  ],
};
const barrier: AcActionCard = {
  ...red,
  id: "paid-barrier",
  name: "Barrier",
  effects: [
    {
      type: "preventNextDamage",
      target: { type: "card", zones: ["clash"], chosen: true },
      amount: 4,
      damageType: "clash",
      duration: "endOfTurn",
    },
  ],
};
function fixture(resources = [red, red, red], companions: readonly AcClashCard[] = [other]) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, other, red, blue, damage, nonclash, suppress, barrier, ...companions],
    playerOne: {
      contender: hero,
      clash: [torque, ...companions],
      resource: resources,
      hand: [suppress, barrier],
      deck: [red, red],
    },
    playerTwo: { contender: hero, clash: [other], hand: [damage, nonclash], deck: [red, red] },
  });
}
function ready(g: Spec) {
  return Object.values(g.state.cards).filter(
    (c) => c.controller === "player-one" && c.zone === "resource" && c.ready,
  ).length;
}
function start(g: Spec) {
  g.playerOne.attack(torque, g.playerTwo.contender());
  g.clashToDamage();
}
function option(g: Spec, id: string) {
  const choice = g.state.pendingChoices[0];
  if (!choice) throw new Error("Missing choice");
  g.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId: id });
}
function select(g: Spec, label: string) {
  const choice = g.state.pendingChoices[0];
  if (choice?.kind !== "modal") throw new Error("Missing card selection");
  const chosen = choice.options.find((o) => o.label === label);
  if (!chosen) throw new Error("Missing option " + label);
  option(g, chosen.id);
}
function effectDamage(g: Spec, card = damage) {
  g.playerOne.endTurn();
  g.playerTwo.pass();
  g.playerTwo.playAndResolve(card, g.playerOne.at(torque, "clash"));
}
it("pays RR before preventing lethal clash damage and granting another Torque its bonus", () => {
  const g = fixture();
  start(g);
  expect(g.state.pendingChoices[0].playerId).toBe("player-one");
  expect(g.playerTwo.health()).toBe(30);
  expect(ready(g)).toBe(3);
  option(g, "yes");
  expect(ready(g)).toBe(1);
  expect(g.playerTwo.health()).toBe(30);
  select(g, other.name);
  expect(g.zone(torque)).toBe("clash");
  expect(g.playerTwo.health()).toBe(25);
  expect(g.playerOne.atk(other)).toBe(4);
  expect(g.playerOne.dfn(other)).toBe(10);
  expect(effectiveKeywords(g.state, g.playerOne.at(other, "clash").instanceId)).toContain(
    "breakthrough",
  );
  expect(
    g.state.moveLog.some(
      (l) => l.type === "effect.prevent" && l.message.includes("prevents 4 damage"),
    ),
  ).toBe(true);
});
it("declining prevention leaves resources ready and allows lethal damage", () => {
  const g = fixture();
  start(g);
  option(g, "no");
  expect(ready(g)).toBe(3);
  expect(g.zone(torque)).toBe("oblivion");
  expect(g.playerOne.atk(other)).toBe(2);
});
it("paid prevention quotes RR and spends only the explicitly selected resources after JSON", () => {
  const original = fixture();
  start(original);
  const g = Spec.fromState(JSON.parse(JSON.stringify(original.state)));
  const resources = Object.values(g.state.cards).filter(
    (c) => c.controller === "player-one" && c.zone === "resource",
  );
  const choice = g.state.pendingChoices[0];
  const command = {
    type: "resolveChoice" as const,
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: "yes",
  };
  const before = structuredClone(g.state);
  expect(previewResourceCost(g.state, command)).toEqual({ total: 2, pips: { red: 2 } });
  expect(g.state).toEqual(before);
  g.run({
    ...command,
    resourcePayment: resources
      .slice(1)
      .map((c) => ({ cardId: c.instanceId, color: "red" as const })),
  });
  expect(g.state.cards[resources[0].instanceId].ready).toBe(true);
  expect(resources.slice(1).every((c) => !g.state.cards[c.instanceId].ready)).toBe(true);
  select(g, other.name);
  expect(g.zone(torque)).toBe("clash");
  expect(g.playerTwo.health()).toBe(25);
});
it("a legal resource color that misses a prevention pip is rejected without consuming the choice", () => {
  const g = fixture([red, red, blue]);
  start(g);
  const choice = g.state.pendingChoices[0];
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: "yes",
      resourcePayment: [
        { cardId: g.playerOne.at(red, "resource").instanceId, color: "red" },
        { cardId: g.playerOne.at(blue, "resource").instanceId, color: "blue" },
      ],
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("resource declarations cannot be attached to an unrelated target choice", () => {
  const g = fixture();
  start(g);
  option(g, "yes");
  const choice = g.state.pendingChoices[0];
  if (choice.kind !== "modal") throw Error("Expected Torque selection");
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: choice.options[0].id,
      resourcePayment: [],
    }),
  ).toContain("optional resource cost");
  expect(g.state).toEqual(before);
});
it.each([{ resources: [red] }, { resources: [red, blue] }, { resources: [blue, blue] }])(
  "unpayable colored prevention is omitted for $resources",
  ({ resources }) => {
    const g = fixture(resources);
    start(g);
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.zone(torque)).toBe("oblivion");
  },
);
it("prevention is optional even without another friendly Torque", () => {
  const g = fixture([red, red], []);
  start(g);
  option(g, "yes");
  expect(g.zone(torque)).toBe("clash");
  expect(ready(g)).toBe(0);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("the player can decline the other-Torque bonus", () => {
  const g = fixture();
  start(g);
  option(g, "yes");
  select(g, "Done");
  expect(g.zone(torque)).toBe("clash");
  expect(g.playerOne.atk(other)).toBe(2);
});
it("the bonus excludes the source, opposing cards, and non-Torque cards", () => {
  const unrelated = { ...other, id: "paid-unrelated", name: "Unrelated" };
  const g = fixture([red, red], [other, unrelated]);
  start(g);
  option(g, "yes");
  const choice = g.state.pendingChoices[0];
  expect(choice.kind).toBe("modal");
  if (choice.kind !== "modal") throw new Error("Missing selection");
  expect(choice.options.map((o) => o.label)).toEqual([other.name, "Done"]);
  select(g, "Done");
});
it("the bonus expires at end of turn", () => {
  const g = fixture();
  start(g);
  option(g, "yes");
  select(g, other.name);
  g.playerOne.endTurn();
  expect(g.playerOne.atk(other)).toBe(2);
  expect(g.playerOne.dfn(other)).toBe(8);
  expect(effectiveKeywords(g.state, g.playerOne.at(other, "clash").instanceId)).not.toContain(
    "breakthrough",
  );
});
it("suppressed Torque has no paid prevention", () => {
  const g = fixture();
  g.playerOne.playAndResolve(suppress, g.playerOne.at(torque, "clash"));
  start(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.zone(torque)).toBe("oblivion");
});
it("non-clash damage does not offer the clash prevention", () => {
  const g = fixture();
  effectDamage(g, nonclash);
  expect(g.zone(torque)).toBe("oblivion");
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("effect-based clash damage pauses and resumes once after its bonus choice", () => {
  const g = fixture();
  effectDamage(g);
  const hand = g.playerTwo.handCount();
  option(g, "yes");
  expect(g.playerTwo.handCount()).toBe(hand);
  select(g, other.name);
  expect(g.zone(torque)).toBe("clash");
  expect(g.playerTwo.handCount()).toBe(hand + 1);
  expect(g.playerOne.atk(other)).toBe(4);
});
it("declined effect-based prevention resumes damage and its following instruction", () => {
  const g = fixture();
  effectDamage(g);
  const hand = g.playerTwo.handCount();
  option(g, "no");
  expect(g.zone(torque)).toBe("oblivion");
  expect(g.playerTwo.handCount()).toBe(hand + 1);
});
it("saved combat payment and bonus choices resume without duplicate payment", () => {
  let g = fixture();
  start(g);
  g = Spec.fromState(structuredClone(g.state));
  option(g, "yes");
  g = Spec.fromState(structuredClone(g.state));
  select(g, other.name);
  expect(ready(g)).toBe(1);
  expect(g.zone(torque)).toBe("clash");
  expect(g.playerOne.atk(other)).toBe(4);
});
it("saved effect damage retains its original controller and continuation", () => {
  let g = fixture();
  effectDamage(g);
  const hand = g.playerTwo.handCount();
  g = Spec.fromState(structuredClone(g.state));
  option(g, "yes");
  g = Spec.fromState(structuredClone(g.state));
  select(g, "Done");
  expect(g.playerTwo.handCount()).toBe(hand + 1);
  expect(g.playerOne.handCount()).toBe(2);
  expect(g.zone(torque)).toBe("clash");
});
it("an invalid payment option is rejected without state mutation", () => {
  const g = fixture();
  start(g);
  const before = structuredClone(g.state);
  const c = g.state.pendingChoices[0];
  expect(
    g.fail({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: "invalid" }),
  ).toContain("not part");
  expect(g.state).toEqual(before);
});
it("the player can use a finite barrier instead of paying Torque", () => {
  const g = fixture();
  g.playerOne.playAndResolve(barrier, g.playerOne.at(torque, "clash"));
  start(g);
  option(g, "no");
  expect(g.zone(torque)).toBe("clash");
  expect(ready(g)).toBe(3);
});
it("paid prevention leaves an unused finite barrier intact", () => {
  const g = fixture();
  g.playerOne.playAndResolve(barrier, g.playerOne.at(torque, "clash"));
  start(g);
  option(g, "yes");
  select(g, "Done");
  expect(
    g.playerOne.at(torque, "clash").temporaryMods.find((m) => m.damageBarrier)?.damageBarrier
      ?.remaining,
  ).toBe(4);
});

it("zero incoming damage does not offer payment", () => {
  const silent: AcContenderCard = { ...hero, id: "paid-silent", attack: 0 };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, silent, red],
    playerOne: { contender: hero, clash: [torque], resource: [red, red] },
    playerTwo: { contender: silent },
  });
  start(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.zone(torque)).toBe("clash");
  expect(ready(g)).toBe(2);
});
it("declining nonlethal damage does not create a bonus", () => {
  const weak: AcContenderCard = { ...hero, id: "paid-weak", attack: 1 };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, weak, other, red],
    playerOne: { contender: hero, clash: [torque, other], resource: [red, red] },
    playerTwo: { contender: weak },
  });
  start(g);
  option(g, "no");
  expect(g.zone(torque)).toBe("clash");
  expect(g.playerOne.dfn(torque)).toBe(2);
  expect(g.playerOne.atk(other)).toBe(2);
  expect(ready(g)).toBe(2);
});
it("Superspeed damage offers prevention in its early tier and does not repeat it", () => {
  const fast: AcClashCard = {
    ...other,
    id: "paid-fast",
    attack: 4,
    defense: 10,
    keywords: ["superspeed"],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, fast, red],
    playerOne: { contender: hero, clash: [torque], resource: [red, red] },
    playerTwo: { contender: hero, clash: [fast] },
  });
  obstructionDamage(g, [fast]);
  option(g, "yes");
  expect(g.zone(torque)).toBe("clash");
  expect(g.playerTwo.health()).toBe(30);
  expect(ready(g)).toBe(0);
  expect(g.state.pendingChoices).toHaveLength(0);
});
function obstructionDamage(g: Spec, cards: readonly AcClashCard[]) {
  g.playerOne.attack(torque, g.playerTwo.contender());
  g.playerTwo.pass();
  g.playerTwo.obstruct(cards);
  g.playerOne.pass();
  g.playerTwo.pass();
  g.playerOne.pass();
  g.playerTwo.pass();
}
it("simultaneous sources require separate prevention payments", () => {
  const first: AcClashCard = { ...other, id: "paid-first", name: "First", attack: 1, defense: 10 };
  const second = { ...first, id: "paid-second", name: "Second" };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, first, second, red],
    playerOne: { contender: hero, clash: [torque], resource: [red, red, red, red] },
    playerTwo: { contender: hero, clash: [first, second] },
  });
  obstructionDamage(g, [first, second]);
  option(g, "yes");
  expect(ready(g)).toBe(2);
  expect(g.state.pendingChoices).toHaveLength(1);
  option(g, "yes");
  expect(ready(g)).toBe(0);
  expect(g.zone(torque)).toBe("clash");
  expect(g.playerTwo.dfn(first)).toBe(10);
  expect(g.state.moveLog.filter((l) => l.type === "effect.prevent")).toHaveLength(2);
});
it("a payment against one simultaneous source does not prevent another source", () => {
  const first: AcClashCard = { ...other, id: "paid-first2", name: "First", attack: 2, defense: 10 };
  const second = { ...first, id: "paid-second2", name: "Second" };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, first, second, red],
    playerOne: { contender: hero, clash: [torque], resource: [red, red] },
    playerTwo: { contender: hero, clash: [first, second] },
  });
  obstructionDamage(g, [first, second]);
  option(g, "yes");
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.zone(torque)).toBe("oblivion");
  expect(ready(g)).toBe(0);
});
it("defending Torque pays with its own controller's resources", () => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, other, red],
    playerOne: { contender: hero },
    playerTwo: { contender: hero, clash: [torque, other], resource: [red, red] },
  });
  g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
  g.playerTwo.pass();
  g.playerTwo.obstruct([torque]);
  g.playerOne.pass();
  g.playerTwo.pass();
  g.playerOne.pass();
  g.playerTwo.pass();
  expect(g.state.pendingChoices[0].playerId).toBe("player-two");
  option(g, "yes");
  select(g, other.name);
  expect(g.playerTwo.at(torque, "clash").zone).toBe("clash");
  expect(g.playerTwo.atk(other)).toBe(4);
  expect(
    Object.values(g.state.cards).filter(
      (c) => c.controller === "player-two" && c.zone === "resource" && c.ready,
    ),
  ).toHaveLength(0);
});
it("two effect damage instructions require two separate payments", () => {
  const repeated: AcActionCard = {
    ...damage,
    id: "paid-repeated",
    effects: [damage.effects[0], damage.effects[0]],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, other, red, repeated],
    playerOne: {
      contender: hero,
      clash: [torque, other],
      resource: [red, red, red, red],
      deck: [red],
    },
    playerTwo: { contender: hero, hand: [repeated], deck: [red] },
  });
  effectDamage(g, repeated);
  option(g, "yes");
  select(g, "Done");
  expect(ready(g)).toBe(2);
  expect(g.state.pendingChoices).toHaveLength(1);
  option(g, "yes");
  select(g, "Done");
  expect(ready(g)).toBe(0);
  expect(g.zone(torque)).toBe("clash");
  expect(g.state.moveLog.filter((l) => l.type === "effect.prevent")).toHaveLength(2);
});
it("preventing one target of a damage effect leaves its other targets affected", () => {
  const broad: AcActionCard = {
    ...damage,
    id: "paid-broad",
    effects: [
      {
        type: "dealDamage",
        target: { type: "card", controller: "opponent", cardTypes: ["clash"], zones: ["clash"] },
        amount: 4,
        damageType: "clash",
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, other, red, broad],
    playerOne: { contender: hero, clash: [torque, other], resource: [red, red], deck: [red] },
    playerTwo: { contender: hero, hand: [broad], deck: [red] },
  });
  effectDamage(g, broad);
  option(g, "yes");
  select(g, "Done");
  expect(g.zone(torque)).toBe("clash");
  expect(g.playerOne.dfn(other)).toBe(4);
});

it.each(["yes", "no"])(
  "Torque can choose its paid prevention alongside global prevention: %s",
  (accepted) => {
    const global: AcActionCard = {
      ...red,
      id: "paid-global",
      subtype: "quick",
      counterTags: ["counter-attack"],
      effects: [{ type: "preventClashDamage" }],
    };
    const g = Spec.fromFixture({
      turnNumber: 3,
      definitions: [hero, other, red, global],
      playerOne: { contender: hero, clash: [torque, other], resource: [red, red] },
      playerTwo: { contender: hero, hand: [global] },
    });
    g.playerOne.attack(torque, g.playerTwo.contender());
    g.playerTwo.respond(global);
    for (let i = 0; i < 8 && g.state.responseWindow; i++)
      g.asPlayer(g.state.responseWindow.openFor).passRound();
    g.clashToDamage();
    option(g, accepted);
    if (accepted === "yes") select(g, other.name);
    expect(g.zone(torque)).toBe("clash");
    expect(g.playerTwo.health()).toBe(30);
    expect(ready(g)).toBe(accepted === "yes" ? 0 : 2);
    expect(g.playerOne.atk(other)).toBe(accepted === "yes" ? 4 : 2);
  },
);

it("another copy of the Lawless One is a legal bonus target", () => {
  if (torque.cardType !== "clash") throw new Error("Expected Clash definition");
  const g = fixture([red, red], [torque]);
  const copies = g.playerOne.instances(torque);
  g.playerOne.attack(copies[0], g.playerTwo.contender());
  g.clashToDamage();
  option(g, "yes");
  select(g, torque.name);
  expect(g.zone(copies[0])).toBe("clash");
  expect(g.playerOne.atk(copies[0])).toBe(5);
  expect(g.playerOne.atk(copies[1])).toBe(7);
  expect(g.playerOne.dfn(copies[1])).toBe(4);
  expect(effectiveKeywords(g.state, copies[1].instanceId)).toContain("breakthrough");
});
