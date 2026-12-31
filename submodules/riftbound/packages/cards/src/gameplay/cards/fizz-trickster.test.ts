import { describe, expect, it } from "vitest";

import {
  fizz,
  unit,
  big,
  blade,
  seeker,
  runes,
  setup,
  settle,
  cast,
  select,
} from "../testing/spiritforged-revival.ts";

describe("Fizz, Trickster", () => {
  it("targets a spell costing three Energy, retains Power, and recycles it after resolving", () => {
    const game = setup(
      { hand: [fizz], trash: [seeker] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const spell = game.id("p1", seeker, "trash"),
      enemy = game.id("p2", big);
    cast(game, fizz);
    select(game, spell);
    expect(game.state.prompt).toMatchObject({
      type: "finalizePlay",
      pending: { card: spell, ignoreCost: "energy", recycleAfter: true },
    });
    const action = { type: "play" as const, card: spell, targets: [[enemy]] };
    game.playerOne.expectFailure(action);
    game.power("p1", runes.fury);
    game.act("p1", action);
    settle(game);
    expect(game.state.cards[enemy].damage).toBe(4);
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.hand).toHaveLength(1);
    expect(game.state.players.p1.deck.at(-1)).toBe(spell);
  });
  it("uses printed Energy eligibility without a Power cap and rejects wrong zones and kinds", () => {
    const wall = "ogn-064-298",
      expensive = "ogn-083-298";
    const game = setup(
      { hand: [fizz, seeker], trash: [seeker, wall, expensive, unit, blade] },
      { trash: [seeker] },
    );
    cast(game, fizz);
    expect(game.state.prompt).toMatchObject({
      candidates: [[game.id("p1", seeker, "trash"), game.id("p1", wall, "trash")]],
    });
    const before = game.state;
    for (const id of [
      game.id("p1", seeker, "hand"),
      game.id("p1", expensive, "trash"),
      game.id("p1", unit, "trash"),
      game.id("p1", blade, "trash"),
      game.id("p2", seeker, "trash"),
    ])
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [[id]] });
    expect(game.state).toEqual(before);
    game.playerOne.chooseTargets([], { payCost: false });
    expect(game.state.pendingPlays ?? []).toEqual([]);
  });
  it("returns an unfinalizable spell to its original trash incarnation without recycling", () => {
    const game = setup({ hand: [fizz], trash: [seeker] });
    const spell = game.id("p1", seeker, "trash"),
      original = game.state.cards[spell];
    cast(game, fizz);
    select(game, spell);
    game.playerOne.cancelPlay();
    expect(game.state.cards[spell]).toEqual(original);
    expect(game.state.events.filter((e) => e.type === "recycled" && e.card === spell)).toEqual([]);
  });
  it("recycles a countered spell without resolving its effects", () => {
    const game = setup(
      { hand: [fizz], trash: [seeker] },
      { hand: ["ogn-064-298"], board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const spell = game.id("p1", seeker, "trash"),
      target = game.id("p2", big);
    cast(game, fizz);
    select(game, spell);
    game.power("p1", runes.fury);
    game.playerOne.play(spell, { targets: [[target]] });
    cast(game, "ogn-064-298", [[spell]], "p2");
    expect(game.state.cards[spell].zone).toBe("deck");
    expect(game.state.cards[target].damage).toBe(0);
    expect(game.state.players.p1.hand).toEqual([]);
  });
  it("continues to play the chosen spell after Fizz leaves in response", () => {
    const game = setup({ hand: [fizz, "ogn-104-298"], trash: ["ogn-004-298"] });
    const spell = game.id("p1", "ogn-004-298", "trash");
    cast(game, fizz);
    game.playerOne.chooseTargets([[spell]]);
    cast(game, "ogn-104-298", [[game.id("p1", fizz, "board")]]);
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", pending: { card: spell } });
    expect(game.state.cards[game.id("p1", fizz, "hand")].zone).toBe("hand");
  });
  it("keeps a spell's explicit self-banish instead of recycling it", () => {
    const shift = "sfd-200-221";
    const game = setup(
      { hand: [fizz], trash: [shift], board: [{ cardId: unit }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const spell = game.id("p1", shift, "trash"),
      ally = game.id("p1", unit, "board");
    cast(game, fizz);
    select(game, spell);
    game.power("p1", runes.mind);
    game.playerOne.play(spell, { targets: [[ally], [game.id("p2", big)]] });
    settle(game);
    expect(game.state.cards[spell].zone).toBe("banished");
    game.playerOne.play(ally);
    expect(game.state.events.filter((e) => e.type === "recycled" && e.card === spell)).toEqual([]);
  });
});
