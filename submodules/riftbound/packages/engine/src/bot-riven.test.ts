import { describe, expect, it } from "vitest";
import { createRiftboundExpert } from "./bot.ts";
import { RiftboundTestEngine, type FixtureCard } from "./test-engine.ts";
import { candidateActions } from "./actions.ts";
import { rivenBlitzcrankTarget } from "./bot-riven-blitzcrank.ts";
import { might, units } from "./queries.ts";
import { applyAction, previewPlayPrice } from "./reducer.ts";
import { rivenChampionPlan } from "./bot-riven-champion.ts";
import { rivenGoldDraw } from "./bot-riven-draw.ts";
import { tournamentDecks } from "./practice-decks.ts";
import { createGame } from "./setup.ts";

describe("Baron payment costs", () => {
  it.each([
    { field: "ogn-278-298", herons: 0, energy: 10, chaos: 3 },
    { field: "ogn-278-298", herons: 1, energy: 8, chaos: 1 },
    { field: "ogn-278-298", herons: 2, energy: 6, chaos: 0 },
    { field: "rad-163-167", herons: 0, energy: 9, chaos: 3 },
    { field: "rad-163-167", herons: 1, energy: 7, chaos: 1 },
  ])(
    "funds Baron's native price at $field with $herons Astral Herons",
    ({ field, herons, energy, chaos }) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            legend: "rad-149-167",
            hand: herons ? ["ogn-219-298", "unl-147-219"] : ["unl-147-219"],
            board: [
              { cardId: "ogn-044-298", location: "battlefield:0", ready: false },
              ...Array.from({ length: herons }, () => ({
                cardId: "ven-044-166",
                location: "battlefield:0",
                ready: false,
              })),
              ...Array.from({ length: herons ? 4 : 0 }, () => ({ cardId: "ogn-042-298" })),
              ...Array.from({ length: energy }, () => ({ cardId: "ogn-166-298" })),
            ],
          },
          p2: { board: [{ cardId: "ogn-044-298", location: "battlefield:1" }] },
        },
        [field, "ogn-278-298"],
      );
      if (herons) {
        game.playerOne.energy(4).play("ogn-219-298", { location: "p1:base" });
        game.settle({ triggerOrder: "listed" });
        expect(game.state.players.p1.nextCardDiscounts).toHaveLength(herons);
      }
      const baron = game.id("p1", "unl-147-219", "hand");
      const decision = createRiftboundExpert({ maxNodes: 40, groupPayments: true })(game.state);
      const actions = decision.actions ?? [decision.action];
      expect(actions.filter((a) => a.type === "rune" && a.mode === "energy")).toHaveLength(energy);
      expect(actions.filter((a) => a.type === "rune" && a.mode === "power")).toHaveLength(chaos);
      expect(actions.at(-1)).toMatchObject({
        type: "play",
        card: baron,
        location: "battlefield:0",
      });
      expect(decision.nodes).toBeGreaterThanOrEqual(actions.length + 1);
      expect(decision.nodes).toBeLessThanOrEqual(40);
      for (const action of actions) game.playerOne.act(action);
      expect(game.state.cards[baron]).toMatchObject({ zone: "board", location: "battlefield:2" });
      expect(game.state.players.p1.energy).toBe(0);
      expect(Object.values(game.state.players.p1.power).every((n) => n === 0)).toBe(true);
      expect(game.state.players.p1.nextCardDiscounts ?? []).toHaveLength(0);
    },
  );
});

describe("Baron deployment", () => {
  it("funds Baron's new battlefield before ending an empty Riven turn", () => {
    // Seed 75629, P2 turn ten: no friendly units, a tied game, Baron in hand.
    const game = new RiftboundTestEngine({
      p1: {
        legend: "rad-149-167",
        points: 2,
        hand: ["unl-147-219"],
        board: [
          ...Array.from({ length: 5 }, () => ({ cardId: "ogn-042-298" })),
          ...Array.from({ length: 5 }, () => ({ cardId: "ogn-166-298" })),
        ],
      },
      p2: { points: 2, board: [{ cardId: "ogn-044-298", location: "battlefield:0" }] },
    });
    const baron = game.id("p1", "unl-147-219", "hand");
    const decide = createRiftboundExpert({ maxNodes: 40 });
    let energy = 0,
      power = 0,
      retained = 0;
    while (game.state.cards[baron].zone === "hand" && energy + power <= 13) {
      const decision = decide(JSON.parse(JSON.stringify(game.state)));
      expect(decision.nodes).toBeLessThanOrEqual(40);
      if (decision.continuation) retained++;
      if (decision.action.type === "rune") {
        if (decision.action.mode === "energy") energy++;
        else power++;
      } else {
        expect(decision.action).toMatchObject({ type: "play", card: baron });
      }
      game.playerOne.act(decision.action);
    }
    expect({ energy, power, retained }).toEqual({ energy: 10, power: 3, retained: 13 });
    expect(game.state.cards[baron]).toMatchObject({ zone: "board", location: "battlefield:2" });
    game.settle({ triggerOrder: "listed", showdown: true });
    expect(game.state.battlefields[2]).toMatchObject({ cardId: "unl-t01", controller: "p1" });
    expect(game.state.players.p1.points).toBe(3);
  });
});

