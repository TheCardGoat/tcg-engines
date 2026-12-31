import { expect, it } from "vite-plus/test";
import { action, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
const chaos = getCard("ac-ac7-185"),
  conquest = getCard("ac-ac4-147"),
  valen = getCard("ac-ac6-087"),
  white = getCard("ac-ac1-051"),
  red = getCard("ac-ac2-112");
function settle(g: Spec) {
  for (let i = 0; i < 50 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function choose(g: Spec, label: string) {
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "modal") throw Error(`Expected modal ${c?.kind}`);
  const option = c.options.find((o) => o.label === label);
  if (!option) throw Error(`Missing ${label}`);
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: option.id });
  settle(g);
}
it("Chaos Ensues loses health on entry without damage prevention or Defense reducing it", () => {
  const g = Spec.fromFixture({
    playerOne: { health: 10, hand: [chaos], resource: [white, white, white] },
  });
  g.playerOne.playAndResolve(chaos);
  settle(g);
  expect(g.playerOne.health()).toBe(9);
  expect(g.playerOne.zone(chaos)).toBe("accessory");
});
it.each([0, 1, 2])("Chaos Ensues handles a %i-card deck during its replacement draw", (size) => {
  const deck = [white, red].slice(0, size);
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    playerOne: { accessory: [chaos], health: 10, deck },
  });
  g.playerTwo.endTurn();
  settle(g);
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  choose(saved, chaos.name);
  if (size) choose(saved, deck.at(-1)!.name);
  expect(saved.playerOne.health()).toBe(9);
  expect(saved.state.phase.name).not.toBe("complete");
  expect(saved.state.drawnThisTurn["player-one"]).toBe(0);
  expect(saved.playerOne.instances(white).filter((c) => c.zone === "hand")).toHaveLength(
    size === 1 ? 1 : 0,
  );
  expect(saved.playerOne.instances(red).filter((c) => c.zone === "hand")).toHaveLength(
    size === 2 ? 1 : 0,
  );
  expect(saved.playerOne.instances(white).filter((c) => c.zone === "oblivion")).toHaveLength(
    size === 2 ? 1 : 0,
  );
});
it("Chaos Ensues does not replace drawing from an Action", () => {
  const draw = action({
    id: "chaos-draw",
    name: "Draw",
    colors: [],
    cost: { total: 0 },
    subtype: "basic",
    effects: [{ type: "draw", controller: "friendly", amount: 1 }],
  });
  const g = Spec.fromFixture({
    definitions: [draw],
    playerOne: { health: 10, accessory: [chaos], hand: [draw], deck: [white, red] },
  });
  g.playerOne.playAndResolve(draw);
  settle(g);
  expect(g.playerOne.zone(white)).toBe("hand");
  expect(g.playerOne.zone(red)).toBe("deck");
  expect(g.playerOne.health()).toBe(10);
  expect(g.state.drawnThisTurn["player-one"]).toBe(1);
});
it("removing Chaos Ensues restores the next ordinary draw step", () => {
  const send = action({
    id: "chaos-remove",
    name: "Remove",
    colors: [],
    cost: { total: 0 },
    subtype: "basic",
    effects: [
      {
        type: "sendToOblivion",
        target: { type: "card", cardTypes: ["accessory"], zones: ["accessory"], chosen: true },
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [send],
    activePlayer: "player-two",
    playerOne: { health: 10, accessory: [chaos], deck: [white, red] },
    playerTwo: { hand: [send] },
  });
  g.playerTwo.playAndResolve(send, g.playerOne.at(chaos, "accessory"));
  settle(g);
  g.playerTwo.endTurn();
  settle(g);
  expect(g.playerOne.zone(white)).toBe("hand");
  expect(g.playerOne.zone(red)).toBe("deck");
  expect(g.playerOne.health()).toBe(10);
  expect(g.state.drawnThisTurn["player-one"]).toBe(1);
});
it("Conquest, the Contentious rejects duplicate Bound resources but permits a different Bound name", () => {
  const other = getCard("ac-ac4-149");
  const g = Spec.fromFixture({
    phase: { name: "expansion", step: "resource" },
    playerOne: { hand: [conquest, other], resource: [conquest] },
  });
  const before = structuredClone(g.state);
  expect(g.playerOne.deployFail(conquest)).toContain("Bound");
  expect(g.state).toEqual(before);
  g.playerOne.deploy(other);
  expect(g.playerOne.zone(other)).toBe("resource");
});
it("Conquest permits two Clash copies after paying its red and white pips", () => {
  const g = Spec.fromFixture({
    playerOne: { clash: [conquest], hand: [conquest], resource: [red, white, white, white, white] },
  });
  g.playerOne.playAndResolve(g.playerOne.at(conquest, "hand"));
  settle(g);
  expect(g.playerOne.instances(conquest).filter((c) => c.zone === "clash")).toHaveLength(2);
  expect(g.playerOne.atk(g.playerOne.instances(conquest).find((c) => c.zone === "clash")!)).toBe(5);
});
it("Conquest's Bound restriction also applies to moving a Clash into its Resource Zone", () => {
  const move = action({
    id: "conquest-resource",
    name: "Resource",
    colors: [],
    cost: { total: 0 },
    subtype: "basic",
    effects: [
      {
        type: "putIntoOwnerResource",
        target: {
          type: "card",
          controller: "friendly",
          zones: ["clash"],
          chosen: true,
          canEnterOwnerResource: true,
        },
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [move],
    playerOne: { clash: [conquest], resource: [conquest], hand: [move] },
  });
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(move, g.playerOne.at(conquest, "clash"))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it.each([true, false])(
  "Valen Solariel's vanilla Clash requires both white pips (valid: %s)",
  (valid) => {
    const g = Spec.fromFixture({
      playerOne: { hand: [valen], resource: valid ? [white, white, red] : [white, red, red] },
    });
    if (!valid) {
      const before = structuredClone(g.state);
      expect(g.playerOne.playFail(valen)).toBeTruthy();
      expect(g.state).toEqual(before);
      return;
    }
    g.playerOne.playAndResolve(valen);
    settle(g);
    expect(g.playerOne.zone(valen)).toBe("clash");
    expect(g.playerOne.atk(valen)).toBe(2);
    expect(g.playerOne.dfn(valen)).toBe(4);
    expect(g.state.pendingChoices).toHaveLength(0);
  },
);
