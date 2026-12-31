import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, might, projectGame, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";

const herd = "rad-081-167",
  caress = "rad-154-167",
  technique = "rad-010-167",
  cub = "ogn-135-298",
  retreat = "ogn-104-298",
  wall = "ogn-064-298",
  unit = "ogn-219-298",
  mech = "ogn-088-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-297-298", "ogn-297-298"],
  );
}
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const state = game.state;
    if (state.prompt?.type === "orderTriggers")
      game.act(state.prompt.player, { type: "orderTriggers", ids: state.prompt.ids });
    else if (state.prompt || !state.chain.length) return;
    else game.pass();
  }
  throw new Error("Chain did not settle");
}
function play(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.act(player, { type: "play", card: game.id(player, cardId, "hand"), targets });
}
function hideForLater(game: RiftboundTestEngine, cardId: string) {
  game.power("p1", runes.fury);
  game.act("p1", { type: "hide", card: game.id("p1", cardId, "hand"), location: "battlefield:0" });
  game.act("p1", { type: "endTurn" });
  game.act("p2", { type: "endTurn" });
}

// Official corrected text, October 9, 2026:
// https://playriftbound.com/en-us/news/announcements/radiance-errata-updates/
describe("Elnuk Herd's corrected friendly-unit target", () => {
  it("can give itself +3 Might without another friendly unit, and keeps hand-played Herd on board", () => {
    const game = setup({ hand: [herd] });
    const id = game.id("p1", herd, "hand");
    play(game, herd);
    expect(game.state.prompt).toMatchObject({ type: "targets", candidates: [[id]] });
    game.act("p1", { type: "chooseTargets", targets: [[id]] });
    settle(game);
    expect(game.state.cards[id].zone).toBe("board");
    expect(might(game.state, game.state.cards[id])).toBe(8);
    game.act("p1", { type: "endTurn" });
    expect(might(game.state, game.state.cards[id])).toBe(5);
  });

  it.each([true, false])(
    "recycles a facedown Herd after granting Might (self target: %s)",
    (self) => {
      const game = setup({
        hand: [herd],
        board: [{ cardId: unit, location: "battlefield:0" }, { cardId: mech }],
      });
      const id = game.id("p1", herd, "hand"),
        ally = game.id("p1", unit, "board");
      hideForLater(game, herd);
      game.act("p1", { type: "play", card: id });
      expect(game.state.cards[id].zone).toBe("board");
      // Hidden restricts the play effect to its destination, but permits Herd itself.
      expect(game.state.prompt).toMatchObject({ type: "targets", candidates: [[id, ally]] });
      expect(
        game.attempt("p1", { type: "chooseTargets", targets: [[game.id("p1", mech, "board")]] }).ok,
      ).toBe(false);
      game.act("p1", { type: "chooseTargets", targets: [[self ? id : ally]] });
      settle(game);
      expect(game.state.cards[id].zone).toBe("deck");
      expect(game.state.players.p1.deck).toContain(id);
      expect(might(game.state, game.state.cards[ally])).toBe(self ? 4 : 7);
      expect(
        game.state.events.filter((event) => event.type === "recycled" && event.card === id),
      ).toHaveLength(1);
    },
  );

  it("still recycles a facedown Herd when its chosen ally leaves before resolution", () => {
    const game = setup({
      hand: [herd, retreat],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    const id = game.id("p1", herd, "hand"),
      ally = game.id("p1", unit, "board");
    hideForLater(game, herd);
    game.act("p1", { type: "play", card: id });
    game.act("p1", { type: "chooseTargets", targets: [[ally]] });
    play(game, retreat, [[ally]]);
    settle(game);
    expect(game.state.cards[ally].zone).toBe("hand");
    expect(game.state.cards[id].zone).toBe("deck");
  });
});

describe("Last Caress's next-unit permission", () => {
  it("lets the next unit enter an enemy battlefield and buffs it through a separate trigger", () => {
    const game = setup(
      { hand: [caress, unit] },
      {
        board: [{ cardId: mech, location: "battlefield:0" }],
      },
    );
    play(game, caress);
    settle(game);
    const id = game.id("p1", unit, "hand");
    game.energy("p1", 4);
    game.act("p1", { type: "play", card: id, location: "battlefield:0" });
    expect(game.state.cards[id]).toMatchObject({
      location: "battlefield:0",
      buff: 0,
      ready: false,
    });
    expect(game.state.chain).toHaveLength(1);
    settle(game);
    expect(game.state.cards[id].buff).toBe(1);
    expect(game.state.showdown).toMatchObject({ attacker: "p1", defender: "p2" });
  });

  it("redirects a facedown unit to a different battlefield with zero base cost and survives serialization", () => {
    const game = setup(
      { hand: [caress, cub], board: [{ cardId: unit, location: "battlefield:0" }] },
      {
        board: [{ cardId: mech, location: "battlefield:1" }],
      },
    );
    const id = game.id("p1", cub, "hand");
    hideForLater(game, cub);
    play(game, caress);
    settle(game);
    const action = { type: "play" as const, card: id, location: "battlefield:1" as const };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    expect(game.attempt("p1", { ...action, location: "p1:base" }).ok).toBe(false);
    const before = game.state;
    game.act("p1", action);
    expect(
      JSON.parse(JSON.stringify(applyAction(JSON.parse(JSON.stringify(before)), "p1", action))),
    ).toEqual(JSON.parse(JSON.stringify({ ok: true, state: game.state })));
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.cards[id]).toMatchObject({
      zone: "board",
      location: "battlefield:1",
      ready: false,
    });
    expect(projectGame(game.state, "p2").hidden).toHaveLength(0);
    settle(game);
    expect(game.state.cards[id].buff).toBe(1);
  });

  it("uses the redirected destination for a facedown Herd's play-effect targets", () => {
    const game = setup({
      hand: [caress, herd],
      board: [
        { cardId: unit, location: "battlefield:0" },
        { cardId: mech, location: "battlefield:1" },
      ],
    });
    const id = game.id("p1", herd, "hand"),
      oldAlly = game.id("p1", unit, "board"),
      newAlly = game.id("p1", mech, "board");
    hideForLater(game, herd);
    play(game, caress);
    settle(game);
    game.act("p1", { type: "play", card: id, location: "battlefield:1" });
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "targets" });
    expect(game.attempt("p1", { type: "chooseTargets", targets: [[oldAlly]] }).ok).toBe(false);
    game.act("p1", { type: "chooseTargets", targets: [[newAlly]] });
    settle(game);
    expect(might(game.state, game.state.cards[newAlly])).toBe(11);
    expect(game.state.cards[id].zone).toBe("deck");
    expect(game.state.cards[oldAlly].buff).toBe(0);
  });

  it("is consumed by the next unit even at base, while failed plays and intervening spells preserve it", () => {
    const game = setup(
      { hand: [caress, unit, unit, "ogn-083-298"] },
      {
        board: [{ cardId: mech, location: "battlefield:0" }],
      },
    );
    play(game, caress);
    settle(game);
    const [first, second] = game.ids("p1", unit, "hand");
    const before = game.state;
    expect(game.attempt("p1", { type: "play", card: first, location: "battlefield:0" }).ok).toBe(
      false,
    );
    expect(game.state).toEqual(before);
    play(game, "ogn-083-298");
    settle(game);
    game.energy("p1", 4);
    game.act("p1", { type: "play", card: first });
    settle(game);
    expect(game.state.cards[first]).toMatchObject({ location: "p1:base", buff: 1 });
    game.energy("p1", 4);
    expect(game.attempt("p1", { type: "play", card: second, location: "battlefield:0" }).ok).toBe(
      false,
    );
    game.act("p1", { type: "play", card: second });
    settle(game);
    expect(game.state.cards[second].buff).toBe(0);
  });

  it("expires unused permission and buff trigger at turn end", () => {
    const game = setup(
      { hand: [caress, unit] },
      {
        board: [{ cardId: mech, location: "battlefield:0" }],
      },
    );
    play(game, caress);
    settle(game);
    game.act("p1", { type: "endTurn" });
    game.act("p2", { type: "endTurn" });
    const id = game.id("p1", unit, "hand");
    game.energy("p1", 4);
    expect(game.attempt("p1", { type: "play", card: id, location: "battlefield:0" }).ok).toBe(
      false,
    );
    game.act("p1", { type: "play", card: id });
    settle(game);
    expect(game.state.cards[id].buff).toBe(0);
  });

  it("also applies to an effect-played token and is consumed by that token", () => {
    const game = setup({ hand: [caress, "ogn-094-298", unit] });
    play(game, caress);
    settle(game);
    play(game, "ogn-094-298");
    settle(game);
    expect(game.state.prompt).toMatchObject({
      type: "token",
      locations: expect.arrayContaining(["battlefield:0"]),
    });
    game.act("p1", { type: "chooseLocation", location: "p1:base" });
    settle(game);
    const sprite = game.id("p1", "ogn-274-298", "board");
    expect(game.state.cards[sprite]).toMatchObject({ ready: true, buff: 1 });
    const id = game.id("p1", unit, "hand");
    game.energy("p1", 4);
    expect(game.attempt("p1", { type: "play", card: id, location: "battlefield:0" }).ok).toBe(
      false,
    );
    game.act("p1", { type: "play", card: id });
    expect(game.state.cards[id].buff).toBe(0);
  });

  it("never grants permission or a buff when Last Caress is countered", () => {
    const game = setup({ hand: [caress, unit] }, { hand: [wall] });
    const spell = game.id("p1", caress, "hand");
    play(game, caress);
    game.pass();
    play(game, wall, [[spell]], "p2");
    settle(game);
    const id = game.id("p1", unit, "hand");
    game.energy("p1", 4);
    expect(game.attempt("p1", { type: "play", card: id, location: "battlefield:0" }).ok).toBe(
      false,
    );
    game.act("p1", { type: "play", card: id });
    expect(game.state.cards[id].buff).toBe(0);
  });

  it("does not override Warden's battlefield restriction or give a normal unit Reaction timing", () => {
    const game = setup(
      { hand: [caress, unit, "ogn-083-298"] },
      {
        board: [{ cardId: "ogn-070-298", location: "battlefield:1" }],
      },
    );
    play(game, caress);
    settle(game);
    const id = game.id("p1", unit, "hand");
    game.energy("p1", 4);
    expect(game.attempt("p1", { type: "play", card: id, location: "battlefield:0" }).ok).toBe(
      false,
    );
    play(game, "ogn-083-298");
    expect(game.attempt("p1", { type: "play", card: id }).ok).toBe(false);
    settle(game);
    game.act("p1", { type: "play", card: id });
    settle(game);
    expect(game.state.cards[id].buff).toBe(1);
  });
});

