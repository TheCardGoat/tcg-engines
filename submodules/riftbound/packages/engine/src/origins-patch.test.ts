import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { applyAction, deckIssues, projectGame, RiftboundTestEngine } from "./index.ts";
import type { Action, DeckList, PlayerId } from "./index.ts";

// Origins Core Rules patch, reconciled with current Core 805 for Accelerate.
// https://playriftbound.com/en-us/news/rules-and-releases/riftbound-core-rules-patch-notes/
const guard = "ogn-219-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 6 }, () => ({ cardId })));
const fields = ["ogn-278-298", "ogn-297-298"];

function resume(game: RiftboundTestEngine, player: PlayerId, action: Action) {
  const restored = applyAction(JSON.parse(JSON.stringify(game.state)), player, action);
  game.act(player, action);
  expect(JSON.parse(JSON.stringify(restored))).toEqual(
    JSON.parse(JSON.stringify({ ok: true, state: game.state })),
  );
}

describe("Origins patch: foundational definitions", () => {
  const deck: DeckList = {
    legend: "ogs-023-024",
    champion: "ogs-007-024",
    main: [
      "ogn-210-298",
      "ogn-215-298",
      guard,
      "ogn-216-298",
      "ogn-211-298",
      "ogn-229-298",
      "ogn-136-298",
      "ogn-137-298",
      "ogn-142-298",
      "ogn-134-298",
      "ogn-138-298",
      "ogn-154-298",
      "ogn-233-298",
    ].flatMap((card) => Array<string>(3).fill(card)),
    runes: [...Array<string>(6).fill(runes.body), ...Array<string>(6).fill(runes.order)],
    battlefields: ["ogn-294-298", "ogn-295-298", "ogn-297-298"],
  };
  it("uses the legend's domains, rather than the chosen champion's, for deck legality", () => {
    expect(getGameplayCard(deck.champion).domains).toEqual(["body"]);
    expect(getGameplayCard(deck.legend).domains).toEqual(["body", "order"]);
    expect(getGameplayCard(guard).domains).toEqual(["order"]);
    expect(deckIssues(deck)).toEqual([]);
    for (const changed of [
      { ...deck, main: ["ogn-049-298", ...deck.main.slice(1)] },
      { ...deck, runes: [runes.calm, ...deck.runes.slice(1)] },
    ])
      expect(
        deckIssues(changed).some((issue) => issue.startsWith("Outside legend domain identity:")),
      ).toBe(true);
  });
  it("rejects repeated battlefields within an otherwise legal constructed deck", () => {
    expect(deckIssues(deck)).toEqual([]);
    expect(
      deckIssues({ ...deck, battlefields: ["ogn-294-298", "ogn-294-298", "ogn-297-298"] }),
    ).toEqual(["Battlefields must have different names"]);
  });
  it.each([undefined, "p1", "p2"] as const)(
    "keeps both Main Deck identities and order secret from viewer %s",
    (viewer) => {
      const first = new RiftboundTestEngine(
        {
          p1: { deck: ["ogn-135-298", "ogn-049-298"], hand: [guard] },
          p2: { deck: ["ogn-095-298", "ogn-220-298"], hand: [guard] },
        },
        fields,
      );
      const second = new RiftboundTestEngine(
        {
          p1: { deck: ["ogn-049-298", "ogn-135-298"], hand: [guard] },
          p2: { deck: ["ogn-088-298", "ogn-131-298"], hand: [guard] },
        },
        fields,
      );
      const view = projectGame(first.state, viewer);
      expect(view).toEqual(projectGame(second.state, viewer));
      for (const player of ["p1", "p2"] as const) {
        expect(view.players[player].deckCount).toBe(2);
        for (const id of first.state.players[player].deck)
          expect(view.cards.some((card) => card.id === id)).toBe(false);
      }
    },
  );
});

