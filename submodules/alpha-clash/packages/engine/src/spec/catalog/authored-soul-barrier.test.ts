import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const soul = getCard("ac-ac5-025");
const hero: AcContenderCard = {
  id: "soul-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const black: AcActionCard = {
  id: "soul-black",
  name: "Black",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const red: AcActionCard = { ...black, id: "soul-red", colors: ["red"] };
const body: AcClashCard = {
  id: "soul-body",
  name: "Body",
  cardType: "clash",
  colors: ["black"],
  cost: { total: 5, pips: { black: 2 } },
  attack: 2,
  defense: 8,
};
const other: AcClashCard = { ...body, id: "soul-other", name: "Other", cost: { total: 2 } };
const extra: AcAccessoryCard = {
  id: "soul-extra",
  name: "Extra Trap",
  cardType: "accessory",
  subtype: "trap",
  colors: [],
  cost: { total: 0 },
  counterTags: ["counter-play"],
  effects: [],
};
const ambush: AcClashCard = { ...body, id: "soul-ambush", name: "Ambush", keywords: ["ambush"] };
const damage: AcActionCard = {
  ...black,
  id: "soul-damage",
  effects: [
    {
      type: "dealDamage",
      target: { type: "contender", controller: "any", chosen: true },
      amount: 4,
      damageType: "non-clash",
    },
  ],
};
const sweep: AcActionCard = {
  ...damage,
  id: "soul-sweep",
  effects: [
    {
      type: "dealDamage",
      target: { type: "contender", controller: "any" },
      amount: 4,
      damageType: "non-clash",
    },
  ],
};
const clashDamage: AcActionCard = {
  ...damage,
  id: "soul-clash-damage",
  effects: [
    {
      type: "dealDamage",
      target: { type: "contender", controller: "any", chosen: true },
      amount: 4,
      damageType: "clash",
    },
  ],
};
const protection: AcActionCard = {
  ...black,
  id: "soul-protection",
  effects: [
    {
      type: "preventSendingToOblivion",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], controller: "opponent" },
      duration: "endOfTurn",
    },
  ],
};
const negate: AcActionCard = {
  ...black,
  id: "soul-negate",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [{ type: "negate" }],
};
const defeat: AcActionCard = {
  ...black,
  id: "soul-defeat",
  effects: [
    {
      type: "defeat",
      target: {
        type: "card",
        zones: ["clash"],
        cardTypes: ["clash"],
        controller: "opponent",
        chosen: true,
      },
    },
  ],
};
function fixture(
  open = true,
  host = body,
  resources: readonly AcActionCard[] = [black, black],
  setTurn = 1,
  hosts = true,
) {
  return Spec.fromFixture({
    turnNumber: 3,
    portalOpen: open,
    definitions: [
      hero,
      black,
      red,
      host,
      other,
      extra,
      ambush,
      damage,
      sweep,
      clashDamage,
      protection,
      negate,
      defeat,
    ],
    playerOne: {
      contender: hero,
      hand: [black, damage, damage, sweep, clashDamage, protection, negate, defeat],
      clash: [other],
      deck: [black, black],
    },
    playerTwo: {
      contender: hero,
      resource: resources,
      hand: [extra, ambush, black],
      clash: hosts ? [host, other] : [],
      accessory: [{ card: soul, faceDown: true, setOnTurn: setTurn }],
      deck: [black, black],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function begin(g: Spec) {
  g.playerOne.play(black);
  g.playerTwo.respond(soul);
  settle(g);
}
function choose(g: Spec, label: string) {
  const choice = g.state.pendingChoices[0];
  if (choice.kind !== "modal") throw new Error("Expected card selection");
  const option = choice.options.find((o) => o.label === label);
  if (!option) throw new Error(`Missing ${label}`);
  g.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: option.id,
  });
  settle(g);
}
function finish(g: Spec, name = "Body") {
  begin(g);
  choose(g, name);
  choose(g, "Done");
}
it("uses verified Trap metadata and initial cost 2 with one black requirement", () => {
  expect(soul.cardType).toBe("accessory");
  if (soul.cardType !== "accessory" || soul.subtype !== "trap") throw new Error("Expected Trap");
  expect(soul.cost).toEqual({ total: 2, pips: { black: 1 } });
  expect(soul.counterTags).toEqual(["counter-play"]);
  expect(soul.text).toContain("send a Clash card you control to Oblivion");
});
it("sends exactly the chosen friendly Clash and creates one barrier using its initial cost", () => {
  const g = fixture();
  begin(g);
  expect(g.state.sharedDamageBarriers).toHaveLength(0);
  expect(g.state.pendingChoices[0].playerId).toBe("player-two");
  choose(g, "Body");
  expect(g.playerTwo.at(body, "oblivion")).toBeDefined();
  expect(g.playerTwo.at(other, "clash")).toBeDefined();
  expect(g.playerOne.at(other, "clash")).toBeDefined();
  expect(g.state.sharedDamageBarriers).toMatchObject([
    { controller: "player-two", damageType: "non-clash", remaining: 5 },
  ]);
  choose(g, "Done");
});
it("spends one next-X total across both sides and successive damage instructions", () => {
  const g = fixture();
  finish(g);
  g.playerOne.play(damage, g.playerOne.contender());
  settle(g);
  g.playerOne.play(damage, g.playerTwo.contender());
  settle(g);
  expect([g.playerOne.health(), g.playerTwo.health()]).toEqual([30, 27]);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(0);
});
it("lets Soul Barrier's controller allocate its total before simultaneous damage", () => {
  const g = fixture();
  finish(g);
  g.playerOne.play(sweep);
  settle(g);
  const choice = g.state.pendingChoices[0];
  expect(choice).toMatchObject({ kind: "division", playerId: "player-two", total: 5 });
  g.run({
    type: "resolveChoice",
    playerId: "player-two",
    choiceId: choice.id,
    division: { [g.playerOne.contender().instanceId]: 1, [g.playerTwo.contender().instanceId]: 4 },
  });
  settle(g);
  expect([g.playerOne.health(), g.playerTwo.health()]).toEqual([27, 30]);
});
it("optionally sets one Trap without setting Ambush or paying its activation cost", () => {
  const g = fixture();
  begin(g);
  choose(g, "Body");
  const choice = g.state.pendingChoices[0];
  if (choice.kind !== "modal") throw new Error("Expected Trap selection");
  expect(choice.options.map((o) => o.label)).toEqual(["Extra Trap", "Done"]);
  choose(g, "Extra Trap");
  expect(g.playerTwo.at(extra, "accessory")).toMatchObject({ faceDown: true, setOnTurn: 3 });
  expect(g.playerTwo.at(ambush, "hand")).toBeDefined();
  expect(g.playerTwo.at(soul, "oblivion")).toBeDefined();
});
it("can decline the optional Trap set", () => {
  const g = fixture();
  finish(g);
  expect(g.playerTwo.at(extra, "hand")).toBeDefined();
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("a closed Portal skips sacrifice and prevention but still offers the final Trap set", () => {
  const g = fixture(false);
  begin(g);
  choose(g, "Extra Trap");
  expect(g.playerTwo.at(body, "clash")).toBeDefined();
  expect(g.playerTwo.at(extra, "accessory")).toBeDefined();
  expect(g.state.sharedDamageBarriers).toHaveLength(0);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("having no friendly Clash skips prevention and still permits the final Trap set", () => {
  const g = fixture(true, body, [black, black], 1, false);
  begin(g);
  choose(g, "Extra Trap");
  expect(g.state.sharedDamageBarriers).toHaveLength(0);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.at(extra, "accessory")).toBeDefined();
});
it("a guarded send does not satisfy If you do", () => {
  const g = fixture();
  g.playerOne.play(protection);
  settle(g);
  begin(g);
  choose(g, "Extra Trap");
  expect(g.playerTwo.at(body, "clash")).toBeDefined();
  expect(g.state.sharedDamageBarriers).toHaveLength(0);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.at(extra, "accessory")).toBeDefined();
});
it("untargeted sacrifice can select a Clash with Safeguard", () => {
  const host: AcClashCard = { ...body, keywords: ["safeguard"] };
  const g = fixture(true, host);
  finish(g);
  expect(g.playerTwo.at(host, "oblivion")).toBeDefined();
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(5);
});
it("zero initial cost still permits the following Trap set", () => {
  const host: AcClashCard = { ...body, cost: { total: 0 } };
  const g = fixture(true, host);
  begin(g);
  choose(g, "Body");
  expect(g.state.sharedDamageBarriers).toHaveLength(0);
  choose(g, "Extra Trap");
  expect(g.playerTwo.at(extra, "accessory")).toBeDefined();
});
it("can use another Clash's cost instead of the first candidate's cost", () => {
  const g = fixture();
  finish(g, "Other");
  expect(g.playerTwo.at(body, "clash")).toBeDefined();
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(2);
});
it("does not spend its non-clash pool on clash damage", () => {
  const g = fixture();
  finish(g);
  g.playerOne.play(clashDamage, g.playerTwo.contender());
  settle(g);
  expect(g.playerTwo.health()).toBe(26);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(5);
});
it("saved sacrifice and Trap choices preserve source cost and controller", () => {
  const original = fixture();
  begin(original);
  const g = Spec.fromState(structuredClone(original.state));
  choose(g, "Other");
  const loaded = Spec.fromState(structuredClone(g.state));
  choose(loaded, "Extra Trap");
  expect(loaded.state.sharedDamageBarriers).toMatchObject([
    { remaining: 2, controller: "player-two" },
  ]);
  expect(loaded.playerTwo.at(other, "oblivion")).toBeDefined();
  expect(original.playerTwo.at(other, "clash")).toBeDefined();
  expect(g.playerTwo.at(extra, "hand")).toBeDefined();
});
it("requires two resources including black to activate", () => {
  for (const resources of [[black], [red, red]]) {
    const g = fixture(true, body, resources);
    g.playerOne.play(black);
    const before = structuredClone(g.state);
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(soul, "accessory").instanceId,
    });
    expect(g.state).toEqual(before);
  }
});
it("cannot activate on its set turn", () => {
  const g = fixture(true, body, [black, black], 3);
  g.playerOne.play(black);
  g.fail({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(soul, "accessory").instanceId,
  });
});
it("negating Soul Barrier leaves its sacrifice and prevention unperformed", () => {
  const g = fixture();
  g.playerOne.play(black);
  g.playerTwo.respond(soul);
  g.playerOne.respond(negate);
  settle(g);
  expect(g.playerTwo.at(body, "clash")).toBeDefined();
  expect(g.state.sharedDamageBarriers).toHaveLength(0);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("expires its prevention at turn end", () => {
  const g = fixture();
  finish(g);
  g.playerOne.endTurn();
  expect(g.state.sharedDamageBarriers).toHaveLength(0);
});
it("rejects another player's sacrifice choice without changing state", () => {
  const g = fixture();
  begin(g);
  const choice = g.state.pendingChoices[0];
  if (choice.kind !== "modal") throw new Error("Expected sacrifice choice");
  const before = structuredClone(g.state);
  g.fail({
    type: "resolveChoice",
    playerId: "player-one",
    choiceId: choice.id,
    optionId: choice.options[0].id,
  });
  expect(g.state).toEqual(before);
});
it("sending the chosen card does not trigger its Defeat ability", () => {
  const host: AcClashCard = {
    ...body,
    abilities: [
      {
        kind: "triggered",
        text: "Defeat: Draw one card.",
        trigger: { event: "defeated" },
        effects: [{ type: "draw", controller: "friendly", amount: 1 }],
      },
    ],
  };
  const control = fixture(true, host);
  const controlHand = control.playerTwo.handCount();
  control.playerOne.play(defeat, control.playerTwo.at(host, "clash"));
  settle(control);
  expect(control.playerTwo.handCount()).toBe(controlHand + 1);
  const g = fixture(true, host);
  const hand = g.playerTwo.handCount();
  finish(g);
  expect(g.playerTwo.handCount()).toBe(hand);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(5);
});
it("the newly set Trap cannot activate in the current turn", () => {
  const g = fixture();
  begin(g);
  choose(g, "Body");
  choose(g, "Extra Trap");
  g.playerOne.play(damage, g.playerTwo.contender());
  g.fail({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(extra, "accessory").instanceId,
  });
});
it("prevention logs identify Soul Barrier and the amount actually prevented", () => {
  const g = fixture();
  finish(g);
  const first = g.state.moveLog.length;
  g.playerOne.play(damage, g.playerTwo.contender());
  settle(g);
  expect(g.state.moveLog.slice(first).filter((e) => e.type === "effect.prevent")).toMatchObject([
    { public: true, message: "Soul Barrier prevents 4 non-clash damage to Hero." },
  ]);
});
