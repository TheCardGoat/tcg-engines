import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, might, applyAction } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const fiora = "sfd-180-221",
  unit = "ogn-219-298",
  frigid = "sfd-066-221",
  discipline = "ogn-058-298",
  flurry = "ogn-133-298",
  backOff = "unl-042-219";
const runes = [
  "ogn-007-298",
  "ogn-042-298",
  "ogn-089-298",
  "ogn-126-298",
  "ogn-166-298",
  "ogn-214-298",
];
function setup(
  player: PlayerId,
  own: PlayerFixture = {},
  enemy: PlayerFixture = {},
  fields = ["ogn-278-298", "ogn-278-298"],
) {
  const opponent = player === "p1" ? "p2" : "p1",
    resources = () => runes.flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
  const g = new RiftboundTestEngine(
    {
      [player]: { ...own, board: [...resources(), ...(own.board ?? [])] },
      [opponent]: { ...enemy, board: [...resources(), ...(enemy.board ?? [])] },
    },
    fields,
  );
  if (player === "p2") g.act("p1", { type: "endTurn" });
  return g;
}
function settle(g: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = g.state;
    if (s.prompt?.type === "orderTriggers")
      g.act(s.prompt.player, { type: "orderTriggers", ids: s.prompt.ids });
    else if (s.prompt || !s.chain.length) return;
    else g.pass();
  }
  throw new Error("Unsettled");
}
function fund(g: RiftboundTestEngine, p: PlayerId, card: string) {
  const c = getGameplayCard(card).cost;
  g.energy(p, c.energy);
  if (c.power)
    g.power(p, runes.find((id) => getGameplayCard(id).domains.includes(c.domains[0]))!, c.power);
}
function cast(g: RiftboundTestEngine, p: PlayerId, card: string, targets: string[][] = []) {
  if (g.state.priority !== p) g.pass();
  fund(g, p, card);
  g.act(p, { type: "play", card: g.id(p, card, "hand"), targets });
}
function expirationTrigger(player: PlayerId, response: string, extraHand: string[] = []) {
  const g = setup(player, {
    hand: [frigid, response, ...extraHand],
    board: [
      { cardId: fiora, location: "battlefield:0" },
      { cardId: unit, buff: 1 },
    ],
  });
  if (response === backOff) {
    g.power(player, runes[0]);
    g.act(player, { type: "hide", card: g.id(player, backOff, "hand"), location: "battlefield:0" });
    g.act(player, { type: "endTurn" });
    g.act(player === "p1" ? "p2" : "p1", { type: "endTurn" });
    settle(g);
  }
  const target = g.id(player, unit, "board");
  g.act(player, { type: "move", cards: [target], destination: "battlefield:0" });
  cast(g, player, frigid, [[target]]);
  settle(g);
  expect(might(g.state, g.state.cards[target])).toBe(3);
  g.act(player, { type: "endTurn" });
  expect(g.state).toMatchObject({
    phase: "end",
    turnPlayer: player,
    prompt: { type: "targets", player },
  });
  expect(might(g.state, g.state.cards[target])).toBe(5);
  return { g, target };
}
describe("Core 317.2: expiration repeats after FEPR", () => {
  for (const player of ["p1", "p2"] as const)
    for (const response of [discipline, flurry, backOff])
      it(`${player}'s ${response} reaction during expiration does not persist into the next turn`, () => {
        const { g, target } = expirationTrigger(player, response);
        g.power(player, runes[5]);
        g.act(player, { type: "chooseTargets", targets: [] });
        if (response === backOff)
          g.act(player, {
            type: "play",
            card: g.id(player, backOff, "hidden"),
            targets: [[target]],
          });
        else cast(g, player, response, response === flurry ? [] : [[target]]);
        settle(g);
        expect(g.state.turnPlayer).toBe(player === "p1" ? "p2" : "p1");
        expect(g.state.phase).toBe("main");
        expect(g.state.cards[target]).toMatchObject({
          damage: 0,
          stunned: false,
          buff: 1,
          ready: true,
        });
        expect(might(g.state, g.state.cards[target])).toBe(5);
        expect(g.state.cards[g.id(player, fiora, "board")].damage).toBe(0);
      });
  for (const player of ["p1", "p2"] as const)
    it(`${player} can decline an expiration trigger and finish the turn without looping indefinitely`, () => {
      const { g, target } = expirationTrigger(player, discipline);
      g.act(player, { type: "chooseTargets", targets: [], payCost: false });
      settle(g);
      expect(g.state.phase).toBe("main");
      expect(g.state.turnPlayer).not.toBe(player);
      expect(might(g.state, g.state.cards[target])).toBe(5);
      expect(g.state.cards[target].ready).toBe(false);
    });
});

