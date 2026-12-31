import { expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine } from "@tcg/riftbound-engine";
import { riftboundActionPresentations } from "./action-presentation";
import { pendingAutomatedCard } from "./AutomatedSpellFocus";
import { projectRiftboundPractice } from "./practice-projection";
import { createDecisionScene } from "./DecisionScenesFixture.page";
import { riftboundDecider } from "./practice";
import { projectedTransferContacts } from "./bot-presentation";

const mobilize = "ogn-134-298",
  ray = "ogn-009-298",
  body = "ogn-126-298";
const fields = ["ogn-278-298", "ogn-278-298"];

it.each([0, 1])("Mobilize composes only its confirmed branch with %i runes left", (remaining) => {
  const game = new RiftboundTestEngine(
    {
      p1: {
        hand: [mobilize],
        board: Array.from({ length: 2 }, () => ({ cardId: body })),
        runeDeck: Array(remaining).fill(body),
        deck: ["ogn-219-298"],
      },
    },
    fields,
  );
  game.playerOne.energy(2).play(mobilize);
  const pending = game.state;
  expect(
    pendingAutomatedCard(pending, projectRiftboundPractice(pending, "p1"), "p1"),
  ).not.toBeNull();
  const start = pending.events.length;
  expect(game.settle()).toEqual({ reason: "idle" });
  const outcomes = riftboundActionPresentations(game.state.events.slice(start));
  const branch = outcomes.filter((entry) => ["draw", "channel"].includes(entry.action));
  expect(branch.map(({ action, recipe, cue }) => ({ action, recipe, cue }))).toEqual([
    {
      action: remaining ? "channel" : "draw",
      recipe: "transfer",
      cue: remaining ? "resource.gain" : "card.draw",
    },
  ]);
  expect(game.state.prompt).toBeUndefined();
  expect(
    pendingAutomatedCard(game.state, projectRiftboundPractice(game.state, "p1"), "p1"),
  ).toBeNull();
});

it("Hextech Ray shows no damage for an illegal target or an unresolved play", () => {
  const targetCard = "ogn-088-298";
  const game = new RiftboundTestEngine(
    {
      p1: { hand: [ray], board: Array.from({ length: 4 }, () => ({ cardId: "ogn-007-298" })) },
      p2: { board: [{ cardId: targetCard, location: "battlefield:0" }, { cardId: targetCard }] },
    },
    fields,
  );
  const cost = getGameplayCard(ray).cost;
  game.playerOne.energy(cost.energy).power("ogn-007-298", cost.power);
  const targets = game.ids("p2", targetCard, "board");
  const target = targets.find((id) => game.state.cards[id]!.location === "battlefield:0")!;
  const illegal = targets.find((id) => id !== target)!;
  const start = game.state.events.length;
  game.playerOne.expectFailure({
    type: "play",
    card: game.id("p1", ray, "hand"),
    targets: [[illegal]],
  });
  expect(riftboundActionPresentations(game.state.events.slice(start))).toEqual([]);
  game.playerOne.play(ray, { targets: [[target]] });
  expect(
    riftboundActionPresentations(game.state.events.slice(start)).filter(
      (entry) => entry.recipe === "damage",
    ),
  ).toEqual([]);
  game.resolveChain();
  expect(
    riftboundActionPresentations(game.state.events.slice(start)).filter(
      (entry) => entry.recipe === "damage",
    ),
  ).toMatchObject([{ card: target, action: "damage", cue: "combat.hit" }]);
});

it.each(["payment", "inspect", "order"])(
  "keeps the caster's source and decision cue for %s",
  (scene) => {
    const state = createDecisionScene(scene);
    expect(state.prompt).toBeDefined();
    expect(riftboundDecider(state)).toBe("p1");
    for (const viewer of ["p1", "p2"] as const) {
      const pending = pendingAutomatedCard(state, projectRiftboundPractice(state, viewer), viewer);
      expect(pending).not.toBeNull();
      expect(pending!.side).toBe(viewer === "p1" ? "right" : "left");
    }
  },
);

it("countering a damage spell emits one counter cue and no cancelled damage", () => {
  const punch = "sfd-097-221",
    counter = "sfd-045-221",
    unit = "ogn-219-298";
  const runes = [
    "ogn-007-298",
    "ogn-042-298",
    "ogn-089-298",
    "ogn-126-298",
    "ogn-166-298",
    "ogn-214-298",
  ];
  const resources = () => runes.flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
  const game = new RiftboundTestEngine(
    {
      p1: { hand: [punch], board: resources() },
      p2: { hand: [counter], board: [...resources(), { cardId: unit }] },
    },
    fields,
  );
  const fund = (cardId: string, player: "p1" | "p2") => {
    if (game.state.priority !== player) game.pass();
    const cost = getGameplayCard(cardId).cost;
    game.asPlayer(player).energy(cost.energy);
    const domainRunes = {
      fury: runes[0]!,
      calm: runes[1]!,
      mind: runes[2]!,
      body: runes[3]!,
      chaos: runes[4]!,
      order: runes[5]!,
    };
    if (cost.power) game.asPlayer(player).power(domainRunes[cost.domains[0]], cost.power);
  };
  const target = game.id("p2", unit);
  fund(punch, "p1");
  game.playerOne.play(punch, { targets: [[target]] });
  const link = game.state.chain[0]!.id;
  fund(counter, "p2");
  game.playerTwo.play(counter, { targets: [[link]] });
  const start = game.state.events.length;
  game.settle({ triggerOrder: "listed" });
  const outcomes = riftboundActionPresentations(game.state.events.slice(start));
  expect(outcomes.filter((entry) => entry.action === "counter")).toMatchObject([
    { card: game.id("p1", punch), cue: "effect.counter" },
  ]);
  expect(outcomes.filter((entry) => entry.recipe === "damage")).toEqual([]);
  expect(game.might(target)).toBe(4);
});