describe("Blade of the Exile", () => {
  const blade = "rad-150-167";
  const innovator = "rad-105-167";
  const rune = "ogn-166-298";

  it.each([
    { profile: "quick", maxNodes: 40 },
    {
      profile: "review",
      maxNodes: 768,
      depth: 6,
      beamWidth: 3,
      candidatesPerNode: 24,
      reviewSafety: true,
      equipmentDevelopment: true,
    },
  ])(
    "uses Blade to deny the opposing winning hold in $profile",
    ({ profile: _profile, ...options }) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            legend: "rad-149-167",
            points: 6,
            hand: [blade, "rad-107-167"],
            deck: Array(15).fill("ogn-045-298"),
            board: [
              { cardId: innovator, location: "battlefield:1" },
              ...Array.from({ length: 6 }, () => ({ cardId: rune })),
            ],
          },
          p2: {
            points: 7,
            deck: Array(15).fill("ogn-045-298"),
            board: [{ cardId: "ogn-218-298", location: "battlefield:0" }],
          },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      const carrier = game.id("p1", innovator, "board");
      const equipment = game.id("p1", blade, "hand");
      const bots = { p1: createRiftboundExpert(options), p2: createRiftboundExpert(options) };
      const turn = game.state.turn;
      let crossed = false;
      for (let i = 0; i < 32 && !game.state.winner && game.state.turn === turn; i++) {
        const state = game.state;
        const player = state.prompt?.player ?? state.priority;
        const { action, nodes } = bots[player](state);
        expect(nodes).toBeLessThanOrEqual(options.maxNodes);
        if (action.type === "move" && action.cards.includes(carrier)) {
          expect(state.cards[equipment].attachedTo?.id).toBe(carrier);
          expect(state.cards[carrier].location).toBe("battlefield:1");
          expect(action.destination).toBe("battlefield:0");
          crossed = true;
        }
        game.act(player, action);
      }
      expect(crossed).toBe(true);
      expect(game.state.turn).toBeGreaterThan(turn);
      expect(game.state.battlefields[0]!.controller).toBe("p1");
      expect([game.playerOne.state.points, game.playerTwo.state.points]).toEqual([7, 7]);
    },
  );

  it("spends only one Energy on a Blade discounted by Astral Heron", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: "rad-149-167",
          points: 5,
          hand: ["ogn-219-298", blade],
          board: [
            { cardId: "ven-044-166", location: "battlefield:1", ready: false },
            ...Array.from({ length: 5 }, () => ({ cardId: rune })),
          ],
        },
        p2: { points: 6, board: [{ cardId: "ogn-218-298", location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    game.playerOne.energy(4).play("ogn-219-298", { location: "p1:base" });
    game.settle({ triggerOrder: "listed" });
    expect(game.state.players.p1.nextCardDiscounts).toHaveLength(1);
    const card = game.id("p1", blade, "hand");
    const decision = createRiftboundExpert({ maxNodes: 40, groupPayments: true })(game.state);
    const actions = decision.actions ?? [decision.action];
    expect(actions).toEqual([
      { type: "rune", card: game.ids("p1", rune, "board")[4], mode: "energy" },
      { type: "play", card, location: "p1:base" },
    ]);
    for (const action of actions) game.playerOne.act(action);
    expect(game.state.cards[card].zone).toBe("board");
    expect(game.ids("p1", rune, "board")).toHaveLength(5);
  });
});

