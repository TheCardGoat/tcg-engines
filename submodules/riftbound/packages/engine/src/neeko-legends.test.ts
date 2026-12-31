import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  activatedAbilities,
  applyAction,
  createTestGame,
  deckIssues,
  keyword,
  projectGame,
  suggestedActions,
} from "./index.ts";
import type { DeckList, PlayerFixture, PlayerId } from "./index.ts";

const neeko = "rad-167-167",
  kharox = "ven-114-166",
  starting = "ogs-023-024",
  guard = "ogn-219-298",
  bounty = "ogn-267-298",
  retreat = "ogn-104-298",
  vengeance = "ogn-229-298";
const legends = ["ogn-263-298", "ogn-265-298", bounty];
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const deck: DeckList = {
  legend: starting,
  champion: "ogs-007-024",
  main: [neeko, guard, guard, guard],
  runes: [runes.body],
  battlefields: ["ogn-297-298"],
};
function setup(
  p1: PlayerFixture = {},
  p2: PlayerFixture = {},
  fields = ["ogn-297-298", "ogn-297-298"],
) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 14 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [neeko],
        legend: starting,
        additionalLegends: legends,
        ...p1,
        board: [...resources(), ...(p1.board ?? [])],
      },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    fields,
  );
}
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    if (game.state.prompt || !game.state.chain.length) return;
    game.pass();
  }
  throw new Error("Unsettled chain");
}
function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0] ?? "order"], cost.power);
}
function cast(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  fund(game, id, player);
  game.act(player, { type: "play", card: game.id(player, id, "hand"), targets });
  settle(game);
}
function chooseLegend(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const prompt = game.state.prompt;
  expect(prompt).toMatchObject({ type: "choice", player });
  if (prompt?.type !== "choice") throw new Error("Missing registered-legend choice");
  const option = prompt.options.findIndex(
    (option) => option.label === getGameplayCard(cardId).name,
  );
  expect(option).toBeGreaterThanOrEqual(0);
  const action = { type: "chooseOption" as const, option };
  expect([...suggestedActions(game.state, player)]).toContainEqual(action);
  const restored = applyAction(JSON.parse(JSON.stringify(game.state)), player, action);
  game.act(player, action);
  expect(restored).toEqual({ ok: true, state: game.state });
  settle(game);
  return game.id(player, cardId, "legend");
}
function activeLegends(game: RiftboundTestEngine, player: PlayerId = "p1") {
  return Object.values(game.state.cards).filter(
    (card) => card.controller === player && card.zone === "legend",
  );
}
// Radiance errata #4, FAQ #1, patch #8/#16; Core 103.1 and 440.3.b–c.
// https://playriftbound.com/en-us/news/announcements/radiance-errata-updates/
// https://playriftbound.com/en-us/news/organizedplay/radiance-rules-faq-and-clarifications/
describe("Neeko's shared deckbuilding legend registration", () => {
  it.each([0, 1, 2, 3])("the erratum permits %s extra legends, including zero", (count) => {
    const registered = { ...deck, additionalLegends: legends.slice(0, count) };
    expect(deckIssues(registered, false)).toEqual([]);
    const game = createTestGame({ players: [registered, deck], seed: 7 });
    expect(game.players.p1.additionalLegends).toEqual(legends.slice(0, count));
    expect(Object.values(game.cards).filter((card) => card.zone === "legend")).toHaveLength(2);
    for (const id of legends)
      expect(Object.values(game.cards).some((card) => card.cardId === id)).toBe(false);
  });
  it("Neeko in the sideboard grants registration without creating a sideboard game object", () => {
    const registered = {
      ...deck,
      main: [guard, guard, guard, guard],
      sideboard: [neeko],
      additionalLegends: legends,
    };
    expect(deckIssues(registered, false)).toEqual([]);
    const game = createTestGame({ players: [registered, deck], seed: 7 });
    expect(game.players.p1.additionalLegends).toEqual(legends);
    expect(
      Object.values(game.cards).some((card) => card.owner === "p1" && card.cardId === neeko),
    ).toBe(false);
  });
  it("all copies share one three-legend limit", () => {
    expect(
      deckIssues(
        {
          ...deck,
          main: [neeko, neeko, neeko, guard],
          additionalLegends: [...legends, "ogn-269-298"],
        },
        false,
      ),
    ).toContain("Deck permits at most 3 extra legends");
  });
  it("requires Neeko in the registered deck rather than only the opponent's deck", () => {
    expect(
      deckIssues(
        { ...deck, main: [guard, guard, guard, guard], additionalLegends: legends },
        false,
      ),
    ).toContain("Deck permits at most 0 extra legends");
  });
  it.each([
    { label: "duplicate printing", choices: [legends[0], legends[0]] },
    { label: "alternate printing of the same name", choices: [legends[0], "ogn-307-298"] },
    { label: "starting legend", choices: [starting] },
  ])("rejects the $label in extra choices", ({ choices }) => {
    expect(deckIssues({ ...deck, additionalLegends: choices }, false)).toContain(
      "Extra legends must have different names, including the starting legend",
    );
  });
  it.each([guard, "missing-legend"])("rejects the invalid legend choice %s", (id) => {
    expect(
      deckIssues({ ...deck, additionalLegends: [id] }, false).some((error) =>
        /Extra choice|Unknown extra/.test(error),
      ),
    ).toBe(true);
  });
  it("keeps registered legends private and uninstantiated until a play effect chooses one", () => {
    const game = setup();
    expect(projectGame(game.state, "p1").players.p1.additionalLegends).toEqual(legends);
    for (const viewer of ["p2", undefined] as const) {
      const view = JSON.stringify(projectGame(game.state, viewer));
      for (const id of legends) expect(view).not.toContain(id);
    }
    cast(game, neeko);
    for (const id of legends)
      expect(Object.values(game.state.cards).some((card) => card.cardId === id)).toBe(false);
    expect(projectGame(game.state, "p2").prompt).toEqual({ type: "choice", player: "p1" });
    chooseLegend(game, bounty);
    const view = JSON.stringify(projectGame(game.state, "p2"));
    expect(view).toContain(bounty);
    for (const id of legends.filter((id) => id !== bounty)) expect(view).not.toContain(id);
  });
});

