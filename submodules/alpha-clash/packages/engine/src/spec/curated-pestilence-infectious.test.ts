import { expect, it } from "vite-plus/test";
import { clashCard, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
const cards = [getCard("ac-db1-054"), getCard("ac-ac2-033")],
  green = getCard("ac-ac2-025");
const body = clashCard({
  id: "infectious-body",
  name: "Body",
  affiliation: "alpha",
  colors: [],
  cost: { total: 0 },
  attack: 4,
  defense: 6,
});
const exiler = clashCard({
  ...body,
  id: "infectious-exiler",
  name: "Enter exiler",
  affiliation: "alpha",
  abilities: [
    {
      kind: "triggered",
      text: "Banish Body on friendly Enter",
      trigger: { event: "enterPlay" },
      observer: { controller: "friendly", characterName: "Pestilence" },
      effects: [
        {
          type: "banish",
          target: { type: "card", controller: "opponent", zones: ["clash"], exactNames: ["Body"] },
        },
      ],
    },
  ],
});
const toggle = clashCard({
  ...body,
  id: "infectious-toggle",
  name: "Enter Portal",
  affiliation: "alpha",
  abilities: [
    {
      kind: "triggered",
      text: "Toggle on friendly Enter",
      trigger: { event: "enterPlay" },
      observer: { controller: "friendly", characterName: "Pestilence" },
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
function order(g: Spec, source: string) {
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "modal" || !c.triggerOrder) throw Error("Expected order");
  const first = c.triggerOrder.batch.find((t) => t.sourceId === source)!;
  g.run({
    type: "resolveChoice",
    playerId: c.playerId,
    choiceId: c.id,
    orderedIds: [
      first.id,
      ...c.triggerOrder.batch.filter((t) => t.id !== first.id).map((t) => t.id),
    ],
  });
}
it.each(cards)(
  "$name cancels the discard too when an earlier Enter trigger removes its declared target",
  (pest) => {
    const g = Spec.fromFixture({
      definitions: [body, exiler],
      playerOne: { clash: [exiler], hand: [pest, green], resource: [green] },
      playerTwo: { clash: [body] },
    });
    const target = g.playerTwo.at(body, "clash"),
      source = g.playerOne.at(exiler, "clash");
    g.playerOne.play(pest, target);
    settle(g);
    order(g, source.instanceId);
    answer(g, target.instanceId);
    expect(g.zone(target)).toBe("banished");
    expect(g.playerOne.handCount()).toBe(1);
    expect(g.state.pendingChoices).toHaveLength(0);
  },
);
it.each(cards)(
  "$name debuffs the exact target and lets its controller discard the second same-name hand card through JSON",
  (pest) => {
    const g = Spec.fromFixture({
      definitions: [body],
      playerOne: { hand: [pest, green, green], resource: [green] },
      playerTwo: { clash: [body, body], hand: [green] },
    });
    const ids = g.playerTwo.instances(body).map((c) => c.instanceId),
      discardIds = g.playerOne
        .instances(green)
        .filter((c) => c.zone === "hand")
        .map((c) => c.instanceId);
    g.playerOne.play(pest, g.state.cards[ids[1]]);
    settle(g);
    answer(g, ids[1]);
    expect(g.atk(g.state.cards[ids[1]])).toBe(2);
    expect(g.dfn(g.state.cards[ids[1]])).toBe(4);
    expect(g.atk(g.state.cards[ids[0]])).toBe(4);
    const c = g.state.pendingChoices[0];
    expect(c).toMatchObject({ kind: "target", discard: expect.any(Object) });
    const before = structuredClone(g.state);
    expect(
      g.fail({
        type: "resolveChoice",
        playerId: "player-one",
        choiceId: c.id,
        optionId: g.playerTwo.at(green, "hand").instanceId,
      }),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    answer(saved, discardIds[1]);
    expect(saved.state.cards[discardIds[1]].zone).toBe("oblivion");
    expect(saved.state.cards[discardIds[0]].zone).toBe("hand");
    saved.playerOne.endTurn();
    settle(saved);
    expect(saved.atk(saved.state.cards[ids[1]])).toBe(4);
    expect(saved.dfn(saved.state.cards[ids[1]])).toBe(6);
  },
);
it.each([false, true])(
  "Pestilence reads the Portal at resolution after a simultaneous toggle (initial %s)",
  (open) => {
    const pest = cards[0],
      g = Spec.fromFixture({
        definitions: [body, toggle],
        portalOpen: open,
        playerOne: { clash: [toggle], hand: [pest, green], resource: [green] },
        playerTwo: { clash: [body] },
      });
    g.playerOne.play(pest, g.playerTwo.at(body, "clash"));
    settle(g);
    order(g, g.playerOne.at(toggle, "clash").instanceId);
    answer(g, g.playerTwo.at(body, "clash").instanceId);
    expect(g.state.portalOpen).toBe(!open);
    expect(g.playerTwo.atk(body)).toBe(2);
    if (open) {
      expect(g.playerOne.handCount()).toBe(0);
      expect(g.playerOne.instances(green).filter((c) => c.zone === "oblivion")).toHaveLength(1);
    } else {
      expect(g.playerOne.handCount()).toBe(1);
      expect(g.state.pendingChoices).toHaveLength(0);
    }
  },
);
it.each(["self", "friendly", "opposing"])(
  "Pestilence can target %s without treating the debuff as damage",
  (who) => {
    const pest = cards[0],
      g = Spec.fromFixture({
        definitions: [body],
        portalOpen: true,
        playerOne: { clash: [body], hand: [pest], resource: [green] },
        playerTwo: { clash: [body] },
      });
    const target =
      who === "self"
        ? g.playerOne.at(pest, "hand")
        : who === "friendly"
          ? g.playerOne.at(body, "clash")
          : g.playerTwo.at(body, "clash");
    g.playerOne.play(pest, who === "self" ? undefined : target);
    settle(g);
    answer(g, target.instanceId);
    expect(g.zone(target)).toBe(who === "self" ? "oblivion" : "clash");
    if (who !== "self") {
      expect(g.atk(target)).toBe(2);
      expect(target.phaseDamage).toBe(0);
    }
    expect(g.state.pendingChoices).toHaveLength(0);
  },
);
it("Pestilence still discards after its self-targeted debuff defeats it", () => {
  const pest = cards[0],
    g = Spec.fromFixture({ playerOne: { hand: [pest, green], resource: [green] } });
  g.playerOne.play(pest);
  settle(g);
  answer(g, g.playerOne.at(pest, "clash").instanceId);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.handCount()).toBe(0);
  expect(g.playerOne.zone(pest)).toBe("oblivion");
});
it("Pestilence's mandatory discard does as much as possible with an empty hand", () => {
  const pest = cards[0],
    g = Spec.fromFixture({
      definitions: [body],
      playerOne: { hand: [pest], resource: [green] },
      playerTwo: { clash: [body] },
    });
  g.playerOne.play(pest, g.playerTwo.at(body, "clash"));
  settle(g);
  answer(g, g.playerTwo.at(body, "clash").instanceId);
  expect(g.playerTwo.atk(body)).toBe(2);
  expect(g.playerOne.handCount()).toBe(0);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("Pestilence rejects a protected opposing trigger target atomically", () => {
  const safe = clashCard({
    ...body,
    id: "infectious-safe",
    name: "Safe",
    affiliation: "alpha",
    keywords: ["safeguard"],
  });
  const pest = cards[0],
    g = Spec.fromFixture({
      definitions: [safe],
      playerOne: { hand: [pest], resource: [green] },
      playerTwo: { clash: [safe] },
    });
  g.playerOne.play(pest);
  settle(g);
  const c = g.state.pendingChoices[0];
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "resolveChoice",
      playerId: c.playerId,
      choiceId: c.id,
      optionId: g.playerTwo.at(safe, "clash").instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it.each(cards)("$name requires a green resource even on the Staff Promo", (pest) => {
  const black = getCard("ac-ac4-008");
  const g = Spec.fromFixture({ playerOne: { hand: [pest], resource: [black] } });
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(pest)).toBeTruthy();
  expect(g.state).toEqual(before);
  const promo = Spec.fromFixture({
    portalOpen: true,
    playerOne: { hand: [pest], resource: [green] },
  });
  promo.playerOne.play(pest);
  settle(promo);
  answer(promo, promo.playerOne.at(pest, "clash").instanceId);
  expect(promo.playerOne.zone(pest)).toBe("oblivion");
  expect(promo.playerOne.ready(green)).toBe(false);
});
it("with no legal Enter target, Pestilence loses its whole trigger rather than discarding", () => {
  const guard = clashCard({
    ...body,
    id: "infectious-guard",
    name: "Target guard",
    affiliation: "alpha",
    abilities: [
      {
        kind: "static",
        text: "Clashes cannot be targeted",
        targetGuard: {
          target: { type: "card", controller: "any", zones: ["clash"] },
          opponentsOnly: false,
        },
      },
    ],
  });
  const pest = cards[0],
    g = Spec.fromFixture({
      definitions: [guard],
      playerOne: { clash: [guard], hand: [pest, green], resource: [green] },
    });
  g.playerOne.play(pest);
  settle(g);
  expect(g.playerOne.zone(pest)).toBe("clash");
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.state.pendingChoices).toHaveLength(0);
});
