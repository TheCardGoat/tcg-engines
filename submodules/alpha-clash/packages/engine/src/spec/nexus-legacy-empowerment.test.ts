import { expect, it } from "vite-plus/test";
import { getCard, hawk, titan, action } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { alphaClashExpertCandidates } from "../automation/candidates.ts";
import { staged, green, blue, spent, triggers, roundTrip, resolve } from "./nexus-helpers.ts";

const alpha = staged("ac-tp1-032"),
  lefty = staged("ac-tp1-034"),
  ally = staged(42),
  cheap = staged(112),
  large = staged(190);
const magnate = getCard("ac-st-001"),
  khagan = staged("ac-ac4-033"),
  streak = getCard("ac-ac1-071"),
  haven = {
    ...titan,
    id: "ac-ac2-074-fixture",
    characterName: "Haven",
    name: "Haven, Biding Time",
  };
const hit = action({
  id: "hit",
  name: "Test damage to self",
  cost: { total: 0 },
  colors: [],
  subtype: "basic",
  effects: [
    {
      type: "dealDamage",
      amount: 7,
      damageType: "non-clash",
      target: { type: "contender", controller: "friendly" },
    },
  ],
});
const lose = action({
  id: "lose",
  name: "Test direct health loss",
  cost: { total: 0 },
  colors: [],
  subtype: "basic",
  effects: [{ type: "loseHealth", amount: 6, controller: "friendly" }],
});
const definitions = [...stagedCardData, hit, lose];
it.each([0, 1, 2])(
  "TP1-032 each discarded copy pays one green and can trigger on this first Action (%i)",
  (n) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: {
        contender: magnate,
        resource: [green, green],
        hand: [alpha, alpha, alpha, hit],
        clash: [ally],
        oblivion: [alpha],
      },
    });
    const before = g.playerOne.atk(g.playerOne.contender());
    const [id, ...copies] = g.playerOne
      .instances(alpha)
      .filter((c) => c.zone === "hand")
      .map((c) => c.instanceId);
    const cmd = { type: "playCard", playerId: "player-one", cardId: id } as const;
    expect(g.fail({ ...cmd, discardCostIds: [g.playerOne.hand(hit).instanceId] })).toMatch(
      /discard/i,
    );
    expect(
      g.fail({ ...cmd, discardCostIds: [...copies, g.playerOne.hand(hit).instanceId] }),
    ).toMatch(/discard/i);
    expect(
      alphaClashExpertCandidates(g.state, "player-one").some(
        (c) => c.type === "playCard" && c.cardId === id && (c.discardCostIds?.length ?? 0) === n,
      ),
    ).toBe(true);
    g.run({ ...cmd, discardCostIds: copies.slice(0, n) });
    triggers(g);
    g = roundTrip(g);
    for (let i = 0; i < n + 1; i++) {
      resolve(g, "yes");
      triggers(g);
    }
    expect(g.playerOne.instances(alpha).filter((c) => c.zone === "hand")).toHaveLength(3);
    expect(g.state.cards[id].attachedTo).toBe(g.playerOne.contender().instanceId);
    expect(g.playerOne.atk(g.playerOne.contender())).toBe(before + 1);
    expect(spent(g)).toHaveLength(2 - n);
  },
);
it("TP1-032 cannot recover a copy discarded for a later Action and requires an eligible Contender", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: khagan, resource: [green], hand: [alpha, alpha, hit], clash: [ally] },
  });
  const wrong = Spec.fromFixture({
    definitions,
    playerOne: { contender: titan, resource: [green, green], hand: [alpha], clash: [ally] },
  });
  expect(wrong.playerOne.playFail(alpha)).toBeTruthy();
  g.playerOne.play(hit);
  triggers(g);
  const [first, second] = g.playerOne.instances(alpha);
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: first.instanceId,
    discardCostIds: [second.instanceId],
  });
  triggers(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.cards[second.instanceId].zone).toBe("oblivion");
  expect(g.state.cards[first.instanceId].attachedTo).toBe(g.playerOne.contender().instanceId);
});
it("TP1-032 needs a legal enemy when alone and leaves at phase end only for clash damage to its host", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: magnate, resource: [green, green], hand: [alpha, hit] },
    playerTwo: { clash: [cheap, large] },
  });
  expect(g.playerOne.playFail(alpha)).toBeTruthy();
  expect(g.playerOne.playFail(alpha, large)).toBeTruthy();
  g.playerOne.play(alpha, cheap);
  triggers(g);
  expect(g.playerTwo.ready(cheap)).toBe(false);
  g.playerOne.play(hit);
  triggers(g);
  expect(g.playerOne.zone(alpha)).toBe("clash");
  g.playerTwo.turn();
  g.playerTwo.attack(large, g.playerOne.contender());
  g.clashToDamage();
  triggers(g);
  expect(g.playerOne.zone(alpha)).toBe("oblivion");
});
it.each([streak, haven, titan])(
  "TP1-034 readies any Contender, attaches only to the named ones ($name)",
  (contender) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { contender, hand: [lefty], resource: [blue] },
      playerTwo: { clash: [{ card: ally, ready: false }] },
    });
    g.playerOne.attack(g.playerOne.contender(), ally);
    g.clashToDamage();
    triggers(g);
    expect(g.playerOne.contender().ready).toBe(false);
    g.playerOne.play(lefty);
    triggers(g);
    expect(g.playerOne.contender().ready).toBe(true);
    expect(g.playerOne.inst(lefty).attachedTo).toBe(
      contender === titan ? undefined : g.playerOne.contender().instanceId,
    );
  },
);
it("TP1-034 engages the attachment, requires both targets and expires on its controller's next turn", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: streak, hand: [lefty], resource: [blue], clash: [hawk] },
    playerTwo: { clash: [ally] },
  });
  g.playerOne.play(lefty);
  triggers(g);
  const before = g.playerTwo.atk(ally);
  expect(g.playerOne.activateFail(lefty, 0, hawk)).toBeTruthy();
  g.playerOne.activate(lefty, 0, hawk, undefined, [ally]);
  triggers(g);
  expect(g.playerOne.contender().ready).toBe(true);
  expect(g.playerOne.ready(lefty)).toBe(false);
  expect(g.playerOne.at(hawk, "clash").counters.streak).toBe(1);
  expect(g.playerTwo.atk(ally)).toBe(before - 1);
  g.playerTwo.turn();
  expect(g.playerTwo.atk(ally)).toBe(before - 1);
  g.playerOne.turn();
  expect(g.playerTwo.atk(ally)).toBe(before);
});
it.each([hit, lose])(
  "TP1-034 replaces lethal health loss, bottoms once, then prevents further damage this turn ($name)",
  (lethal) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: { contender: haven, health: 5, hand: [lefty, lethal, hit], resource: [blue] },
    });
    g.playerOne.play(lefty);
    triggers(g);
    const id = g.playerOne.inst(lefty).instanceId;
    g.playerOne.play(lethal);
    triggers(g);
    g = roundTrip(g);
    expect(g.playerOne.health()).toBe(1);
    expect(g.state.healthLostThisTurn["player-one"]).toBe(4);
    expect(g.state.deckOrder["player-one"].at(-1)).toBe(id);
    expect(g.state.deckOrder["player-one"].filter((c) => c === id)).toHaveLength(1);
    g.playerOne.play(hit);
    triggers(g);
    expect(g.playerOne.health()).toBe(1);
    g.playerTwo.turn();
    expect(g.playerOne.contender().temporaryMods.some((m) => m.prevent === "any")).toBe(false);
  },
);
