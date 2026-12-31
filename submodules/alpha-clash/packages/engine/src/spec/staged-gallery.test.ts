import { expect, it } from "vite-plus/test";
import { action, hasCard, hawk, getCard, warden } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { card, Spec } from "../testing/index.ts";
import { effectiveKeywords } from "../index.ts";

function staged(id: string) {
  const definition = stagedCardData.find((c) => c.id === id);
  if (!definition) throw new Error("Missing staged card " + id);
  return definition;
}
const piston = staged("ac-ac8-007");
const thragor = staged("ac-ac8-022");
const breaker = staged("ac-ac8-080");
const windhoof = staged("ac-ac8-094");
const shadowblade = staged("ac-ac8-127");
const bandit = staged("ac-ac8-131");
const sinai = staged("ac-ac8-149");
const krung = staged("ac-ac3-001");

function settle(g: Spec) {
  for (let i = 0; i < 30 && g.state.responseWindow && !g.state.pendingChoices.length; i++) {
    g.asPlayer(g.state.responseWindow.openFor).passRound();
  }
}

it("keeps all preview identities out of the published catalog", () => {
  for (const card of stagedCardData) expect(hasCard(card.id), card.name).toBe(false);
});

it.each([piston, shadowblade])("704.9 permits $name to obstruct Flight", (defender) => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { clash: [hawk] },
    playerTwo: { clash: [defender, bandit] },
  });
  g.playerOne.attack(hawk, g.playerTwo.contender());
  g.playerTwo.passRound();
  expect(g.playerTwo.obstructFail([bandit])).toMatch(/Flight or Interception/);
  g.playerTwo.obstruct([defender]);
  g.clashToDamage();
  expect(g.playerTwo.health()).toBe(25);
});

it.each([
  { contender: getCard("ac-ac2-098"), remaining: 29 },
  { contender: warden, remaining: 25 },
])(
  "117.3 applies excess Breakthrough damage against the defense of $contender.name",
  ({ contender, remaining }) => {
    const g = Spec.fromFixture({
      definitions: stagedCardData,
      playerOne: { clash: [breaker] },
      playerTwo: { contender, clash: [card.bonnard] },
    });
    g.playerOne.attack(breaker, g.playerTwo.contender());
    g.playerTwo.passRound();
    g.playerTwo.obstruct([card.bonnard]);
    g.clashToDamage();
    expect(g.playerTwo.zone(card.bonnard)).toBe("oblivion");
    expect(g.state.moveLog.some((entry) => entry.type === "clash.breakthrough")).toBe(true);
    expect(g.playerTwo.health()).toBe(remaining);
  },
);

it("704.20 prevents opposing stat loss on Sinai alone", () => {
  const spell = action({
    id: "review-reduce",
    name: "Stat loss",
    colors: [],
    cost: { total: 0 },
    subtype: "basic",
    effects: [
      {
        type: "modifyStats",
        target: { type: "card", zones: ["clash"], controller: "opponent", cardTypes: ["clash"] },
        attack: -1,
        defense: -1,
        duration: "endOfTurn",
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [...stagedCardData, spell],
    playerOne: { hand: [spell] },
    playerTwo: { clash: [sinai, windhoof] },
  });
  g.playerOne.play(spell);
  settle(g);
  expect([g.atk(sinai), g.dfn(sinai)]).toEqual([2, 2]);
  expect([g.atk(windhoof), g.dfn(windhoof)]).toEqual([2, 2]);
});

it.each([
  { attacker: thragor, power: 4 },
  { attacker: windhoof, power: 3 },
  { attacker: bandit, power: 2 },
])(
  "applies the printed power of $attacker.name in an unobstructed clash",
  ({ attacker, power }) => {
    const g = Spec.fromFixture({ definitions: stagedCardData, playerOne: { clash: [attacker] } });
    g.playerOne.attack(attacker, g.playerTwo.contender());
    g.clashToDamage();
    // Warden defends against one point of combat damage.
    expect(g.playerTwo.health()).toBe(25 - (power - 1));
  },
);

const restore = action({
  id: "review-restore",
  name: "Return",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "tutor",
      controller: "friendly",
      target: {
        type: "card",
        controller: "friendly",
        cardTypes: ["clash"],
        zones: ["oblivion"],
        chosen: true,
      },
      destination: "clash",
    },
  ],
});