it.each([false, true])(
  "Disintegrate composes damage, actual destruction, then a separate draw (lethal=%s)",
  (lethal) => {
    const spell = "ogn-005-298",
      unit = lethal ? "ogn-219-298" : "ogn-088-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [spell], board: Array.from({ length: 6 }, () => ({ cardId: "ogn-007-298" })) },
        p2: { board: [{ cardId: unit, location: "battlefield:0", damage: lethal ? 1 : 0 }] },
      },
      fields,
    );
    const target = game.id("p2", unit);
    const cost = getGameplayCard(spell).cost;
    game.playerOne
      .energy(cost.energy)
      .power("ogn-007-298", cost.power)
      .play(spell, { targets: [[target]] });
    const start = game.state.events.length;
    game.pass();
    game.pass();
    const accepted = game.state.events.slice(start);
    if (lethal) {
      expect(
        accepted
          .filter((event) => event.card === target && ["discarded", "killed"].includes(event.type))
          .map((event) => event.type),
      ).toEqual(["killed"]);
    }
    const immediate = riftboundActionPresentations(accepted);
    expect(immediate.filter((entry) => entry.card === target).map((entry) => entry.action)).toEqual(
      lethal ? ["damage", "destroy"] : ["damage"],
    );
    expect(immediate.filter((entry) => entry.action === "draw")).toEqual([]);
    game.settle({ triggerOrder: "listed" });
    const outcomes = riftboundActionPresentations(game.state.events.slice(start));
    expect(outcomes.filter((entry) => entry.action === "draw")).toHaveLength(lethal ? 1 : 0);
    if (lethal) {
      const kill = outcomes.findIndex((entry) => entry.action === "destroy");
      const draw = outcomes.findIndex((entry) => entry.action === "draw");
      expect(draw).toBeGreaterThan(kill);
      expect(outcomes[draw]).toMatchObject({ recipe: "transfer", cue: "card.draw" });
    }
  },
);

it.each([false, true])(
  "Get Excited waits for a confirmed discard before its hit (empty=%s)",
  (empty) => {
    const spell = "ogn-008-298",
      payment = "ogn-229-298",
      unit = "ogn-088-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: empty ? [spell] : [spell, payment],
          board: Array.from({ length: 6 }, () => ({ cardId: "ogn-007-298" })),
        },
        p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
      },
      fields,
    );
    const target = game.id("p2", unit);
    const cost = getGameplayCard(spell).cost;
    game.playerOne
      .energy(cost.energy)
      .power("ogn-007-298", cost.power)
      .play(spell, { targets: [[target]] });
    const start = game.state.events.length;
    game.resolveChain();
    expect(
      riftboundActionPresentations(game.state.events.slice(start)).filter(
        (entry) => entry.action === "damage",
      ),
    ).toEqual([]);
    if (empty) {
      expect(game.state.prompt).toBeUndefined();
      return;
    }
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "discard" });
    const discarded = game.id("p1", payment, "hand");
    game.playerOne.chooseCards([discarded]);
    const outcomes = riftboundActionPresentations(game.state.events.slice(start));
    expect(
      outcomes
        .filter((entry) => entry.card === discarded || entry.card === target)
        .map(({ action, cue }) => ({ action, cue })),
    ).toEqual([
      { action: "discard", cue: "card.discard" },
      { action: "damage", cue: "combat.hit" },
    ]);
  },
);