describe("Origins patch: resources and the initial combat chain", () => {
  it("orders attacker then defender triggers and retains attacker focus after the initial chain", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-131-298" }] },
        p2: {
          board: [{ cardId: "ogn-121-298", location: "battlefield:0" }],
          deck: Array<string>(8).fill(guard),
        },
      },
      fields,
    );
    const drake = game.id("p1", "ogn-131-298");
    game.act("p1", { type: "move", cards: [drake], destination: "battlefield:0" });
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p2" });
    game.act("p2", { type: "chooseTargets", targets: [[drake]] });
    expect(game.state.chain.map((item) => item.source.cardId)).toEqual([
      "ogn-131-298",
      "ogn-121-298",
    ]);
    expect(game.state.events.some((event) => event.type === "revealed")).toBe(false);
    game.resolveChain();
    expect(game.state.events.filter((event) => event.type === "revealed")).toHaveLength(5);
    expect(game.state.chain).toHaveLength(0);
    expect(game.state.showdown).toMatchObject({
      attacker: "p1",
      defender: "p2",
      focus: "p1",
      combat: true,
    });
    expect(game.state.priority).toBe("p1");
  });
  it("rune Energy, rune Power, and a Seal Add ability resolve immediately without passing focus or priority", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-095-298"],
          board: [...resources(), { cardId: guard }, { cardId: "ogn-040-298" }],
        },
        p2: { board: [{ cardId: guard, location: "battlefield:0" }] },
      },
      fields,
    );
    game.energy("p1", 1);
    const own = game.id("p1", guard, "board"),
      enemy = game.id("p2", guard, "board");
    game.act("p1", { type: "move", cards: [own], destination: "battlefield:0" });
    game.act("p1", { type: "play", card: game.id("p1", "ogn-095-298"), targets: [[enemy]] });
    const chain = game.state.chain.map((item) => item.id);
    const finalized = game.state.players.p1.finalized;
    const rune = game.ids("p1", runes.body, "board").find((id) => game.state.cards[id].ready)!;
    for (const action of [
      { type: "rune", card: rune, mode: "energy" },
      { type: "rune", card: rune, mode: "power" },
      { type: "activate", card: game.id("p1", "ogn-040-298"), ability: 0 },
    ] satisfies Action[]) {
      resume(game, "p1", action);
      expect(game.state.priority).toBe("p1");
      expect(game.state.showdown?.focus).toBe("p1");
      expect(game.state.chain.map((item) => item.id)).toEqual(chain);
      expect(game.state.players.p1.finalized).toBe(finalized);
    }
    expect(game.state.players.p1.energy).toBe(1);
    expect(game.state.players.p1.power).toMatchObject({ body: 1, fury: 1 });
    expect(game.state.cards[rune].zone).toBe("runeDeck");
    expect(game.state.cards[enemy].modifiers).toHaveLength(0);
    game.resolveChain();
    expect(game.state.showdown?.focus).toBe("p2");
  });
});

describe("Origins patch: current Accelerate domains", () => {
  it.each(Object.keys(runes) as (keyof typeof runes)[])(
    "a two-domain Tibbers may Accelerate using %s only if it matches a domain",
    (domain) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            board: [...resources(), { cardId: "sfd-029-221" }, { cardId: "ogn-160-298" }],
            deck: ["ogs-018-024", guard],
          },
        },
        fields,
      );
      const tibbers = game.state.players.p1.deck[0];
      game.act("p1", { type: "endTurn" });
      game.resolveChain();
      expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p1" });
      game.energy("p1", 1);
      game.power("p1", runes[domain]);
      const action: Action = { type: "play", card: tibbers, accelerate: true };
      if (domain === "fury" || domain === "chaos") {
        resume(game, "p1", action);
        expect(game.state.cards[tibbers]).toMatchObject({ zone: "board", ready: true });
        expect(game.state.players.p1.power[domain]).toBe(0);
        expect(
          game.state.events.some((event) => event.type === "readied" && event.card === tibbers),
        ).toBe(false);
      } else {
        const before = game.state;
        expect(game.attempt("p1", action).ok).toBe(false);
        expect(game.state).toEqual(before);
        game.act("p1", { type: "play", card: tibbers });
        expect(game.state.cards[tibbers]).toMatchObject({ zone: "board", ready: false });
      }
    },
  );
});

