import { expect, it } from "vite-plus/test";
import { action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import { effectiveAttack, effectiveDefense, hasKeyword } from "../index.ts";
import { Spec } from "../testing/index.ts";
const haven = getCard("ac-ac1-051"),
  linn = getCard("ac-ac1-057"),
  envoy = getCard("ac-ac4-067"),
  zephyrion = getCard("ac-cp-004");
const alpha = clashCard({
  id: "support-alpha",
  name: "Alpha",
  affiliation: "alpha",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
});
const rogue = clashCard({ ...alpha, affiliation: "rogue", id: "support-rogue", name: "Rogue" });
const harbinger = clashCard({
  ...alpha,
  affiliation: "harbinger",
  id: "support-harbinger",
  name: "Harbinger",
});
function settle(g: Spec) {
  for (let i = 0; i < 40 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function choose(g: Spec, label: string) {
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "modal") throw Error(`Expected modal, got ${c?.kind}`);
  const option = c.options.find((o) => o.label.includes(label));
  if (!option) throw Error(`Missing ${label}`);
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: option.id });
  settle(g);
}
it.each(["health", "Draw"])(
  "Haven, Hiding in Plain Sight chooses only %s for the entering card's controller",
  (mode) => {
    const g = Spec.fromFixture({
      definitions: [alpha],
      activePlayer: "player-two",
      playerOne: { health: 10 },
      playerTwo: { health: 10, hand: [haven], resource: [haven, haven], deck: [alpha] },
    });
    g.playerTwo.playAndResolve(haven);
    settle(g);
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    choose(saved, mode);
    expect(saved.playerTwo.health()).toBe(mode === "health" ? 12 : 10);
    expect(saved.playerOne.health()).toBe(10);
    expect(saved.playerTwo.instances(alpha).filter((c) => c.zone === "hand")).toHaveLength(
      mode === "Draw" ? 1 : 0,
    );
  },
);
it("Haven's Enter choice rejects an invalid mode atomically", () => {
  const g = Spec.fromFixture({ playerOne: { hand: [haven], resource: [haven, haven] } });
  g.playerOne.playAndResolve(haven);
  settle(g);
  const c = g.state.pendingChoices[0];
  if (!c) throw Error("Missing mode");
  const before = structuredClone(g.state);
  expect(
    g.fail({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: "invalid" }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it.each(["flight", "interception"] as const)(
  "LINN, Adaptable Fighter permits %s but rejects a ground obstructor",
  (keyword) => {
    const blocker = clashCard({
      ...alpha,
      affiliation: "alpha",
      id: `support-${keyword}`,
      name: keyword,
      keywords: [keyword],
    });
    const g = Spec.fromFixture({
      definitions: [alpha, blocker],
      playerOne: { clash: [linn] },
      playerTwo: { clash: [alpha, blocker] },
    });
    g.playerOne.attack(linn, g.playerTwo.contender());
    g.playerTwo.passRound();
    const before = structuredClone(g.state);
    expect(g.playerTwo.obstructFail([alpha])).toContain("Flight or Interception");
    expect(g.state).toEqual(before);
    g.playerTwo.obstruct([blocker]);
    expect(g.state.clash?.obstructors).toEqual([g.playerTwo.at(blocker, "clash").instanceId]);
  },
);
it("LINN can obstruct an opposing Flight attacker after JSON continuation", () => {
  const g = Spec.fromFixture({ playerOne: { clash: [linn] }, playerTwo: { clash: [linn] } });
  g.playerOne.attack(linn, g.playerTwo.contender());
  g.playerTwo.passRound();
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  saved.playerTwo.obstruct([linn]);
  expect(saved.state.clash?.obstructors).toEqual([saved.playerTwo.at(linn, "clash").instanceId]);
});
it.each([4, 5])(
  "Envoy foretells and draws with a %i health gap, applying the defense threshold",
  (gap) => {
    const g = Spec.fromFixture({
      definitions: [alpha, rogue, harbinger],
      playerOne: {
        health: 20,
        hand: [envoy],
        resource: [envoy, envoy, envoy, envoy],
        deck: [alpha, rogue, harbinger],
      },
      playerTwo: { health: 20 + gap, deck: [alpha] },
    });
    const [first, second, last] = g.state.deckOrder["player-one"];
    g.playerOne.playAndResolve(envoy);
    settle(g);
    const c = g.state.pendingChoices[0];
    if (!c) throw Error("Missing foretell");
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    saved.run({
      type: "resolveChoice",
      playerId: c.playerId,
      choiceId: c.id,
      deckOrder: { top: [second], bottom: [first] },
    });
    settle(saved);
    expect(saved.state.cards[second].zone).toBe("hand");
    expect(saved.state.deckOrder["player-one"]).toEqual([last, first]);
    expect(effectiveDefense(saved.state, saved.playerOne.at(envoy, "clash").instanceId)).toBe(
      gap === 5 ? 6 : 4,
    );
    saved.playerOne.endTurn();
    settle(saved);
    expect(effectiveDefense(saved.state, saved.playerOne.at(envoy, "clash").instanceId)).toBe(4);
  },
);
it.each(["defeat", "send"] as const)(
  "Envoy's %s changes only the appropriate friendly survivors",
  (kind) => {
    const removal = action({
      id: `support-${kind}`,
      name: kind,
      colors: [],
      cost: { total: 0 },
      subtype: "basic",
      effects:
        kind === "defeat"
          ? [
              {
                type: "dealDamage",
                damageType: "non-clash",
                target: { type: "card", cardTypes: ["clash"], chosen: true },
                amount: 9,
              },
            ]
          : [
              {
                type: "sendToOblivion",
                target: { type: "card", cardTypes: ["clash"], chosen: true },
              },
            ],
    });
    const g = Spec.fromFixture({
      definitions: [alpha, rogue, harbinger, removal],
      playerOne: { clash: [envoy, alpha, rogue, harbinger], hand: [removal], deck: [alpha] },
      playerTwo: { clash: [alpha], deck: [alpha] },
    });
    g.playerOne.playAndResolve(removal, g.playerOne.at(envoy, "clash"));
    settle(g);
    expect(g.playerOne.zone(envoy)).toBe("oblivion");
    for (const card of [alpha, rogue, harbinger]) {
      const id = g.playerOne.at(card, "clash").instanceId,
        buffed = kind === "defeat" && card !== harbinger;
      expect(effectiveAttack(g.state, id)).toBe(buffed ? 2 : 1);
      expect(effectiveDefense(g.state, id)).toBe(buffed ? 9 : 8);
      expect(hasKeyword(g.state, id, "undisputed")).toBe(buffed);
    }
    expect(effectiveAttack(g.state, g.playerTwo.at(alpha, "clash").instanceId)).toBe(1);
    g.playerOne.endTurn();
    settle(g);
    expect(effectiveAttack(g.state, g.playerOne.at(alpha, "clash").instanceId)).toBe(1);
    expect(hasKeyword(g.state, g.playerOne.at(rogue, "clash").instanceId, "undisputed")).toBe(
      false,
    );
  },
);
it("Zephyrion readies on the opponent's start, keeps its opposing-turn bonus, and loses it on its own turn", () => {
  const g = Spec.fromFixture({
    definitions: [alpha],
    playerOne: { clash: [{ card: zephyrion, ready: false }], deck: [alpha, alpha] },
    playerTwo: { deck: [alpha, alpha] },
  });
  const id = g.playerOne.at(zephyrion, "clash").instanceId;
  expect(effectiveAttack(g.state, id)).toBe(2);
  expect(effectiveDefense(g.state, id)).toBe(4);
  g.playerOne.endTurn();
  settle(g);
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  expect(saved.ready(saved.playerOne.at(zephyrion, "clash"))).toBe(true);
  expect(effectiveAttack(saved.state, id)).toBe(3);
  expect(effectiveDefense(saved.state, id)).toBe(5);
  saved.playerTwo.turn("skip");
  saved.playerTwo.endTurn();
  settle(saved);
  expect(effectiveAttack(saved.state, id)).toBe(2);
  expect(effectiveDefense(saved.state, id)).toBe(4);
});
it.each([
  [haven, 1],
  [linn, 4],
  [envoy, 3],
  [zephyrion, 2],
] as const)("$0.name rejects insufficient total payment before entering", (card, count) => {
  const g = Spec.fromFixture({
    playerOne: { hand: [card], resource: Array.from({ length: count }, () => haven) },
  });
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(card)).toBeTruthy();
  expect(g.state).toEqual(before);
});
