import { expect, it } from "vite-plus/test";
import { action, clashCard, contender, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
const agent = getCard("ac-ac2-007"),
  charging = getCard("ac-sotv-002"),
  death = getCard("ac-ac4-008"),
  filler = getCard("ac-ac2-025"),
  war = getCard("ac-ac2-098");
const body = clashCard({
  id: "death-audit-body",
  name: "Body",
  affiliation: "alpha",
  colors: [],
  cost: { total: 0 },
  attack: 4,
  defense: 8,
});
const kill = action({
  id: "death-audit-kill",
  name: "Kill",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "dealDamage",
      amount: 2,
      damageType: "non-clash",
      target: { type: "card", zones: ["clash"], chosen: true },
    },
  ],
});
const send = action({
  id: "death-audit-send",
  name: "Send",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [{ type: "sendToOblivion", target: { type: "card", zones: ["clash"], chosen: true } }],
});
const banish = action({
  id: "death-audit-banish",
  name: "Banish",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [{ type: "banish", target: { type: "card", zones: ["clash"], chosen: true } }],
});
const toggle = clashCard({
  ...body,
  id: "death-audit-toggle",
  name: "Defeat Portal observer",
  affiliation: "alpha",
  abilities: [
    {
      kind: "triggered",
      text: "Toggle Portal on friendly Defeat",
      trigger: { event: "defeated" },
      observer: { controller: "friendly", cardTypes: ["clash"] },
      effects: [{ type: "activatePortal" }],
    },
  ],
});
function settle(g: Spec) {
  for (let i = 0; i < 60 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function answer(g: Spec, id: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw Error("Expected choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
}
it.each([false, true])(
  "Agent returns only its defeated instance, with no search prompt (Portal %s)",
  (open) => {
    const g = Spec.fromFixture({
      definitions: [kill],
      portalOpen: open,
      playerOne: { clash: [agent, agent], hand: [kill] },
      playerTwo: { clash: [agent] },
    });
    const [first, second] = g.playerOne.instances(agent);
    const opposing = g.playerTwo.at(agent, "clash");
    g.playerOne.play(kill, second);
    settle(g);
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.zone(second)).toBe(open ? "oblivion" : "hand");
    expect(g.zone(first)).toBe("clash");
    expect(g.zone(opposing)).toBe("clash");
    expect(g.state.pendingDefeats).toHaveLength(0);
  },
);
it.each([send, banish])("Agent does not return when removed by $name", (removal) => {
  const g = Spec.fromFixture({
    definitions: [removal],
    playerOne: { clash: [agent], hand: [removal] },
  });
  const source = g.playerOne.at(agent, "clash");
  g.playerOne.play(removal, source);
  settle(g);
  expect(g.zone(source)).toBe(removal === send ? "oblivion" : "banished");
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("Agent returns after combat defeat before any Oblivion event can fire", () => {
  const observer = clashCard({
    ...body,
    id: "death-audit-observer",
    name: "Oblivion observer",
    affiliation: "alpha",
    abilities: [
      {
        kind: "triggered",
        text: "Draw if a friendly Clash is sent",
        trigger: { event: "sentToOblivion" },
        observer: { controller: "friendly", cardTypes: ["clash"] },
        effects: [{ type: "draw", controller: "friendly", amount: 1 }],
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [body, observer],
    activePlayer: "player-two",
    playerOne: { clash: [{ card: agent, ready: false }, observer], deck: [filler] },
    playerTwo: { clash: [body] },
  });
  const source = g.playerOne.at(agent, "clash");
  g.playerTwo.attack(body, source);
  g.playerOne.passRound();
  g.clashToDamage();
  settle(g);
  expect(g.zone(source)).toBe("hand");
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.state.deckOrder["player-one"]).toHaveLength(1);
});
it("Agent rechecks the closed Portal after an earlier simultaneous trigger opens it, including after JSON", () => {
  const g = Spec.fromFixture({
    definitions: [kill, toggle],
    playerOne: { clash: [agent, toggle], hand: [kill] },
  });
  const source = g.playerOne.at(agent, "clash");
  g.playerOne.play(kill, source);
  settle(g);
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "modal" || !c.triggerOrder) throw Error("Expected order");
  const observerId = g.playerOne.at(toggle, "clash").instanceId;
  const first = c.triggerOrder.batch.find((t) => t.sourceId === observerId)!;
  const last = c.triggerOrder.batch.find((t) => t.sourceId === source.instanceId)!;
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  saved.run({
    type: "resolveChoice",
    playerId: c.playerId,
    choiceId: c.id,
    orderedIds: [first.id, last.id],
  });
  expect(saved.state.portalOpen).toBe(true);
  expect(saved.state.cards[source.instanceId].zone).toBe("oblivion");
  expect(saved.state.pendingChoices).toHaveLength(0);
});
it("Agent cannot acquire its return trigger retroactively when a Defeat observer closes the Portal", () => {
  const g = Spec.fromFixture({
    definitions: [kill, toggle],
    portalOpen: true,
    playerOne: { clash: [agent, toggle], hand: [kill] },
  });
  const source = g.playerOne.at(agent, "clash");
  g.playerOne.play(kill, source);
  settle(g);
  expect(g.state.portalOpen).toBe(false);
  expect(g.zone(source)).toBe("oblivion");
  expect(g.state.pendingChoices).toHaveLength(0);
});
it.each([false, true])(
  "Charging Through buffs all Death cards on either player's Portal activation (starts %s)",
  (open) => {
    const g = Spec.fromFixture({
      definitions: [body],
      portalOpen: open,
      activePlayer: "player-two",
      playerOne: { clash: [charging, agent, body], deck: [filler] },
      playerTwo: { clash: [death], resource: [filler, filler], deck: [filler] },
    });
    const self = g.playerOne.at(charging, "clash"),
      ally = g.playerOne.at(agent, "clash"),
      enemy = g.playerTwo.at(death, "clash"),
      other = g.playerOne.at(body, "clash");
    g.playerTwo.activatePortal();
    settle(g);
    expect(g.playerOne.atk(self)).toBe(4);
    expect(g.playerOne.dfn(self)).toBe(5);
    expect(g.playerOne.atk(ally)).toBe(2);
    expect(g.playerTwo.atk(enemy)).toBe(2);
    expect(g.playerOne.atk(other)).toBe(4);
    g.playerTwo.endTurn();
    settle(g);
    expect(g.playerOne.atk(self)).toBe(3);
    expect(g.playerOne.atk(ally)).toBe(1);
    expect(g.playerTwo.atk(enemy)).toBe(1);
  },
);
it.each(["yes", "no"])(
  "Charging Through's Challenge may toggle the Portal without resources (%s), through JSON",
  (choice) => {
    const g = Spec.fromFixture({ playerOne: { clash: [charging] }, playerTwo: { contender: war } });
    const source = g.playerOne.at(charging, "clash");
    g.playerOne.attack(source, g.playerTwo.contender());
    g.playerTwo.passRound();
    g.clashToDamage();
    expect(g.state.pendingChoices[0]).toMatchObject({ kind: "option" });
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    answer(saved, choice);
    settle(saved);
    expect(saved.state.portalOpen).toBe(choice === "yes");
    expect(saved.playerOne.atk(charging)).toBe(choice === "yes" ? 4 : 3);
  },
);
it("Charging Through does not trigger Challenge when it damages a Clash card", () => {
  const g = Spec.fromFixture({
    definitions: [body],
    playerOne: { clash: [charging] },
    playerTwo: { clash: [{ card: body, ready: false }] },
  });
  g.playerOne.attack(charging, g.playerTwo.at(body, "clash"));
  g.playerTwo.passRound();
  g.clashToDamage();
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.portalOpen).toBe(false);
});
it("Agent's return cannot retrieve its source after an earlier Defeat effect banishes it", () => {
  const exiler = clashCard({
    ...body,
    id: "death-audit-exiler",
    name: "Defeat exiler",
    affiliation: "alpha",
    abilities: [
      {
        kind: "triggered",
        text: "Banish defeated card",
        trigger: { event: "defeated" },
        observer: { controller: "friendly", cardTypes: ["clash"] },
        effects: [{ type: "banish", target: { type: "eventCard" } }],
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [kill, exiler],
    playerOne: { clash: [agent, exiler], hand: [kill] },
  });
  const source = g.playerOne.at(agent, "clash");
  g.playerOne.play(kill, source);
  settle(g);
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "modal" || !c.triggerOrder) throw Error("Expected order");
  const first = c.triggerOrder.batch.find((t) => t.sourceId !== source.instanceId)!;
  const last = c.triggerOrder.batch.find((t) => t.sourceId === source.instanceId)!;
  g.run({
    type: "resolveChoice",
    playerId: c.playerId,
    choiceId: c.id,
    orderedIds: [first.id, last.id],
  });
  expect(g.zone(source)).toBe("banished");
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("Agent's mandatory return respects an existing prohibition on returning cards to hand", () => {
  const guard = clashCard({
    ...body,
    id: "death-audit-guard",
    name: "Return guard",
    affiliation: "alpha",
    abilities: [
      {
        kind: "static",
        text: "Friendly Clashes cannot return to hand",
        moveGuard: {
          target: { type: "card", controller: "friendly", zones: ["clash"] },
          destinations: ["hand"],
        },
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [kill, guard],
    playerOne: { clash: [agent, guard], hand: [kill] },
  });
  const source = g.playerOne.at(agent, "clash");
  g.playerOne.play(kill, source);
  settle(g);
  expect(g.zone(source)).toBe("oblivion");
});
it("Charging Through buffs Death Contenders and stacks on later toggles without buffing later entries", () => {
  const contender = getCard("ac-ac2-001");
  const g = Spec.fromFixture({
    playerOne: {
      contender,
      clash: [charging],
      hand: [agent],
      resource: [filler, filler, death, filler, filler],
    },
    playerTwo: { contender },
  });
  const own = g.playerOne.contender(),
    opposing = g.playerTwo.contender();
  const a = g.playerOne.atk(own),
    b = g.playerTwo.atk(opposing);
  g.playerOne.activatePortal();
  settle(g);
  expect(g.playerOne.atk(own)).toBe(a + 1);
  expect(g.playerTwo.atk(opposing)).toBe(b + 1);
  g.playerOne.play(agent);
  settle(g);
  expect(g.playerOne.atk(agent)).toBe(1);
  g.playerOne.activatePortal();
  settle(g);
  expect(g.playerOne.atk(own)).toBe(a + 2);
  expect(g.playerTwo.atk(opposing)).toBe(b + 2);
  expect(g.playerOne.atk(charging)).toBe(5);
  expect(g.playerOne.atk(agent)).toBe(2);
});
it("Charging Through remains Exclusive when another copy would be played", () => {
  const g = Spec.fromFixture({
    playerOne: { clash: [charging], hand: [charging], resource: [death, death, filler, filler] },
  });
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(g.playerOne.at(charging, "hand"))).toContain("Exclusive");
  expect(g.state).toEqual(before);
});
it("Charging Through does not Challenge when Contender defense prevents all clash damage", () => {
  const defender = contender({
    id: "death-audit-defender",
    name: "Defender",
    colors: [],
    affiliation: "alpha",
    health: 30,
    attack: 1,
    defense: 10,
  });
  const g = Spec.fromFixture({
    definitions: [defender],
    playerOne: { clash: [charging] },
    playerTwo: { contender: defender },
  });
  g.playerOne.attack(charging, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.clashToDamage();
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.portalOpen).toBe(false);
});