describe("expiration continuation and repeated tasks", () => {
  for (const player of ["p1", "p2"] as const) {
    it(`${player} can create another Mighty trigger in a second expiration pass`, () => {
      const { g, target } = expirationTrigger(player, frigid);
      g.power(player, runes[5]);
      g.act(player, { type: "chooseTargets", targets: [] });
      cast(g, player, frigid, [[target]]);
      settle(g);
      expect(g.state).toMatchObject({
        phase: "end",
        turnPlayer: player,
        prompt: { type: "targets", player },
      });
      expect(
        g.state.events.filter((e) => e.type === "becameMighty" && e.card === target),
      ).toHaveLength(2);
      expect(might(g.state, g.state.cards[target])).toBe(5);
      g.act(player, { type: "chooseTargets", targets: [], payCost: false });
      settle(g);
      expect(g.state.phase).toBe("main");
      expect(g.state.turnPlayer).not.toBe(player);
      expect(g.state.expiration).toBeUndefined();
    });
    it(`${player}'s pending expiration trigger resumes from JSON without another Mighty event`, () => {
      const { g, target } = expirationTrigger(player, discipline);
      const action = { type: "chooseTargets" as const, targets: [], payCost: false };
      const saved = applyAction(JSON.parse(JSON.stringify(g.state)), player, action);
      g.act(player, action);
      expect(saved.ok).toBe(true);
      if (saved.ok)
        expect(JSON.parse(JSON.stringify(saved.state))).toEqual(
          JSON.parse(JSON.stringify(g.state)),
        );
      expect(
        g.state.events.filter((e) => e.type === "becameMighty" && e.card === target),
      ).toHaveLength(1);
    });
    it(`${player}'s response damage is healed before its sustaining response bonus expires`, () => {
      const { g, target } = expirationTrigger(player, discipline, Array<string>(6).fill(flurry));
      g.power(player, runes[5]);
      g.act(player, { type: "chooseTargets", targets: [] });
      cast(g, player, discipline, [[target]]);
      g.pass();
      g.pass();
      expect(might(g.state, g.state.cards[target])).toBe(7);
      for (let i = 0; i < 6; i++) cast(g, player, flurry);
      for (let i = 0; i < 12; i++) g.pass();
      expect(g.state.cards[target]).toMatchObject({ zone: "board", damage: 6 });
      expect(might(g.state, g.state.cards[target])).toBe(7);
      expect(g.ids(player, fiora, "board")).toHaveLength(0);
      settle(g);
      expect(g.state.cards[target]).toMatchObject({ zone: "board", damage: 0 });
      expect(might(g.state, g.state.cards[target])).toBe(5);
      expect(g.state.phase).toBe("main");
      expect(g.state.turnPlayer).not.toBe(player);
    });
  }
  it("repeating expiration does not repeat Sona's earlier Ending Step", () => {
    const sona = "ogn-073-298",
      g = setup("p1", {
        hand: [frigid, discipline],
        board: [
          { cardId: fiora, location: "battlefield:0" },
          { cardId: unit, buff: 1 },
          { cardId: sona, location: "battlefield:1" },
        ],
      });
    const target = g.id("p1", unit, "board");
    g.act("p1", { type: "move", cards: [target], destination: "battlefield:0" });
    cast(g, "p1", frigid, [[target]]);
    settle(g);
    g.act("p1", { type: "endTurn" });
    expect(g.state.prompt).toMatchObject({
      type: "targets",
      trigger: { source: { cardId: sona } },
    });
    expect(g.state.expiration).toBeUndefined();
    g.act("p1", { type: "chooseTargets", targets: [[]] });
    settle(g);
    expect(g.state.prompt).toMatchObject({
      type: "targets",
      trigger: { source: { cardId: fiora } },
    });
    g.power("p1", runes[5]);
    g.act("p1", { type: "chooseTargets", targets: [] });
    cast(g, "p1", discipline, [[target]]);
    settle(g);
    expect(g.state.phase).toBe("main");
    expect(g.state.turnPlayer).toBe("p2");
    expect(g.state.prompt).toBeUndefined();
    expect(might(g.state, g.state.cards[target])).toBe(5);
  });
});