it("Progress Day keeps four distinct draw contacts in accepted order", () => {
  const spell = "ogn-114-298",
    rune = "ogn-089-298";
  const game = new RiftboundTestEngine({
    p1: { hand: [spell], board: Array.from({ length: 7 }, () => ({ cardId: rune })) },
  });
  const cards = game.state.players.p1.deck.slice(0, 4);
  game.playerOne.energy(6).power(rune).play(spell);
  const before = game.state;
  const start = game.state.events.length;
  game.resolveChain();
  const draws = riftboundActionPresentations(game.state.events.slice(start)).filter(
    (entry) => entry.action === "draw",
  );
  expect(draws).toHaveLength(4);
  expect(draws.every((entry) => entry.card === undefined)).toBe(true);
  expect(game.state.players.p1.hand).toEqual(cards);
  for (const viewer of ["p1", "p2"] as const) {
    const oldBoard = projectRiftboundPractice(before, viewer);
    const board = projectRiftboundPractice(game.state, viewer);
    const contacts = projectedTransferContacts(
      game.state.events.slice(start),
      oldBoard,
      board,
      1,
    ).filter((entry) => entry.cue === "card.draw");
    expect(contacts.map((entry) => entry.target)).toEqual(board.zoneOrder["p1:hand"]);
    expect(new Set(contacts.map((entry) => entry.id)).size).toBe(4);
    if (viewer === "p2") {
      expect(
        contacts.every((entry) => entry.target && board.cards[entry.target]?.face === "down"),
      ).toBe(true);
      expect(contacts.some((entry) => cards.includes(entry.target ?? ""))).toBe(false);
    }
  }
  expect(new Set(draws.map((entry) => entry.eventId)).size).toBe(4);
  expect(draws.every((entry) => entry.recipe === "transfer" && entry.cue === "card.draw")).toBe(
    true,
  );
});

it.each(["p1", "p2"] as const)(
  "Burn gives %s's public trash arrival one shared transfer cue",
  (target) => {
    const blade = "ven-002-166";
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: blade }], deck: ["ogn-219-298"] },
        p2: { deck: ["ogn-219-298"] },
      },
      fields,
    );
    const top = game.state.players[target].deck[0]!;
    game.act("p1", {
      type: "move",
      cards: [game.id("p1", blade, "board")],
      destination: "battlefield:0",
    });
    const before = game.state;
    const start = before.events.length;
    game.act("p1", { type: "chooseTargets", targets: [[target]] });
    game.settle();
    const events = game.state.events.slice(start);
    expect(game.state.cards[top]!.zone).toBe("trash");
    expect(
      riftboundActionPresentations(events).filter((entry) => entry.card === top),
    ).toMatchObject([{ action: "move", recipe: "transfer", cue: "card.move", player: target }]);
    expect(
      events.filter(
        (event) => event.card === top && ["discarded", "damage", "draw"].includes(event.type),
      ),
    ).toEqual([]);
    for (const viewer of ["p1", "p2"] as const) {
      const previous = projectRiftboundPractice(before, viewer);
      const next = projectRiftboundPractice(game.state, viewer);
      expect(previous.cards[top]).toBeUndefined();
      expect(next.cards[top]).toMatchObject({ zone: "discard", ownerId: target });
      const contacts = projectedTransferContacts(events, previous, next, 12).filter(
        (contact) => contact.target === top,
      );
      expect(contacts).toEqual([
        {
          id: `12:${events.find((event) => event.type === "burned")!.sequence}`,
          target: top,
          renderer: "cards",
          cue: "card.move",
        },
      ]);
    }
  },
);

it("records authoritative arrival values before later damage can change the board", () => {
  const game = new RiftboundTestEngine({
    p1: {
      hand: ["ogn-136-298"],
      board: Array.from({ length: 10 }, () => ({ cardId: "ogn-126-298" })),
    },
  });
  game.playerOne.energy(getGameplayCard("ogn-136-298").cost.energy).play("ogn-136-298");
  game.settle();
  const id = game.id("p1", "ogn-136-298");
  const entry = game.state.events.find((event) => event.type === "played" && event.card === id)!;
  expect(entry.arrival).toEqual({
    damage: 0,
    buff: 0,
    ready: game.state.cards[id]!.ready,
    stunned: false,
    empowered: 0,
    might: game.might(id),
  });
});

it("uses one decrease cue for an engine-backed Stupefy canonical-first reduction", () => {
  const spell = "ogn-095-298";
  const runes = [
    "ogn-007-298",
    "ogn-042-298",
    "ogn-089-298",
    "ogn-126-298",
    "ogn-166-298",
    "ogn-214-298",
  ];
  const game = new RiftboundTestEngine(
    {
      p1: {
        hand: [spell],
        board: runes.flatMap((cardId) => Array.from({ length: 6 }, () => ({ cardId }))),
      },
      p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
    },
    fields,
  );
  const target = game.id("p2", "ogn-088-298");
  const cost = getGameplayCard(spell).cost;
  game.playerOne.energy(cost.energy);
  if (cost.power)
    game.playerOne.power(
      runes.find((id) => getGameplayCard(id).domains.includes(cost.domains[0]))!,
      cost.power,
    );
  const start = game.state.events.length;
  game.playerOne.play(spell, { targets: [[target]] });
  game.settle({ triggerOrder: "listed" });
  const events = game.state.events.slice(start);
  const stats = events.filter(
    (event) => event.card === target && ["mightChanged", "mightReduced"].includes(event.type),
  );
  expect(stats.map((event) => event.type)).toEqual(["mightChanged", "mightReduced"]);
  expect(stats[0]?.source).toBe(game.id("p1", spell));
  expect(
    riftboundActionPresentations(events)
      .filter((entry) => entry.card === target && entry.recipe === "stat")
      .map((entry) => entry.cue),
  ).toEqual(["stat.decrease"]);
});