describe("Forbidden Technique's then-banish replacement", () => {
  // Core 391.3.a: https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf
  it("replays from trash for one Energy and two Fury, then banishes only after resolving", () => {
    const game = setup({ hand: [mech], trash: [technique] });
    const spell = game.id("p1", technique, "trash"),
      target = game.id("p1", mech, "hand");
    play(game, mech);
    game.act("p1", { type: "chooseTargets", targets: [], payCost: true });
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", pending: { card: spell } });
    game.energy("p1", 1);
    game.power("p1", runes.fury, 2);
    expect(projectGame(game.state, "p2").pendingPlays[0]).toMatchObject({
      banishAfter: true,
      cost: { energy: 1, power: 2, domains: ["fury"] },
    });
    game.act("p1", { type: "play", card: spell, targets: [[target]] });
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.power.fury).toBe(0);
    expect(game.state.cards[spell].zone).toBe("chain");
    expect(game.state.cards[target].ready).toBe(false);
    settle(game);
    expect(game.state.cards[target].ready).toBe(true);
    expect(game.state.cards[spell].zone).toBe("banished");
  });

  it("checks printed Energy, even when an eight-Energy spell costs zero Energy", () => {
    const splitter = "ogn-014-298";
    const game = setup(
      { hand: [splitter], trash: [technique], board: [{ cardId: mech }] },
      {
        board: [{ cardId: mech, location: "battlefield:0" }],
      },
    );
    game.power("p1", runes.fury);
    game.act("p1", {
      type: "play",
      card: game.id("p1", splitter, "hand"),
      targets: [[game.id("p2", mech, "board")]],
    });
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.prompt).toBeUndefined();
    settle(game);
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      trigger: { source: { id: game.id("p1", technique, "trash") } },
    });
    game.act("p1", { type: "chooseTargets", targets: [], payCost: false });
  });

  it.each(["hand", "trash"] as const)(
    "ignores cheap plays and only observes from trash (zone: %s)",
    (zone) => {
      const game = setup({
        hand: [unit, mech, ...(zone === "hand" ? [technique] : [])],
        trash: zone === "trash" ? [technique] : [],
      });
      play(game, unit);
      expect(game.state.prompt).toBeUndefined();
      expect(game.state.chain).toHaveLength(0);
      play(game, mech);
      if (zone === "trash") {
        expect(game.state.prompt).toMatchObject({ type: "targets" });
        game.act("p1", { type: "chooseTargets", targets: [], payCost: false });
      } else {
        expect(game.state.prompt).toBeUndefined();
        expect(game.state.chain).toHaveLength(0);
      }
    },
  );

  it("does not trigger for an opponent's seven-Energy Reaction", () => {
    const moonlight = "unl-066-219";
    const game = setup(
      { hand: ["ogn-083-298"], trash: [technique], board: [{ cardId: mech }] },
      {
        hand: [moonlight],
      },
    );
    play(game, "ogn-083-298");
    game.pass();
    play(game, moonlight, [[game.id("p1", mech, "board")]], "p2");
    settle(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    expect(game.state.cards[game.id("p1", technique, "trash")].zone).toBe("trash");
  });

  it("normal hand play readies a unit and goes to trash without banishing", () => {
    const game = setup({ hand: [technique], board: [{ cardId: unit, ready: false }] });
    const id = game.id("p1", technique, "hand"),
      target = game.id("p1", unit, "board");
    play(game, technique, [[target]]);
    settle(game);
    expect(game.state.cards[target].ready).toBe(true);
    expect(game.state.cards[id].zone).toBe("trash");
  });

  it("can decline the trigger and leave the spell in trash", () => {
    const game = setup({ hand: [mech], trash: [technique] });
    const id = game.id("p1", technique, "trash");
    play(game, mech);
    game.act("p1", { type: "chooseTargets", targets: [], payCost: false });
    settle(game);
    expect(game.state.cards[id].zone).toBe("trash");
    expect(game.state.prompt).toBeUndefined();
  });

  it("retains its original trash incarnation when the alternative cost cannot be paid", () => {
    const game = setup({ hand: [mech], trash: [technique] });
    const id = game.id("p1", technique, "trash"),
      original = game.state.cards[id];
    play(game, mech);
    game.act("p1", { type: "chooseTargets", targets: [], payCost: true });
    settle(game);
    const action = { type: "play" as const, card: id, targets: [[game.id("p1", mech, "board")]] };
    game.energy("p1", 1);
    game.power("p1", runes.calm, 2);
    expect(game.attempt("p1", action).ok).toBe(false);
    game.act("p1", { type: "cancelPlay" });
    expect(game.state.cards[id]).toEqual(original);
    expect(
      game.state.events.filter((event) => event.type === "banished" && event.card === id),
    ).toHaveLength(0);
  });

  it("banishes a countered replay without readying its target", () => {
    const game = setup({ hand: [mech], trash: [technique] }, { hand: [wall] });
    const id = game.id("p1", technique, "trash"),
      target = game.id("p1", mech, "hand");
    play(game, mech);
    game.act("p1", { type: "chooseTargets", targets: [], payCost: true });
    settle(game);
    game.energy("p1", 1);
    game.power("p1", runes.fury, 2);
    game.act("p1", { type: "play", card: id, targets: [[target]] });
    game.pass();
    play(game, wall, [[id]], "p2");
    settle(game);
    expect(game.state.cards[target].ready).toBe(false);
    expect(game.state.cards[id].zone).toBe("banished");
    expect(
      game.state.events.filter((event) => event.type === "banished" && event.card === id),
    ).toHaveLength(1);
  });
});
