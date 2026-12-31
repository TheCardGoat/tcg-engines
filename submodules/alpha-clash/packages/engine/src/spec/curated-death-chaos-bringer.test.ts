import { expect, it } from "vite-plus/test";
import { action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import type { AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../testing/index.ts";
const death = getCard("ac-ac2-001"),
  filler = getCard("ac-ac2-025");
const body = clashCard({
  id: "chaos-audit-body",
  name: "Ally",
  affiliation: "alpha",
  colors: ["black"],
  cost: { total: 2 },
  attack: 2,
  defense: 6,
});
const lost: AcClashCard = {
  ...body,
  id: "chaos-audit-lost",
  name: "Death, Lost",
  characterName: "Death",
};
const send = action({
  id: "chaos-audit-send",
  name: "Send",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [{ type: "sendToOblivion", target: { type: "card", zones: ["clash"], chosen: true } }],
});
const kill = action({
  id: "chaos-audit-kill",
  name: "Defeat",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [{ type: "defeat", target: { type: "card", zones: ["clash"], chosen: true } }],
});
function settle(g: Spec) {
  for (let i = 0; i < 60 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function answer(g: Spec, id?: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw Error("Expected choice");
  g.run({
    type: "resolveChoice",
    playerId: c.playerId,
    choiceId: c.id,
    ...(id === undefined ? {} : { optionId: id }),
  });
}
function fixture() {
  return Spec.fromFixture({
    definitions: [body, lost, send, kill],
    playerOne: {
      contender: death,
      clash: [lost, body, body],
      hand: [send, kill],
      deck: [filler, filler],
    },
    playerTwo: { clash: [body] },
  });
}
it.each([send, kill])(
  "Chaos Bringer declares its optional target before paying and drawing on $name, preserving exact instance through JSON",
  (spell) => {
    const g = fixture(),
      ids = g.playerOne.instances(body).map((c) => c.instanceId);
    g.playerOne.play(spell, lost);
    settle(g);
    const choice = g.state.pendingChoices[0];
    expect(choice).toMatchObject({
      kind: "target",
      optional: true,
      triggerTarget: expect.any(Object),
    });
    expect(g.playerOne.handCount()).toBe(1);
    expect(g.playerOne.ready(death)).toBe(true);
    const before = structuredClone(g.state);
    expect(
      g.fail({
        type: "resolveChoice",
        playerId: "player-one",
        choiceId: choice.id,
        optionId: g.playerTwo.at(body, "clash").instanceId,
      }),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
    answer(g, ids[1]);
    expect(g.state.pendingChoices[0].kind).toBe("option");
    expect(g.playerOne.handCount()).toBe(1);
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    answer(saved, "yes");
    expect(saved.playerOne.ready(death)).toBe(false);
    expect(saved.playerOne.handCount()).toBe(2);
    expect(saved.atk(saved.state.cards[ids[1]])).toBe(3);
    expect(saved.atk(saved.state.cards[ids[0]])).toBe(2);
    expect(saved.state.pendingChoices).toHaveLength(0);
  },
);
it.each(["yes", "no"])(
  "Chaos Bringer can omit its target before %s to the engage cost",
  (accept) => {
    const g = fixture();
    g.playerOne.play(send, lost);
    settle(g);
    expect(g.state.pendingChoices[0]).toMatchObject({ kind: "target", optional: true });
    answer(g);
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    answer(saved, accept);
    expect(saved.playerOne.handCount()).toBe(accept === "yes" ? 2 : 1);
    expect(saved.playerOne.ready(death)).toBe(accept !== "yes");
    expect(saved.playerOne.instances(body).every((c) => saved.atk(c) === 2)).toBe(true);
    expect(saved.state.pendingChoices).toHaveLength(0);
  },
);
it("Chaos Bringer still offers its draw when sending its last Clash leaves no optional target", () => {
  const g = Spec.fromFixture({
    definitions: [lost, send],
    playerOne: { contender: death, clash: [lost], hand: [send], deck: [filler] },
  });
  g.playerOne.play(send, lost);
  settle(g);
  expect(g.state.pendingChoices[0].kind).toBe("option");
  answer(g, "yes");
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("Chaos Bringer can decline payment after declaring a target without drawing or buffing", () => {
  const g = fixture();
  g.playerOne.play(send, lost);
  settle(g);
  answer(g, g.playerOne.at(body, "clash").instanceId);
  answer(g, "no");
  expect(g.playerOne.ready(death)).toBe(true);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerOne.instances(body).every((c) => g.atk(c) === 2)).toBe(true);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("a target removed by an earlier trigger cancels the entire draw-and-buff paragraph", () => {
  const observer = clashCard({
    ...body,
    id: "chaos-audit-exiler",
    name: "Exiler",
    affiliation: "alpha",
    abilities: [
      {
        kind: "triggered",
        text: "Banish allies on a send",
        trigger: { event: "sentToOblivion" },
        observer: { controller: "friendly", characterName: "Death" },
        effects: [
          {
            type: "banish",
            target: {
              type: "card",
              controller: "friendly",
              zones: ["clash"],
              exactNames: ["Ally"],
            },
          },
        ],
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [body, lost, send, observer],
    playerOne: { contender: death, clash: [lost, body, observer], hand: [send], deck: [filler] },
  });
  const id = g.playerOne.at(body, "clash").instanceId;
  g.playerOne.play(send, lost);
  settle(g);
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal" || !c.triggerOrder) throw Error("Expected trigger order");
  const exilerId = g.playerOne.at(observer, "clash").instanceId;
  const first = c.triggerOrder.batch.find((t) => t.sourceId === exilerId)!;
  const second = c.triggerOrder.batch.find((t) => t.sourceId !== exilerId)!;
  g.run({
    type: "resolveChoice",
    playerId: c.playerId,
    choiceId: c.id,
    orderedIds: [first.id, second.id],
  });
  expect(g.state.pendingChoices[0]).toMatchObject({
    kind: "target",
    triggerTarget: expect.any(Object),
  });
  answer(g, id);
  expect(g.state.cards[id].zone).toBe("banished");
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  answer(saved, "yes");
  expect(saved.playerOne.handCount()).toBe(0);
  expect(saved.playerOne.ready(death)).toBe(false);
  expect(saved.state.pendingChoices).toHaveLength(0);
});
it.each(["opponent-turn", "before-damage"])(
  "Chaos Bringer rejects recovery at %s before consuming once-per-turn use",
  (when) => {
    const g = Spec.fromFixture({
      definitions: [body],
      playerOne: { contender: death, health: 10, clash: [body], oblivion: [body], deck: [filler] },
      playerTwo: { deck: [filler] },
    });
    if (when === "opponent-turn") {
      g.playerOne.endTurn();
      g.playerTwo.turn("skip");
    } else {
      g.playerOne.attack(body, g.playerTwo.contender());
      g.playerTwo.pass();
      g.playerTwo.pass();
      g.playerOne.pass();
      g.playerTwo.pass();
      expect(g.state.clash?.step).toBe("beforeDamage");
    }
    const before = structuredClone(g.state);
    expect(g.playerOne.activateFail(death, 2, g.playerOne.at(body, "oblivion"))).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it("recovery cannot put a prohibited Clash into play and does not schedule its banish", () => {
  const barred: AcClashCard = { ...body, id: "chaos-audit-barred", cannotPutIntoPlay: true };
  const g = Spec.fromFixture({
    definitions: [barred],
    playerOne: { contender: death, health: 10, oblivion: [barred] },
  });
  g.playerOne.activate(death, 2, g.playerOne.at(barred, "oblivion"));
  expect(g.playerOne.zone(barred)).toBe("oblivion");
  expect(g.state.endOfTurnBanishes).toHaveLength(0);
});
it("Chaos Bringer's recovery use survives a save and resets on its next turn", () => {
  const g = Spec.fromFixture({
    definitions: [body],
    playerOne: { contender: death, health: 10, oblivion: [body, body], deck: [filler, filler] },
    playerTwo: { deck: [filler, filler] },
  });
  const ids = g.playerOne.instances(body).map((c) => c.instanceId);
  g.playerOne.activate(death, 2, g.state.cards[ids[1]]);
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  const before = structuredClone(saved.state);
  expect(saved.playerOne.activateFail(death, 2, saved.state.cards[ids[0]])).toContain(
    "already been activated",
  );
  expect(saved.state).toEqual(before);
  saved.playerOne.endTurn();
  expect(saved.state.cards[ids[1]].zone).toBe("banished");
  saved.playerTwo.turn("skip");
  saved.playerTwo.endTurn();
  saved.playerOne.turn("skip");
  saved.playerOne.activate(death, 2, saved.state.cards[ids[0]]);
  expect(saved.state.cards[ids[0]].zone).toBe("clash");
});
it("Chaos Bringer rejects an opposing Oblivion target atomically", () => {
  const g = Spec.fromFixture({
    definitions: [body],
    playerOne: { contender: death, health: 10 },
    playerTwo: { oblivion: [body] },
  });
  const before = structuredClone(g.state);
  expect(g.playerOne.activateFail(death, 2, g.playerTwo.at(body, "oblivion"))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Chaos Bringer's recovery respects Exclusive without scheduling a banish for the failed entry", () => {
  const exclusive: AcClashCard = { ...body, id: "chaos-audit-exclusive", keywords: ["exclusive"] };
  const g = Spec.fromFixture({
    definitions: [exclusive],
    playerOne: { contender: death, health: 10, clash: [exclusive], oblivion: [exclusive] },
  });
  const old = g.playerOne.at(exclusive, "clash"),
    target = g.playerOne.at(exclusive, "oblivion");
  g.playerOne.activate(death, 2, target);
  expect(g.zone(old)).toBe("clash");
  expect(g.zone(target)).toBe("oblivion");
  expect(g.state.endOfTurnBanishes).toHaveLength(0);
});