// Core 359.3.e.16: once the Ending Step has begun, delayed abilities for that
// step cannot be created. Sona supplies a real response window in that phase.
describe("delayed abilities whose end-of-this-turn window already passed", () => {
  for (const player of ["p1", "p2"] as const) {
    it(`${player} conquering Targon's Peak during the Ending Phase creates no future ready trigger`, () => {
      const sona = "ogn-073-298",
        thrill = "unl-184-219";
      const g = setup(
        player,
        {
          hand: [thrill],
          board: [{ cardId: sona, location: "battlefield:0" }, { cardId: unit }],
          runeDeck: [runes[3]],
        },
        {},
        ["ogn-278-298", "ogn-289-298"],
      );
      const target = g.id(player, unit, "board");
      g.act(player, { type: "endTurn" });
      expect(g.state.prompt).toMatchObject({
        type: "targets",
        player,
        trigger: { source: { cardId: sona } },
      });
      g.act(player, { type: "chooseTargets", targets: [[]] });
      cast(g, player, thrill, [[target]]);
      settle(g);
      expect(g.state.prompt).toMatchObject({ type: "finalizePlay", player });
      g.act(player, { type: "play", card: target, location: "battlefield:1" });
      settle(g);
      expect(g.state.showdown).toMatchObject({ location: "battlefield:1", combat: false });
      g.pass();
      g.pass();
      settle(g);
      expect(g.state.battlefields[1].controller).toBe(player);
      expect(g.state.delayedTriggers ?? []).toEqual([]);
      expect(g.state.phase).toBe("main");
      expect(g.state.turnPlayer).not.toBe(player);
      expect(g.state.prompt).toBeUndefined();
    });
    it(`${player}'s Hidden Hostile Takeover during the Ending Phase retains control on later turns`, () => {
      const sona = "ogn-073-298",
        takeover = "sfd-202-221",
        rengar = "unl-120-219";
      const opponent = player === "p1" ? "p2" : "p1";
      const g = setup(
        player,
        {
          hand: [takeover],
          board: [
            { cardId: unit, location: "battlefield:0" },
            { cardId: sona, location: "battlefield:1" },
          ],
        },
        { hand: [rengar] },
      );
      g.power(player, runes[4]);
      g.act(player, {
        type: "hide",
        card: g.id(player, takeover, "hand"),
        location: "battlefield:0",
      });
      g.act(player, { type: "endTurn" });
      g.act(player, { type: "chooseTargets", targets: [[]] });
      settle(g);
      g.act(opponent, { type: "endTurn" });
      settle(g);
      g.act(player, { type: "endTurn" });
      g.act(player, { type: "chooseTargets", targets: [[]] });
      g.pass();
      fund(g, opponent, rengar);
      const target = g.id(opponent, rengar, "hand");
      g.act(opponent, { type: "play", card: target, location: "battlefield:0" });
      g.act(player, { type: "play", card: g.id(player, takeover, "hidden"), targets: [[target]] });
      settle(g);
      expect(g.state.cards[target]).toMatchObject({
        controller: player,
        owner: opponent,
        zone: "board",
        location: "battlefield:0",
      });
      expect(g.state.delayedTriggers ?? []).toEqual([]);
      expect(g.state.phase).toBe("main");
      expect(g.state.turnPlayer).toBe(opponent);
      g.act(opponent, { type: "endTurn" });
      settle(g);
      g.act(player, { type: "endTurn" });
      g.act(player, { type: "chooseTargets", targets: [[]] });
      settle(g);
      expect(g.state.cards[target]).toMatchObject({
        controller: player,
        owner: opponent,
        zone: "board",
        location: "battlefield:0",
      });
      expect(g.state.events.filter((e) => e.type === "recalled" && e.card === target)).toEqual([]);
    });
  }
});
