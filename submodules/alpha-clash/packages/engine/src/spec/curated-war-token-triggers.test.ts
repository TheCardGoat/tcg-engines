import { expect, it } from "vite-plus/test";
import { action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
const marshal = getCard("ac-ac3-127");
const horn = getCard("ac-ac2-113");
const red = getCard("ac-ac2-112");
const defeat = action({
  id: "war-trigger-defeat",
  name: "Defeat Marshal",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "dealDamage",
      amount: 2,
      damageType: "non-clash",
      target: { type: "card", zones: ["clash"], nameIncludes: "Combat Marshal" },
    },
  ],
});
const send = action({
  id: "war-trigger-send",
  name: "Send Marshal",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "sendToOblivion",
      target: { type: "card", zones: ["clash"], nameIncludes: "Combat Marshal" },
    },
  ],
});
function toggle(event: "defeated" | "endOfTurn") {
  return clashCard({
    id: `war-toggle-${event}`,
    name: "Portal changer",
    colors: [],
    affiliation: "alpha",
    cost: { total: 0 },
    attack: 1,
    defense: 5,
    abilities: [
      {
        kind: "triggered",
        text: "Toggle before the token",
        trigger: { event },
        ...(event === "defeated"
          ? { observer: { controller: "friendly" as const, nameIncludes: "Combat Marshal" } }
          : {}),
        effects: [{ type: "activatePortal" }],
      },
    ],
  });
}
function settle(g: Spec) {
  for (let n = 0; n < 30 && g.state.responseWindow && !g.state.pendingChoices.length; n++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function firstToggle(g: Spec) {
  const c = g.state.pendingChoices[0];
  if (!c) return;
  if (c.kind !== "modal" || !c.triggerOrder) throw Error("Expected trigger order");
  const o = c.options.find((o) => o.label.includes("Toggle before the token"));
  if (!o) throw Error("Missing toggle");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: o.id });
  settle(g);
}
function tokens(g: Spec) {
  return Object.values(g.state.cards).filter((c) => c.isToken && c.zone === "clash");
}
it.each([true, false])(
  "Marshal checks the Portal both at defeat and resolution (initially open = %s)",
  (portalOpen) => {
    const changer = toggle("defeated");
    const g = Spec.fromFixture({
      definitions: [changer, defeat],
      portalOpen,
      playerOne: { clash: [marshal, changer], hand: [defeat] },
    });
    g.playerOne.play(defeat);
    settle(g);
    firstToggle(g);
    settle(g);
    expect(g.playerOne.zone(marshal)).toBe("oblivion");
    expect(g.state.portalOpen).toBe(!portalOpen);
    expect(tokens(g)).toHaveLength(0);
  },
);
it.each([true, false])(
  "Warhorn rechecks its end-turn Portal condition (initially open = %s)",
  (portalOpen) => {
    const changer = toggle("endOfTurn");
    const g = Spec.fromFixture({
      definitions: [changer],
      portalOpen,
      playerOne: { accessory: [horn], clash: [changer], deck: [red] },
      playerTwo: { deck: [red] },
    });
    g.playerOne.endTurn();
    settle(g);
    firstToggle(g);
    settle(g);
    expect(g.state.portalOpen).toBe(!portalOpen);
    expect(tokens(g)).toHaveLength(0);
  },
);
it("Warhorn's printed Exclusive rejects a second copy before payment", () => {
  const g = Spec.fromFixture({
    playerOne: { accessory: [horn], hand: [horn], resource: Array(3).fill(red) },
  });
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(horn)).toContain("Exclusive");
  expect(g.state).toEqual(before);
});
it.each([true, false])(
  "Marshal creates the printed token only for defeat while the Portal is open = %s",
  (portalOpen) => {
    const g = Spec.fromFixture({
      definitions: [defeat],
      portalOpen,
      playerOne: { clash: [marshal], hand: [defeat] },
    });
    g.playerOne.playAndResolve(defeat);
    settle(g);
    expect(tokens(g)).toHaveLength(portalOpen ? 1 : 0);
    if (portalOpen) {
      const token = tokens(g)[0];
      expect(token.controller).toBe("player-one");
      expect(g.state.definitions[token.definitionId]).toMatchObject({
        name: "War Minion",
        colors: ["red"],
        cardType: "clash",
        affiliation: "harbinger",
        attack: 1,
        defense: 1,
      });
    }
  },
);
it("Sending Marshal to Oblivion does not trigger Defeat", () => {
  const g = Spec.fromFixture({
    definitions: [send],
    portalOpen: true,
    playerOne: { clash: [marshal], hand: [send] },
  });
  g.playerOne.playAndResolve(send);
  settle(g);
  expect(tokens(g)).toHaveLength(0);
});
it.each([true, false])(
  "Warhorn's Enter is unconditional and only its own end step creates another token (open = %s)",
  (portalOpen) => {
    const g = Spec.fromFixture({
      portalOpen,
      playerOne: { hand: [horn], resource: Array(3).fill(red), deck: [red, red] },
      playerTwo: { deck: [red, red] },
    });
    g.playerOne.playAndResolve(horn);
    settle(g);
    expect(tokens(g)).toHaveLength(1);
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    saved.playerOne.endTurn();
    settle(saved);
    expect(tokens(saved)).toHaveLength(portalOpen ? 2 : 1);
    saved.playerTwo.pass();
    saved.playerTwo.endTurn();
    settle(saved);
    expect(tokens(saved)).toHaveLength(portalOpen ? 2 : 1);
  },
);