describe("Blitzcrank targets", () => {
  const calm = "ogn-042-298";
  const blitzcrank = "ogn-067-298";
  const opponent = "rad-114-167";

  function playBlitzcrank(enemyCards: string[]) {
    const game = new RiftboundTestEngine({
      p1: {
        legend: "rad-149-167",
        hand: [blitzcrank],
        board: [
          { cardId: "rad-105-167", location: "battlefield:0" },
          ...Array.from({ length: 6 }, () => ({ cardId: calm })),
        ],
      },
      p2: { board: enemyCards.map((cardId) => ({ cardId })) },
    });
    game.playerOne.energy(5).power(calm, 1).play(blitzcrank, { location: "battlefield:0" });
    expect(game.state.prompt?.type).toBe("targets");
    return game;
  }

  it.each([40, 768])("pulls the last enemy into a defended field in %i nodes", (maxNodes) => {
    const game = playBlitzcrank([opponent]);
    const decision = createRiftboundExpert({ maxNodes, reviewSafety: maxNodes > 40 })(game.state);
    expect(decision.action).toEqual({
      type: "chooseTargets",
      targets: [[game.id("p2", opponent)]],
    });
    expect(decision.nodes).toBeLessThanOrEqual(maxNodes);
    game.playerOne.act(decision.action);
    for (
      let step = 0;
      step < 15 && (game.state.prompt || game.state.chain.length || game.state.showdown);
      step++
    ) {
      const actor = game.state.prompt?.player ?? game.state.priority;
      if (game.state.prompt) {
        const action = candidateActions(game.state, actor).next().value;
        if (!action) throw new Error("Missing native prompt choice");
        game.act(actor, action);
      } else game.pass();
    }
    expect(units(game.state, "p2")).toHaveLength(0);
    expect(game.state.battlefields[0]?.controller).toBe("p1");
  });

  it("leaves multiple enemy targets to the normal combat search", () => {
    const game = playBlitzcrank([opponent, "ogn-044-298"]);
    let probes = 0;
    expect(
      rivenBlitzcrankTarget(game.state, "p1", (state, actor, action) => {
        probes++;
        return applyAction(state, actor, action);
      }),
    ).toBeUndefined();
    expect(probes).toBe(0);
  });

  it("defers when the only enemy survives combat", () => {
    const game = playBlitzcrank(["ogn-142-298"]);
    expect(rivenBlitzcrankTarget(game.state, "p1", applyAction)).toBeUndefined();
  });
});

describe("chosen champion deployment", () => {
  const riven = "rad-114-167",
    circle = "rad-163-167",
    plain = "ogn-278-298";
  const calm = "ogn-042-298",
    chaos = "ogn-166-298";
  function position(fields: string[], runes: string[], points = 1, hand: string[] = []) {
    return new RiftboundTestEngine(
      {
        p1: {
          legend: "rad-149-167",
          champion: riven,
          hand,
          points,
          board: [
            { cardId: "rad-105-167", location: "battlefield:0", ready: false },
            { cardId: "rad-105-167", location: "battlefield:1", ready: false },
            ...runes.map((cardId) => ({ cardId })),
          ],
        },
        p2: { points: 3 },
      },
      fields,
    );
  }
  const four = [calm, calm, calm, chaos];

  it.each([40, 768])("pays the local discount on the second field within %i nodes", (maxNodes) => {
    const game = position([plain, circle], four);
    const champion = game.state.players.p1.chosenChampion!;
    const decision = createRiftboundExpert({
      maxNodes,
      reviewSafety: maxNodes > 40,
      groupPayments: true,
    })(game.state);
    const actions = decision.actions ?? [decision.action];
    expect(actions.filter((a) => a.type === "rune" && a.mode === "energy")).toHaveLength(4);
    expect(actions.filter((a) => a.type === "rune" && a.mode === "power")).toHaveLength(1);
    expect(actions.at(-1)).toEqual({ type: "play", card: champion, location: "battlefield:1" });
    expect(decision.nodes).toBeLessThanOrEqual(maxNodes);
    for (const action of actions) game.playerOne.act(action);
    expect(game.state.cards[champion]).toMatchObject({
      zone: "board",
      location: "battlefield:1",
      ready: true,
    });
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.power.chaos).toBe(0);
  });

  it.each([
    { field: plain, runes: four, points: 1 },
    { field: circle, runes: [calm, calm, calm, calm], points: 1 },
    { field: circle, runes: four, points: 3 },
  ])(
    "skips an unfunded or unnecessary deployment with $field, $runes, $points",
    ({ field, runes, points }) => {
      const game = position([field, plain], runes, points);
      const before = structuredClone(game.state);
      const plan = rivenChampionPlan(game.state, "p1", applyAction, (action) =>
        previewPlayPrice(game.state, "p1", action),
      );
      expect(plan).toBeUndefined();
      expect(game.state).toEqual(before);
    },
  );

  it("cannot use a field discount that an earlier play spent", () => {
    const keeper = "ogn-044-298";
    const game = position([circle, plain], [...four, calm], 1, [keeper]);
    game.playerOne.energy(1).play(keeper, { location: "battlefield:0" });
    game.settle({ triggerOrder: "listed" });
    const action = {
      type: "play" as const,
      card: game.state.players.p1.chosenChampion!,
      location: "battlefield:0" as const,
    };
    expect(previewPlayPrice(game.state, "p1", action)).toEqual({ energy: 5, power: 1 });
    expect(
      rivenChampionPlan(game.state, "p1", applyAction, (candidate) =>
        previewPlayPrice(game.state, "p1", candidate),
      ),
    ).toBeUndefined();
  });
});

