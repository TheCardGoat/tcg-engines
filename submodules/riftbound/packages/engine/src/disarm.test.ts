import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, keyword, might } from "./index.ts";
import type { Location, PlayerFixture, PlayerId } from "./index.ts";
const peddler = "rad-054-167",
  sentry = "rad-055-167",
  disposal = "rad-093-167",
  siren = "rad-097-167";
const enemy = "ogn-219-298",
  small = "ogn-044-298",
  flash = "ogs-011-024",
  ride = "ogn-173-298",
  ready = "rad-010-167",
  hexplate = "sfd-073-221";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(
  p1: PlayerFixture,
  p2: PlayerFixture = { board: [{ cardId: enemy, location: "battlefield:0" }] },
) {
  const resourceBoard = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 6 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resourceBoard(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resourceBoard(), ...(p2.board ?? [])] },
    },
    ["ogn-297-298", "ogn-297-298"],
  );
}
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = game.state;
    if (s.prompt?.type === "orderTriggers")
      game.act(s.prompt.player, { type: "orderTriggers", ids: s.prompt.ids });
    else if (s.prompt || !s.chain.length) return;
    else game.pass();
  }
  throw new Error("Unsettled chain");
}
function start(
  game: RiftboundTestEngine,
  card: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
  destinations?: Location[],
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(card).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.act(player, { type: "play", card: game.id(player, card, "hand"), targets, destinations });
}
function cast(
  game: RiftboundTestEngine,
  card: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
  destinations?: Location[],
) {
  start(game, card, targets, player, destinations);
  settle(game);
}
function attack(game: RiftboundTestEngine, card: string, destination: Location = "battlefield:0") {
  game.act("p1", { type: "move", cards: [game.id("p1", card, "board")], destination });
}
function choose(game: RiftboundTestEngine, id: string) {
  game.act("p1", { type: "chooseTargets", targets: [[id]] });
}
function strength(game: RiftboundTestEngine, id: string) {
  return might(game.state, game.state.cards[id]);
}
function finishCombat(game: RiftboundTestEngine) {
  for (let i = 0; i < 50 && game.state.showdown; i++) {
    const s = game.state;
    if (s.prompt?.type === "damage")
      game.act(s.prompt.player, { type: "assignDamage", order: s.prompt.targets });
    else if (s.prompt) throw new Error(`Unexpected ${s.prompt.type}`);
    else game.pass();
  }
  expect(game.state.showdown).toBeUndefined();
}
// Core 831 and the Radiance patch: a single attack trigger sums all Disarm values.
// https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf
// https://playriftbound.com/en-us/news/announcements/core-rules-radiance-patch-notes-effective-october-16-2026/
describe("Disarm", () => {
  it.each([
    { card: peddler, reduction: 1 },
    { card: disposal, reduction: 2 },
  ])(
    "$card targets one enemy here and reduces Might by $reduction only on resolution",
    ({ card, reduction }) => {
      const game = setup(
        { board: [{ cardId: card }, { cardId: small }] },
        {
          board: [
            { cardId: enemy, location: "battlefield:0" },
            { cardId: small, location: "battlefield:1" },
          ],
        },
      );
      const target = game.id("p2", enemy),
        before = strength(game, target);
      attack(game, card);
      expect(game.state.prompt).toMatchObject({
        type: "targets",
        player: "p1",
        candidates: [[target]],
        trigger: { abilityId: "disarm" },
      });
      for (const id of [game.id("p1", small), game.id("p2", small)])
        expect(game.attempt("p1", { type: "chooseTargets", targets: [[id]] }).ok).toBe(false);
      expect(
        game.attempt("p1", { type: "chooseTargets", targets: [[target]], payCost: false }).ok,
      ).toBe(false);
      choose(game, target);
      expect(game.state.chain).toHaveLength(1);
      expect(strength(game, target)).toBe(before);
      settle(game);
      expect(strength(game, target)).toBe(before - reduction);
      expect(game.state.cards[target].damage).toBe(0);
    },
  );
  it.each([1, 2, 3])(
    "%s Clanging Sentries create one summed Disarm trigger per attacking Mech",
    (count) => {
      const game = setup({ board: Array.from({ length: count }, () => ({ cardId: sentry })) });
      const source = game.ids("p1", sentry)[0],
        target = game.id("p2", enemy),
        before = strength(game, target);
      expect(keyword(game.state, game.state.cards[source], "disarm")).toBe(count);
      game.act("p1", { type: "move", cards: [source], destination: "battlefield:0" });
      expect(game.state.prompt?.type).toBe("targets");
      choose(game, target);
      expect(game.state.chain).toHaveLength(1);
      settle(game);
      expect(strength(game, target)).toBe(Math.max(0, before - count));
      expect(game.state.prompt).toBeUndefined();
    },
  );
  it("Sentry grants Disarm to friendly Mech tokens but not enemies or non-Mechs", () => {
    const game = setup(
      { board: [{ cardId: sentry }, { cardId: "token:mech" }, { cardId: small }] },
      { board: [{ cardId: "token:mech", location: "battlefield:0" }] },
    );
    expect(keyword(game.state, game.state.cards[game.id("p1", "token:mech")], "disarm")).toBe(1);
    expect(keyword(game.state, game.state.cards[game.id("p1", small)], "disarm")).toBe(0);
    expect(keyword(game.state, game.state.cards[game.id("p2", "token:mech")], "disarm")).toBe(0);
    attack(game, "token:mech");
    const target = game.id("p2", "token:mech");
    choose(game, target);
    settle(game);
    expect(strength(game, target)).toBe(2);
  });
  it("printed Disarm and two Sentry grants sum after Hexplate makes the unit a Mech", () => {
    const game = setup({
      board: [{ cardId: peddler }, { cardId: sentry }, { cardId: sentry }, { cardId: hexplate }],
    });
    const source = game.id("p1", peddler),
      target = game.id("p2", enemy),
      before = strength(game, target);
    game.power("p1", runes.mind);
    game.act("p1", {
      type: "activate",
      card: game.id("p1", hexplate),
      ability: 0,
      targets: [[source]],
    });
    settle(game);
    expect(keyword(game.state, game.state.cards[source], "disarm")).toBe(3);
    attack(game, peddler);
    choose(game, target);
    expect(game.state.chain).toHaveLength(1);
    settle(game);
    expect(strength(game, target)).toBe(Math.max(0, before - 3));
  });
  it("does not trigger when defending", () => {
    const game = setup(
      { board: [{ cardId: enemy }] },
      { board: [{ cardId: peddler, location: "battlefield:0" }] },
    );
    attack(game, enemy);
    expect(game.state.showdown?.combat).toBe(true);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });
  it("moving into an empty battlefield does not supply an enemy Disarm target", () => {
    const game = setup({ board: [{ cardId: peddler }] }, {});
    attack(game, peddler);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });
  it.each([false, true])("Disarm pays Deflect or declines the trigger: pay=%s", (pay) => {
    const game = setup(
      { board: [{ cardId: peddler }] },
      { board: [{ cardId: "rad-113-167", location: "battlefield:0" }] },
    );
    const target = game.id("p2", "rad-113-167"),
      before = strength(game, target);
    attack(game, peddler);
    if (pay) game.power("p1", runes.calm);
    game.act("p1", { type: "chooseTargets", targets: [[target]], payCost: pay });
    settle(game);
    expect(strength(game, target)).toBe(before - (pay ? 1 : 0));
  });
  it("the chosen enemy leaving its battlefield makes Disarm mistarget", () => {
    const game = setup(
      { board: [{ cardId: peddler }] },
      { hand: [flash], board: [{ cardId: enemy, location: "battlefield:0" }] },
    );
    const target = game.id("p2", enemy),
      before = strength(game, target);
    attack(game, peddler);
    choose(game, target);
    cast(game, flash, [[target]], "p2");
    expect(game.state.cards[target].location).toBe("p2:base");
    expect(strength(game, target)).toBe(before);
  });
  it("an undamaged unit at zero Might survives, and the reduction expires at turn end", () => {
    const game = setup(
      { hand: [flash], board: [{ cardId: disposal }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const target = game.id("p2", small);
    attack(game, disposal);
    choose(game, target);
    settle(game);
    expect(strength(game, target)).toBe(0);
    expect(game.state.cards[target].zone).toBe("board");
    cast(game, flash, [[game.id("p1", disposal)]]);
    finishCombat(game);
    expect(strength(game, target)).toBe(0);
    game.act("p1", { type: "endTurn" });
    settle(game);
    expect(strength(game, target)).toBe(2);
  });
  it("a reduction can make existing damage lethal before combat damage", () => {
    const game = setup(
      { board: [{ cardId: peddler }] },
      { board: [{ cardId: small, location: "battlefield:0", damage: 1 }] },
    );
    const target = game.id("p2", small);
    attack(game, peddler);
    choose(game, target);
    settle(game);
    expect(game.state.cards[target].zone).toBe("trash");
    expect(game.state.events.some((e) => e.type === "combatDamage")).toBe(false);
  });
  it("leaving and rejoining the same combat does not trigger Disarm again", () => {
    const game = setup({ hand: [flash, ride], board: [{ cardId: peddler }, { cardId: small }] });
    const source = game.id("p1", peddler),
      target = game.id("p2", enemy);
    game.act("p1", {
      type: "move",
      cards: [source, game.id("p1", small)],
      destination: "battlefield:0",
    });
    choose(game, target);
    settle(game);
    const reduced = strength(game, target);
    cast(game, flash, [[source]]);
    expect(game.state.showdown?.combat).toBe(true);
    cast(game, ride, [[source]], "p1", ["battlefield:0"]);
    expect(game.state.cards[source].location).toBe("battlefield:0");
    expect(game.state.chain).toHaveLength(0);
    expect(game.state.prompt).toBeUndefined();
    expect(strength(game, target)).toBe(reduced);
  });
  it("Disarm triggers again in the next combat of the same turn", () => {
    const game = setup(
      { hand: [ready], board: [{ cardId: siren, buff: 2 }] },
      {
        board: [
          { cardId: small, location: "battlefield:0" },
          { cardId: small, location: "battlefield:1" },
        ],
      },
    );
    const [first, second] = game.ids("p2", small);
    attack(game, siren);
    choose(game, first);
    settle(game);
    finishCombat(game);
    expect(game.state.cards[first].zone).toBe("trash");
    cast(game, ready, [[game.id("p1", siren)]]);
    attack(game, siren, "battlefield:1");
    expect(game.state.prompt).toMatchObject({ type: "targets", candidates: [[second]] });
    choose(game, second);
    settle(game);
    expect(strength(game, second)).toBe(1);
  });
  it("serializes the pending summed trigger without losing its target or value", () => {
    const game = setup({ board: [{ cardId: disposal }] });
    const target = game.id("p2", enemy),
      before = strength(game, target);
    attack(game, disposal);
    const action = { type: "chooseTargets" as const, targets: [[target]] };
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    expect(result.ok).toBe(true);
    game.act("p1", action);
    expect(result.state).toEqual(game.state);
    settle(game);
    expect(strength(game, target)).toBe(before - 2);
  });
  it.each(["none", "gear", "base", "battlefield", "token"] as const)(
    "Disposal Expert enters ready only with no other units: %s",
    (other) => {
      const game = setup({
        hand: [disposal],
        board:
          other === "none"
            ? []
            : [
                {
                  cardId: other === "gear" ? hexplate : other === "token" ? "token:mech" : small,
                  location: other === "battlefield" ? "battlefield:1" : "p1:base",
                },
              ],
      });
      cast(game, disposal);
      expect(game.state.cards[game.id("p1", disposal)].ready).toBe(
        other === "none" || other === "gear",
      );
    },
  );
});
