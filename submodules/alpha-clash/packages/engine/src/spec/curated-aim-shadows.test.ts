import { expect, it } from "vite-plus/test";
import { action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
const aim = getCard("ac-ac5-043"),
  shadows = getCard("ac-cd1-006"),
  green = getCard("ac-ac2-025"),
  black = getCard("ac-ac4-008");
const body = clashCard({
  id: "aim-body",
  name: "Body",
  affiliation: "alpha",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 8,
});
const safe = clashCard({
  ...body,
  id: "aim-safe",
  name: "Safe",
  affiliation: "alpha",
  keywords: ["safeguard"],
});
const ready = action({
  id: "aim-ready",
  name: "Ready",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [{ type: "ready", target: { type: "card", zones: ["clash"], chosen: true } }],
});
const kill = action({
  id: "shadows-kill",
  name: "Defeat",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "dealDamage",
      amount: 20,
      damageType: "non-clash",
      target: { type: "card", zones: ["clash"], chosen: true },
    },
  ],
});
const send = action({
  id: "shadows-send",
  name: "Send",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [{ type: "sendToOblivion", target: { type: "card", zones: ["clash"], chosen: true } }],
});
const definitions = [body, safe, ready, kill, send];
function settle(g: Spec) {
  for (let i = 0; i < 60 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function answer(g: Spec, id: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw Error("Expected choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
  settle(g);
}
function beforeDamage(g: Spec) {
  g.playerOne.attack(body, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  g.playerOne.passRound();
  g.playerTwo.passRound();
  expect(g.state.clash?.step).toBe("beforeDamage");
}
it.each(["self", "ally", "opponent"])(
  "Taking Aim can buff %s by two attack until turn end",
  (who) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [aim, body] },
      playerTwo: { clash: [body] },
    });
    const target =
      who === "self"
        ? g.playerOne.at(aim, "clash")
        : who === "ally"
          ? g.playerOne.at(body, "clash")
          : g.playerTwo.at(body, "clash");
    const before = g.atk(target),
      def = g.dfn(target);
    g.playerOne.activate(aim, 0, target);
    settle(g);
    expect(g.playerOne.ready(aim)).toBe(false);
    expect(g.atk(target)).toBe(before + 2);
    expect(g.dfn(target)).toBe(def);
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    saved.playerOne.endTurn();
    settle(saved);
    expect(saved.atk(saved.state.cards[target.instanceId])).toBe(before);
  },
);
it.each(["engaged", "safeguard", "contender", "hand"])(
  "Taking Aim rejects %s without spending its engagement",
  (reason) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [{ card: aim, ready: reason !== "engaged" }], hand: [body] },
      playerTwo: { clash: [body, safe] },
    });
    const target =
      reason === "safeguard"
        ? g.playerTwo.at(safe, "clash")
        : reason === "contender"
          ? g.playerTwo.contender()
          : reason === "hand"
            ? g.playerOne.at(body, "hand")
            : g.playerTwo.at(body, "clash");
    const before = structuredClone(g.state);
    expect(g.playerOne.activateFail(aim, 0, target)).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it("Taking Aim can pay engagement again after being readied, stacking both buffs", () => {
  const g = Spec.fromFixture({ definitions, playerOne: { clash: [aim, body], hand: [ready] } });
  g.playerOne.activate(aim, 0, g.playerOne.at(body, "clash"));
  settle(g);
  g.playerOne.play(ready, g.playerOne.at(aim, "clash"));
  settle(g);
  g.playerOne.activate(aim, 0, g.playerOne.at(body, "clash"));
  settle(g);
  expect(g.playerOne.atk(body)).toBe(6);
  g.playerOne.endTurn();
  settle(g);
  expect(g.playerOne.atk(body)).toBe(2);
});
it.each([aim, shadows])(
  "$name rejects the before-damage window despite its controller having priority",
  (card) => {
    const g = Spec.fromFixture({ definitions, playerOne: { clash: [card, body] } });
    beforeDamage(g);
    const before = structuredClone(g.state);
    expect(g.playerOne.activateFail(card, 0, g.playerOne.at(body, "clash"))).toContain("Primary");
    expect(g.state).toEqual(before);
  },
);
it.each([aim, shadows])(
  "$name rejects normal activation during its opponent's Primary Phase",
  (card) => {
    const g = Spec.fromFixture({
      definitions,
      activePlayer: "player-two",
      playerOne: { clash: [card, body] },
    });
    const before = structuredClone(g.state);
    expect(g.playerOne.activateFail(card, 0, g.playerOne.at(body, "clash"))).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it.each(["ally", "opponent", "self"])(
  "From the Shadows pays engagement to send %s without a Defeat trigger",
  (who) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [shadows, body] },
      playerTwo: { clash: [body] },
    });
    const target =
      who === "self"
        ? g.playerOne.at(shadows, "clash")
        : who === "ally"
          ? g.playerOne.at(body, "clash")
          : g.playerTwo.at(body, "clash");
    g.playerOne.activate(shadows, 0, target);
    settle(g);
    expect(g.state.cards[target.instanceId].zone).toBe("oblivion");
    expect(g.state.pendingChoices).toHaveLength(0);
    if (who !== "self") expect(g.playerOne.ready(shadows)).toBe(false);
  },
);
it("From the Shadows declares its mandatory friendly Defeat target before resolution and preserves the selected instance through JSON", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [shadows, body, body], hand: [kill] },
    playerTwo: { clash: [body] },
  });
  const ids = g.playerOne.instances(body).map((c) => c.instanceId);
  g.playerOne.play(kill, g.playerOne.at(shadows, "clash"));
  settle(g);
  const c = g.state.pendingChoices[0];
  expect(c).toMatchObject({ kind: "target", triggerTarget: expect.any(Object) });
  if (c.kind !== "target") throw Error("Expected target");
  expect(c.candidates).toEqual(ids);
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  answer(saved, ids[1]);
  expect(saved.state.cards[ids[1]].zone).toBe("oblivion");
  expect(saved.state.cards[ids[0]].zone).toBe("clash");
  expect(saved.playerTwo.zone(body)).toBe("clash");
});
it("From the Shadows has no Defeat effect when no other friendly Clash exists", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [shadows], hand: [kill] },
    playerTwo: { clash: [body] },
  });
  g.playerOne.play(kill, g.playerOne.at(shadows, "clash"));
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.zone(body)).toBe("clash");
});
it("From the Shadows cannot choose an opposing Clash for its Defeat trigger", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [shadows, body], hand: [kill] },
    playerTwo: { clash: [body] },
  });
  g.playerOne.play(kill, g.playerOne.at(shadows, "clash"));
  settle(g);
  const c = g.state.pendingChoices[0];
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "resolveChoice",
      playerId: c.playerId,
      choiceId: c.id,
      optionId: g.playerTwo.at(body, "clash").instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("From the Shadows rejects opposing Safeguard and off-board targets before paying engagement", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [shadows], hand: [body] },
    playerTwo: { clash: [safe] },
  });
  for (const target of [
    g.playerTwo.at(safe, "clash"),
    g.playerOne.at(body, "hand"),
    g.playerTwo.contender(),
  ]) {
    const before = structuredClone(g.state);
    expect(g.playerOne.activateFail(shadows, 0, target)).toBeTruthy();
    expect(g.state).toEqual(before);
  }
});
it.each([aim, shadows])(
  "$name can be played only after paying the printed colored cost",
  (card) => {
    const resources = card === aim ? [green] : [black, black, green];
    const g = Spec.fromFixture({ playerOne: { hand: [card], resource: resources } });
    g.playerOne.play(card);
    settle(g);
    expect(g.playerOne.zone(card)).toBe("clash");
    expect(
      Object.values(g.state.cards).filter((c) => c.zone === "resource" && c.ready),
    ).toHaveLength(0);
    const invalid = Spec.fromFixture({
      playerOne: { hand: [card], resource: card === aim ? [black] : [black, green, green] },
    });
    const before = structuredClone(invalid.state);
    expect(invalid.playerOne.playFail(card)).toBeTruthy();
    expect(invalid.state).toEqual(before);
  },
);