describe("Discipline targets", () => {
  it("gives Discipline's Might to attacking Riven across from Evelynn", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          points: 3,
          hand: ["sfd-145-221"],
          board: [
            { cardId: "unl-141-219", location: "battlefield:0" },
            ...Array.from({ length: 5 }, () => ({ cardId: "ogn-166-298" })),
          ],
        },
        p2: {
          legend: "rad-149-167",
          points: 5,
          hand: ["ogn-058-298", "ogn-169-298", "ogn-045-298"],
          board: [
            { cardId: "rad-114-167" },
            { cardId: "rad-105-167", location: "battlefield:1" },
            ...Array.from({ length: 5 }, () => ({ cardId: "ogn-042-298" })),
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    game.playerOne.endTurn();
    game.settle();
    const riven = game.id("p2", "rad-114-167", "board");
    game.playerTwo.energy(2).act({ type: "move", cards: [riven], destination: "battlefield:0" });
    const state = game.state;
    const before = might(state, state.cards[riven]);
    const discipline = game.id("p2", "ogn-058-298", "hand");
    const decision = createRiftboundExpert({ maxNodes: 40 })(state);
    expect(decision.nodes).toBeLessThanOrEqual(40);
    expect(decision.action).toMatchObject({ type: "play", card: discipline, targets: [[riven]] });
    game.playerTwo.act(decision.action);
    game.settle();
    expect(might(game.state, game.state.cards[riven])).toBe(before + 2);
  });
});

describe("Gold and card draw", () => {
  const goodStuff = "rad-106-167",
    gold = "unl-t05",
    calm = "ogn-042-298";
  const discard = "ogn-058-298",
    plain = "ogn-278-298",
    circle = "rad-163-167";
  function position({
    field = plain,
    energy = 3,
    goldId = gold,
    goldReady = true,
    controlled = true,
    deck = ["ogn-199-298", "ven-044-166", "rad-105-167"],
  } = {}) {
    return new RiftboundTestEngine(
      {
        p1: {
          legend: "rad-149-167",
          hand: [goodStuff, discard, "ogn-045-298"],
          deck,
          board: [
            { cardId: goldId, ready: goldReady },
            ...(controlled
              ? [{ cardId: "rad-105-167", location: "battlefield:0" as const, ready: false }]
              : []),
            ...Array.from({ length: energy }, () => ({ cardId: calm })),
          ],
        },
        p2: { board: [{ cardId: "ogn-044-298", location: "battlefield:1" }] },
      },
      [field, plain],
    );
  }

  it.each([
    { field: plain, energy: 3, goldId: gold },
    { field: circle, energy: 2, goldId: "sfd-t03" },
  ])("uses Gold and the native $field price to refill the hand", ({ field, energy, goldId }) => {
    const game = position({ field, energy, goldId });
    const gear = game.id("p1", goodStuff, "hand"),
      coin = game.id("p1", goldId, "board");
    const decide = createRiftboundExpert({ maxNodes: 768, reviewSafety: true });
    const first = decide(game.state);
    expect(first.action).toMatchObject({ type: "activate", card: coin, costs: [[coin]] });
    expect(first.nodes).toBeLessThanOrEqual(9);
    game.playerOne.act(first.action);
    for (let i = 0; i < energy; i++) {
      const next = decide(game.state);
      expect(next.action).toMatchObject({ type: "rune", mode: "energy" });
      expect(next.continuation).toBe(true);
      game.playerOne.act(next.action);
    }
    const play = decide(game.state);
    expect(play.action).toEqual({ type: "play", card: gear, location: "battlefield:0" });
    game.playerOne.act(play.action);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "discard" });
    game.playerOne.chooseCards([game.id("p1", discard, "hand")]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.cards[gear]).toMatchObject({ zone: "board", location: "battlefield:0" });
    expect(game.state.cards[coin].zone).not.toBe("board");
    const hand = game.state.players.p1.hand.map((id) => game.state.cards[id].cardId);
    expect(hand.sort()).toEqual(
      ["ogn-045-298", "ogn-199-298", "ven-044-166", "rad-105-167"].sort(),
    );
  });

  it.each([
    { goldReady: false },
    { energy: 2 },
    { controlled: false },
    { deck: ["ogn-199-298", "ven-044-166"] },
  ])("keeps the Gold if the draw is unavailable with %o", (opts) => {
    const game = position(opts);
    const before = structuredClone(game.state);
    expect(
      rivenGoldDraw(game.state, "p1", applyAction, (a) => previewPlayPrice(game.state, "p1", a)),
    ).toBeUndefined();
    expect(game.state).toEqual(before);
  });
});