it("AC3-001 uses the original hand zone, even after standby", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: {
      contender: krung,
      hand: [thragor],
      resource: [thragor, thragor, thragor, thragor],
    },
  });
  g.playerOne.play(thragor);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.handCount()).toBe(0);
  expect(g.playerOne.at(thragor, "clash")).toBeDefined();
});

it.each([true, false])(
  "AC3-001 grants an optional draw for a Discarded Clash from Oblivion (take=%s)",
  (take) => {
    const g = Spec.fromFixture({
      definitions: [...stagedCardData, restore],
      playerOne: { contender: krung, hand: [restore], oblivion: [thragor], deck: [piston] },
    });
    g.playerOne.play(restore, g.playerOne.at(thragor, "oblivion"));
    settle(g);
    const c = g.state.pendingChoices[0];
    expect(c).toBeDefined();
    g.run({
      type: "resolveChoice",
      playerId: c.playerId,
      choiceId: c.id,
      optionId: take ? "yes" : "no",
    });
    settle(g);
    expect(g.playerOne.handCount()).toBe(take ? 1 : 0);
    expect(g.playerOne.zone(thragor)).toBe("clash");
  },
);
it("AC3-001 requires a matching affiliation and active threshold", () => {
  for (const [card, health] of [
    [windhoof, 20],
    [thragor, 21],
  ] as const) {
    const g = Spec.fromFixture({
      definitions: [...stagedCardData, restore],
      playerOne: { contender: krung, health, hand: [restore], oblivion: [card] },
    });
    g.playerOne.play(restore, g.playerOne.at(card, "oblivion"));
    settle(g);
    expect(g.playerOne.zone(card)).toBe("clash");
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerOne.handCount()).toBe(0);
  }
});
it("AC3-001 pays by engaging and applies Torment through the end of turn only at 12 or less", () => {
  const setup = (health: number) =>
    Spec.fromFixture({
      definitions: stagedCardData,
      playerOne: { contender: krung, health, clash: [thragor, windhoof] },
    });
  expect(setup(13).playerOne.activateFail(krung, 1, thragor)).toBeTruthy();
  const g = setup(12);
  expect(g.playerOne.activateFail(krung, 1, windhoof)).toBeTruthy();
  g.playerOne.activate(krung, 1, thragor);
  settle(g);
  expect(g.playerOne.ready(krung)).toBe(false);
  const ref = g.playerOne.at(thragor, "clash");
  expect(effectiveKeywords(g.state, ref.instanceId)).toContain("torment");
  expect(g.playerOne.activateFail(krung, 1, thragor)).toBeTruthy();
  g.playerOne.endTurn();
  expect(effectiveKeywords(g.state, ref.instanceId)).not.toContain("torment");
});

it("keeps every authored gallery identity well formed and free of unimplemented text", () => {
  expect(new Set(stagedCardData.map((c) => c.id)).size).toBe(stagedCardData.length);
  for (const card of stagedCardData) {
    expect(card.name.trim(), card.id).not.toBe("");
    expect(card.text ?? "", card.id).not.toMatch(/[⯁◆♦�]/u);
    if ("abilities" in card)
      expect(card.abilities?.some((a) => a.kind === "unparsed") ?? false, card.id).toBe(false);
    if (!("cost" in card) || !card.cost) continue;
    const { total, pips, x } = card.cost;
    expect(Number.isInteger(total) && total >= 0, card.id).toBe(true);
    const amounts = Object.values(pips ?? {});
    expect(
      amounts.every((amount) => Number.isInteger(amount) && amount > 0),
      card.id,
    ).toBe(true);
    if (!x) expect(total, card.id).toBeGreaterThanOrEqual(amounts.reduce((sum, n) => sum + n, 0));
  }
});