describe("Neeko's created legends and board lifetime", () => {
  it("the second player creates and controls their own registered legend", () => {
    const game = setup(
      { hand: [], additionalLegends: [] },
      { hand: [neeko], legend: starting, additionalLegends: [bounty] },
    );
    game.act("p1", { type: "endTurn" });
    cast(game, neeko, [], "p2");
    const added = chooseLegend(game, bounty, "p2");
    expect(game.state.cards[added]).toMatchObject({
      owner: "p2",
      controller: "p2",
      ready: true,
      zone: "legend",
    });
  });
  it("creates a ready non-token legend beside the starting legend without playing it", () => {
    const game = setup({ board: [{ cardId: guard }] });
    cast(game, neeko);
    const added = chooseLegend(game, bounty);
    expect(activeLegends(game)).toHaveLength(2);
    expect(game.state.cards[added]).toMatchObject({
      owner: "p1",
      controller: "p1",
      zone: "legend",
      ready: true,
    });
    expect(getGameplayCard(game.state.cards[added].cardId).token).toBe(false);
    expect(
      game.state.events.filter((event) => event.type === "played" && event.card === added),
    ).toEqual([]);
    expect(activatedAbilities(game.state, game.state.cards[added])).not.toHaveLength(0);
    game.act("p1", {
      type: "activate",
      card: added,
      ability: 0,
      targets: [[game.id("p1", guard, "board")]],
    });
    settle(game);
    expect(game.state.cards[added].ready).toBe(false);
    expect(keyword(game.state, game.state.cards[game.id("p1", guard, "board")], "ganking")).toBe(1);
  });
  it("zero registered choices lets Neeko resolve without a legend choice", () => {
    const game = setup({ additionalLegends: [] });
    cast(game, neeko);
    expect(game.state.prompt).toBeUndefined();
    expect(activeLegends(game)).toHaveLength(1);
  });
  it("rejects an unavailable legend option without changing the mandatory choice", () => {
    const game = setup({ additionalLegends: [bounty] });
    cast(game, neeko);
    const before = game.state;
    expect(game.attempt("p1", { type: "chooseOption", option: 1 }).ok).toBe(false);
    expect(game.state).toEqual(before);
    chooseLegend(game, bounty);
    expect(activeLegends(game)).toHaveLength(2);
  });
  it("three Neekos share distinct choices and a fourth cannot create a duplicate", () => {
    const game = setup({ hand: [neeko, neeko, neeko, neeko] });
    for (const id of legends) {
      cast(game, neeko);
      const prompt = game.state.prompt;
      if (prompt?.type !== "choice") throw new Error("Missing Neeko choice");
      for (const present of activeLegends(game))
        expect(prompt.options.map((option) => option.label)).not.toContain(
          getGameplayCard(present.cardId).name,
        );
      chooseLegend(game, id);
    }
    cast(game, neeko);
    expect(game.state.prompt).toBeUndefined();
    expect(activeLegends(game)).toHaveLength(4);
    expect(
      Object.values(game.state.cards).filter((card) => card.zone === "legend" && card.createdBy),
    ).toHaveLength(3);
  });
  it.each([retreat, vengeance])(
    "%s removes only the legend bound to the departing Neeko",
    (spell) => {
      const game = setup({ hand: [neeko, neeko, spell] });
      cast(game, neeko);
      const first = game.id("p1", neeko, "board"),
        old = chooseLegend(game, legends[0]);
      cast(game, neeko);
      const survivor = chooseLegend(game, bounty);
      cast(game, spell, [[first]]);
      expect(game.state.cards[old].zone).toBe("removed");
      expect(game.state.cards[survivor].zone).toBe("legend");
      expect(activeLegends(game)).toHaveLength(2);
      expect(
        game.state.events.filter((event) => event.type === "killed" && event.card === old),
      ).toEqual([]);
      expect(game.state.players.p1.trash).not.toContain(old);
    },
  );
  it("a replayed Neeko creates a fresh ready legend after the earlier incarnation's legend ceases to exist", () => {
    const game = setup({ hand: [neeko, retreat], board: [{ cardId: guard }] });
    cast(game, neeko);
    const source = game.id("p1", neeko, "board"),
      old = chooseLegend(game, bounty);
    game.act("p1", {
      type: "activate",
      card: old,
      ability: 0,
      targets: [[game.id("p1", guard, "board")]],
    });
    settle(game);
    cast(game, retreat, [[source]]);
    cast(game, neeko);
    const added = chooseLegend(game, bounty);
    expect(added).not.toBe(old);
    expect(game.state.cards[old].zone).toBe("removed");
    expect(game.state.cards[added].ready).toBe(true);
  });
  it("a departed source before its play trigger resolves cannot create a legend", () => {
    const game = setup({ hand: [neeko, retreat] });
    fund(game, neeko);
    const source = game.id("p1", neeko, "hand");
    game.act("p1", { type: "play", card: source });
    cast(game, retreat, [[source]]);
    expect(game.state.cards[source].zone).toBe("hand");
    expect(game.state.prompt).toBeUndefined();
    expect(activeLegends(game)).toHaveLength(1);
  });
  it("a Hidden Breach replay cannot let the earlier Neeko incarnation add another legend", () => {
    const breach = "ven-066-166",
      help = "sfd-111-221",
      game = setup({
        hand: [breach, help, neeko],
        board: [{ cardId: guard, location: "battlefield:0" }],
      }),
      source = game.id("p1", neeko, "hand"),
      hidden = game.id("p1", breach, "hand");
    game.power("p1", runes.order);
    game.act("p1", { type: "hide", card: hidden, location: "battlefield:0" });
    game.act("p1", { type: "endTurn" });
    game.act("p2", { type: "endTurn" });
    cast(game, help);
    game.act("p1", { type: "chooseCards", cards: [source] });
    settle(game);
    game.energy("p1", 3);
    game.power("p1", runes.order);
    game.act("p1", { type: "play", card: source, location: "battlefield:0" });
    const oldVersion = game.state.cards[source].version;
    game.act("p1", { type: "play", card: hidden, targets: [[source]] });
    settle(game);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    game.act("p1", { type: "play", card: source, location: "battlefield:0" });
    settle(game);
    chooseLegend(game, bounty);
    expect(game.state.cards[source].version).toBeGreaterThan(oldVersion);
    expect(game.state.prompt).toBeUndefined();
    expect(
      Object.values(game.state.cards).filter((card) => card.zone === "legend" && card.createdBy),
    ).toHaveLength(1);
    expect(activeLegends(game)).toHaveLength(2);
  });
  it("saved created-legend links expire with their source through public actions", () => {
    const game = setup({ hand: [neeko, retreat] });
    cast(game, neeko);
    const source = game.id("p1", neeko, "board"),
      added = chooseLegend(game, bounty);
    fund(game, retreat);
    let saved = game.state;
    const actions = [
      { type: "play" as const, card: game.id("p1", retreat, "hand"), targets: [[source]] },
      { type: "pass" as const },
      { type: "pass" as const },
    ];
    for (const action of actions) {
      const result = applyAction(JSON.parse(JSON.stringify(saved)), saved.priority, action);
      if (!result.ok) throw new Error(result.error);
      game.act(game.state.priority, action);
      saved = result.state;
      expect(JSON.parse(JSON.stringify(saved))).toEqual(JSON.parse(JSON.stringify(game.state)));
    }
    expect(saved.cards[added].zone).toBe("removed");
    expect(
      Object.values(saved.cards).filter((card) => card.zone === "legend" && card.createdBy),
    ).toEqual([]);
  });
  it("a surviving Hourglass replacement preserves the created legend", () => {
    const game = setup({ hand: [neeko, vengeance], board: [{ cardId: "ogn-077-298" }] });
    cast(game, neeko);
    const source = game.id("p1", neeko, "board"),
      added = chooseLegend(game, bounty);
    cast(game, vengeance, [[source]]);
    expect(game.state.cards[source].zone).toBe("board");
    expect(game.state.cards[added].zone).toBe("legend");
  });
  it("ordinary movement preserves the created legend", () => {
    const ride = "ogn-173-298",
      game = setup({ hand: [neeko, ride] });
    cast(game, neeko);
    const source = game.id("p1", neeko, "board"),
      added = chooseLegend(game, bounty);
    fund(game, ride);
    game.act("p1", {
      type: "play",
      card: game.id("p1", ride, "hand"),
      targets: [[source]],
      destinations: ["battlefield:0"],
    });
    settle(game);
    expect(game.state.cards[source].location).toBe("battlefield:0");
    expect(game.state.cards[added].zone).toBe("legend");
  });
  it("a created legend remains with its creator when Neeko changes control on the board", () => {
    const ride = "ogn-173-298",
      takeover = "sfd-202-221",
      game = setup({ hand: [neeko, ride] }, { hand: [takeover] });
    cast(game, neeko);
    const source = game.id("p1", neeko, "board"),
      added = chooseLegend(game, bounty);
    fund(game, ride);
    game.act("p1", {
      type: "play",
      card: game.id("p1", ride, "hand"),
      targets: [[source]],
      destinations: ["battlefield:0"],
    });
    settle(game);
    game.pass();
    game.pass();
    game.act("p1", { type: "endTurn" });
    cast(game, takeover, [[source]], "p2");
    expect(game.state.cards[source].controller).toBe("p2");
    expect(game.state.cards[added]).toMatchObject({
      zone: "legend",
      owner: "p1",
      controller: "p1",
    });
  });
  it("legend-targeting effects can choose a created legend and reject a unit atomically", () => {
    const scholar = "sfd-039-221",
      game = setup({ hand: [neeko, scholar], board: [{ cardId: guard }] });
    cast(game, neeko);
    const source = game.id("p1", neeko, "board"),
      added = chooseLegend(game, bounty);
    game.act("p1", {
      type: "activate",
      card: added,
      ability: 0,
      targets: [[game.id("p1", guard, "board")]],
    });
    settle(game);
    cast(game, scholar);
    const before = game.state;
    expect(game.attempt("p1", { type: "chooseTargets", targets: [[source]] }).ok).toBe(false);
    expect(game.state).toEqual(before);
    game.act("p1", { type: "chooseTargets", targets: [[added]] });
    settle(game);
    game.act("p1", { type: "chooseOption", option: 0 });
    settle(game);
    expect(game.state.cards[added].ready).toBe(true);
  });
  it("Hall of Legends chooses among all controlled legends during resolution without targeting them", () => {
    const game = setup({ board: [{ cardId: guard }] }, {}, ["sfd-210-221", "ogn-297-298"]);
    cast(game, neeko);
    const added = chooseLegend(game, bounty),
      unit = game.id("p1", guard, "board");
    game.act("p1", { type: "activate", card: added, ability: 0, targets: [[unit]] });
    settle(game);
    game.energy("p1", 1);
    game.act("p1", { type: "move", cards: [unit], destination: "battlefield:0" });
    game.pass();
    game.pass();
    expect(game.state.prompt?.type).toBe("targets");
    game.act("p1", { type: "chooseTargets", targets: [] });
    settle(game);
    const prompt = game.state.prompt;
    expect(prompt?.type).toBe("selectCards");
    if (prompt?.type !== "selectCards") throw new Error("Missing resolution legend choice");
    expect(prompt.options).toContain(added);
    expect(prompt.options).toContain(game.id("p1", starting, "legend"));
    game.act("p1", { type: "chooseCards", cards: [added] });
    settle(game);
    expect(game.state.cards[added].ready).toBe(true);
    expect(
      game.state.events.filter((event) => event.type === "targeted" && event.card === added),
    ).toEqual([]);
  });
});