describe("Reckless Innovator", () => {
  const options = {
    maxNodes: 768,
    depth: 6,
    beamWidth: 3,
    candidatesPerNode: 24,
    reviewSafety: true,
  };
  const chaos = "ogn-166-298",
    gold = "unl-t05",
    innovator = "rad-105-167";
  function position(resources: FixtureCard[], floatChaos = false) {
    const game = new RiftboundTestEngine({
      p1: {
        legend: "rad-149-167",
        board: [{ cardId: innovator }, ...resources],
        deck: ["unl-147-219", "unl-147-219"],
      },
    });
    if (floatChaos) game.playerOne.power(chaos, 1);
    game.playerOne.move([innovator], "battlefield:0");
    game.settle();
    return game;
  }

  it("takes Gold when Innovator's draw cannot be funded", () => {
    const game = position([{ cardId: gold, ready: false }]);
    const before = game.ids("p1", gold, "board").length;
    const decision = createRiftboundExpert(options)(game.state);
    expect(decision.nodes).toBe(1);
    expect(decision.action).toMatchObject({ type: "chooseTargets", modes: [0] });
    game.playerOne.act(decision.action);
    game.settle({ showdown: true });
    expect(game.ids("p1", gold, "board")).toHaveLength(before + 1);
  });

  it("draws with floating Chaos Power and accepts an available Gold as a possible source", () => {
    const game = position([{ cardId: chaos }], true);
    const decide = createRiftboundExpert(options);
    const choice = decide(game.state);
    expect(choice.action).toMatchObject({ type: "chooseTargets", modes: [1] });
    game.playerOne.act(choice.action);
    game.settle();
    const pay = decide(game.state);
    expect(pay.action).toEqual({ type: "payEffect", pay: true });
    game.playerOne.act(pay.action);
    expect(game.state.players.p1.hand).toHaveLength(1);
    const additive = position([{ cardId: gold, ready: true }]);
    expect(decide(additive.state).nodes).toBeGreaterThan(1);
    additive.playerOne.chooseTargets([], { modes: [1] });
    const source = additive.id("p1", gold, "board");
    additive.playerOne.activate(source, 0, { costs: [[source]] });
    additive.settle();
    additive.playerOne.act({ type: "payEffect", pay: true });
    expect(additive.state.players.p1.hand).toHaveLength(1);
  });
});

describe("opening hands", () => {
  it.each([
    { seed: 3209050, replace: ["ven-044-166"] },
    { seed: 7249232, replace: ["unl-150-219"] },
    { seed: 5887658, replace: ["sfd-145-221", "unl-147-219"] },
  ])(
    "keeps early attackers and their Blade in Riven's opening hand on $seed",
    ({ seed, replace }) => {
      const deck = tournamentDecks["manila-riven"]!;
      const state = createGame({ players: [deck, deck], firstPlayer: "p1", seed });
      const decide = createRiftboundExpert({ maxNodes: 40 });
      const choice = decide(state);
      expect(choice.action.type).toBe("mulligan");
      if (choice.action.type !== "mulligan") throw new Error("Expected a mulligan");
      expect(choice.action.cards.map((id) => state.cards[id].cardId)).toEqual(replace);
      expect(choice.nodes).toBe(1);
      expect(applyAction(state, "p1", choice.action).ok).toBe(true);
      const reversed = structuredClone(state);
      reversed.players.p1.deck.reverse();
      expect(createRiftboundExpert({ maxNodes: 40 })(reversed).action).toEqual(choice.action);
    },
  );
});