describe("Origins patch: Hidden grants Reaction", () => {
  it("keeps the printed Action timing when the same Hidden spell is played from hand", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-220-298"], board: [...resources(), { cardId: guard }] },
        p2: { board: [{ cardId: guard, location: "battlefield:0" }] },
      },
      fields,
    );
    const cost = getGameplayCard("ogn-220-298").cost;
    game.energy("p1", cost.energy);
    if (cost.power) game.power("p1", runes[cost.domains[0]], cost.power);
    const own = game.id("p1", guard, "board"),
      enemy = game.id("p2", guard, "board");
    game.act("p1", { type: "move", cards: [own], destination: "battlefield:0" });
    game.act("p1", { type: "play", card: game.id("p1", "ogn-220-298"), targets: [[own], [enemy]] });
    expect(game.state.chain.at(-1)?.ability.timing).toBe("action");
    game.resolveChain();
    expect(game.state.cards[own].stunned).toBe(true);
    expect(game.state.cards[enemy].stunned).toBe(true);
  });
  it("records Reaction on a Hidden spell's finalized ability and preserves it through JSON", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-220-298"],
          board: [...resources(), { cardId: guard, location: "battlefield:0" }],
        },
        p2: { board: [{ cardId: guard }] },
      },
      fields,
    );
    const facebreaker = game.id("p1", "ogn-220-298");
    game.power("p1", runes.body);
    game.act("p1", { type: "hide", card: facebreaker, location: "battlefield:0" });
    game.act("p1", { type: "endTurn" });
    const enemy = game.id("p2", guard, "board"),
      own = game.id("p1", guard, "board");
    game.act("p2", { type: "move", cards: [enemy], destination: "battlefield:0" });
    game.pass();
    resume(game, "p1", { type: "play", card: facebreaker, targets: [[own], [enemy]] });
    expect(game.state.chain.at(-1)?.ability.timing).toBe("reaction");
    expect(projectGame(game.state, "p2").chain.at(-1)?.ability.timing).toBe("reaction");
    game.resolveChain();
    expect(game.state.cards[own].stunned).toBe(true);
    expect(game.state.cards[enemy].stunned).toBe(true);
  });
});

describe("Origins patch: contested control and defensive conquest", () => {
  it("a surprise defender conquers a neutral battlefield only after defeating the attacker", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: guard }] },
        p2: { hand: ["ogn-173-298"], board: [...resources(), { cardId: "ogn-049-298" }] },
      },
      fields,
    );
    const attacker = game.id("p1", guard, "board"),
      defender = game.id("p2", "ogn-049-298");
    game.act("p1", { type: "move", cards: [attacker], destination: "battlefield:0" });
    expect(game.state.battlefields[0]).toMatchObject({ contested: "p1" });
    expect(game.state.battlefields[0].controller).toBeUndefined();
    game.pass();
    const cost = getGameplayCard("ogn-173-298").cost;
    game.energy("p2", cost.energy);
    if (cost.power) game.power("p2", runes[cost.domains[0]], cost.power);
    resume(game, "p2", {
      type: "play",
      card: game.id("p2", "ogn-173-298"),
      targets: [[defender]],
      destinations: ["battlefield:0"],
    });
    game.resolveChain();
    expect(game.state.showdown).toMatchObject({
      attacker: "p1",
      defender: "p2",
      combat: true,
      focus: "p1",
    });
    expect(game.state.battlefields[0].controller).toBeUndefined();
    expect(game.state.players.p2.points).toBe(0);
    game.pass();
    game.pass();
    for (let i = 0; i < 2; i++) {
      const prompt = game.state.prompt;
      if (prompt?.type !== "damage") throw new Error("Expected a combat damage assignment");
      resume(game, prompt.player, { type: "assignDamage", order: prompt.targets });
    }
    game.resolveChain();
    expect(game.state.cards[attacker].zone).toBe("trash");
    expect(game.state.cards[defender]).toMatchObject({
      zone: "board",
      location: "battlefield:0",
      damage: 0,
    });
    expect(game.state.battlefields[0]).toMatchObject({ controller: "p2" });
    expect(game.state.battlefields[0].contested).toBeUndefined();
    expect(game.state.players.p1.points).toBe(0);
    expect(game.state.players.p2.points).toBe(1);
    expect(game.state.events.filter((event) => event.type === "conquer")).toEqual([
      expect.objectContaining({ player: "p2", location: "battlefield:0" }),
    ]);
    expect(game.state.showdown).toBeUndefined();
  });

  it("retains the original controller after its last defender leaves until the contested showdown finishes", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: guard }] },
        p2: {
          hand: ["ogn-173-298"],
          board: [...resources(), { cardId: "ogn-049-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const defender = game.id("p2", "ogn-049-298");
    expect(game.state.battlefields[0].controller).toBe("p2");
    game.act("p1", {
      type: "move",
      cards: [game.id("p1", guard, "board")],
      destination: "battlefield:0",
    });
    game.pass();
    const cost = getGameplayCard("ogn-173-298").cost;
    game.energy("p2", cost.energy);
    if (cost.power) game.power("p2", runes[cost.domains[0]], cost.power);
    resume(game, "p2", {
      type: "play",
      card: game.id("p2", "ogn-173-298"),
      targets: [[defender]],
      destinations: ["p2:base"],
    });
    game.resolveChain();
    expect(game.state.cards[defender].location).toBe("p2:base");
    expect(game.state.battlefields[0]).toMatchObject({ controller: "p2", contested: "p1" });
    expect(game.state.players.p1.points).toBe(0);
    expect(game.state.showdown).toMatchObject({ combat: true, defender: "p2" });
    game.pass();
    game.pass();
    expect(game.state.battlefields[0].controller).toBe("p1");
    expect(game.state.battlefields[0].contested).toBeUndefined();
    expect(game.state.players.p1.points).toBe(1);
    expect(game.state.showdown).toBeUndefined();
  });
});