describe("Kharox playing an opponent-owned Neeko", () => {
  function steal(game: RiftboundTestEngine, trashCount = 4) {
    const source = game.id("p1", kharox, "board"),
      cost = getGameplayCard(kharox).behavior!.activated!.find(
        (ability) => ability.keyword === "empower",
      )!.cost!;
    game.energy("p1", cost.energy);
    game.power("p1", runes.chaos, cost.power);
    game.act("p1", { type: "activate", card: source, ability: game.abilityId(source, "empower") });
    settle(game);
    expect(game.state.prompt?.type).toBe("targets");
    game.act("p1", { type: "chooseTargets", targets: [["p2"]] });
    settle(game);
    expect(game.state.players.p2.trash).toHaveLength(trashCount);
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    const borrowed = game.id("p2", neeko, "trash");
    game.act("p1", { type: "chooseTargets", targets: [[borrowed]] });
    settle(game);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    game.act("p1", { type: "play", card: borrowed });
    settle(game);
    expect(game.state.cards[borrowed]).toMatchObject({
      zone: "board",
      controller: "p1",
      owner: "p2",
      location: "p1:base",
      ready: false,
    });
    return borrowed;
  }
  it.each(["main", "sideboard", "none"])(
    "uses only the controller's registration with Neeko in %s",
    (where) => {
      const own = [bounty],
        theirs = [legends[0]],
        game = setup(
          {
            hand: where === "main" ? [neeko] : [],
            sideboard: where === "sideboard" ? [neeko] : [],
            additionalLegends: where === "none" ? [] : own,
            board: [{ cardId: kharox }],
          },
          { trash: [neeko], additionalLegends: theirs },
        );
      steal(game);
      if (where === "none") {
        expect(game.state.prompt).toBeUndefined();
        expect(activeLegends(game)).toHaveLength(1);
      } else {
        const prompt = game.state.prompt;
        expect(prompt?.type).toBe("choice");
        if (prompt?.type !== "choice") throw new Error("Missing own registration");
        expect(prompt.options.map((option) => option.label)).toEqual([
          getGameplayCard(bounty).name,
        ]);
        chooseLegend(game, bounty);
      }
      expect(Object.values(game.state.cards).some((card) => card.cardId === theirs[0])).toBe(false);
      expect(game.state.players.p2.additionalLegends).toEqual(theirs);
    },
  );
  it("the reflexive can choose the Neeko just burned by its parent ability", () => {
    const game = setup(
      { hand: [], sideboard: [neeko], additionalLegends: [bounty], board: [{ cardId: kharox }] },
      { deck: [neeko, guard, guard, guard], additionalLegends: [legends[0]] },
    );
    steal(game, 3);
    const added = chooseLegend(game, bounty);
    expect(game.state.cards[added]).toMatchObject({
      owner: "p1",
      controller: "p1",
      zone: "legend",
    });
    expect(game.state.players.p2.deck).toHaveLength(1);
  });
  it("ignoring base costs retains the borrowed unit's mandatory sacrifice", () => {
    const patron = "ogn-208-298",
      game = setup({ board: [{ cardId: kharox }, { cardId: guard }] }, { trash: [patron] }),
      source = game.id("p1", kharox, "board");
    game.energy("p1", 6);
    game.power("p1", runes.chaos, 2);
    game.act("p1", { type: "activate", card: source, ability: game.abilityId(source, "empower") });
    settle(game);
    game.act("p1", { type: "chooseTargets", targets: [["p2"]] });
    settle(game);
    const borrowed = game.id("p2", patron, "trash");
    game.act("p1", { type: "chooseTargets", targets: [[borrowed]] });
    settle(game);
    const before = game.state;
    expect(game.attempt("p1", { type: "play", card: borrowed }).ok).toBe(false);
    expect(game.state).toEqual(before);
    const payment = game.id("p1", guard, "board");
    game.act("p1", { type: "play", card: borrowed, costs: [[payment]] });
    settle(game);
    expect(game.state.cards[payment].zone).toBe("trash");
    expect(game.state.cards[borrowed]).toMatchObject({
      owner: "p2",
      controller: "p1",
      zone: "board",
      ready: false,
    });
  });
  it("the empowered trigger may decline its optional reflexive play", () => {
    const game = setup(
        { board: [{ cardId: kharox }] },
        { trash: [neeko], additionalLegends: [legends[0]] },
      ),
      source = game.id("p1", kharox, "board");
    game.energy("p1", 6);
    game.power("p1", runes.chaos, 2);
    game.act("p1", { type: "activate", card: source, ability: game.abilityId(source, "empower") });
    settle(game);
    game.act("p1", { type: "chooseTargets", targets: [["p2"]] });
    settle(game);
    game.act("p1", { type: "chooseTargets", targets: [], payCost: false });
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.cards[game.id("p2", neeko, "trash")].zone).toBe("trash");
  });
});