// Current Core 190.4.b–c narrows the old patch's blanket contested-control wording:
// only an ongoing local Showdown/Combat freezes control, not a merely staged one.
it("a merely staged battlefield loses its empty controller while another showdown remains open", () => {
  const game = new RiftboundTestEngine(
    {
      p1: {
        hand: ["ogn-173-298"],
        board: [...resources(), { cardId: guard }, { cardId: "ogn-049-298" }],
      },
      p2: {
        hand: ["ogn-173-298"],
        board: [...resources(), { cardId: guard, location: "battlefield:1" }],
      },
    },
    fields,
  );
  const traveler = game.id("p1", "ogn-049-298"),
    defender = game.id("p2", guard, "board");
  game.act("p1", {
    type: "move",
    cards: [game.id("p1", guard, "board")],
    destination: "battlefield:0",
  });
  const cost = getGameplayCard("ogn-173-298").cost;
  for (const player of ["p1", "p2"] as const) {
    game.energy(player, cost.energy);
    if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
    resume(game, player, {
      type: "play",
      card: game.id(player, "ogn-173-298"),
      targets: [[player === "p1" ? traveler : defender]],
      destinations: [player === "p1" ? "battlefield:1" : "p2:base"],
    });
    game.resolveChain();
    expect(game.state.showdown?.location).toBe("battlefield:0");
    expect(game.state.battlefields[1].contested).toBe("p1");
    expect(game.state.battlefields[1].controller).toBe(player === "p1" ? "p2" : undefined);
  }
  game.pass();
  game.pass();
  expect(game.state.showdown).toMatchObject({ location: "battlefield:1", combat: false });
  expect(game.state.players.p1.points).toBe(1);
  game.pass();
  game.pass();
  expect(game.state.battlefields[1].controller).toBe("p1");
  expect(game.state.players.p1.points).toBe(2);
});

it("the turn player chooses a neutral battlefield ability's simultaneous trigger without gaining control", () => {
  const game = new RiftboundTestEngine(
    {
      p1: {
        hand: ["ogs-011-024"],
        deck: ["ogn-049-298", guard],
        board: [...resources(), { cardId: guard }, { cardId: guard }],
      },
    },
    ["ogn-292-298", fields[1]],
  );
  const army = game.ids("p1", guard, "board");
  game.act("p1", { type: "move", cards: army, destination: "battlefield:0" });
  const cost = getGameplayCard("ogs-011-024").cost;
  game.energy("p1", cost.energy);
  if (cost.power) game.power("p1", runes[cost.domains[0]], cost.power);
  game.act("p1", { type: "play", card: game.id("p1", "ogs-011-024"), targets: [army] });
  expect(game.state.battlefields[0].controller).toBeUndefined();
  expect(game.state.prompt).toMatchObject({ type: "triggerSubject", player: "p1", cards: army });
  const choice: Action = { type: "chooseCards", cards: [army[1]] };
  expect(game.attempt("p2", choice).ok).toBe(false);
  resume(game, "p1", choice);
  expect(game.state.chain.at(-1)).toMatchObject({
    controller: "p1",
    eventPlayer: "p1",
    subject: { id: army[1] },
  });
  game.resolveChain();
  expect(game.state.players.p1.deck).toHaveLength(1);
  expect(game.state.players.p1.hand).toHaveLength(1);
  expect(game.state.battlefields[0].controller).toBeUndefined();
  expect(game.state.players.p1.points).toBe(0);
  expect(army.map((id) => game.state.cards[id].location)).toEqual(["p1:base", "p1:base"]);
});
