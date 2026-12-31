import { describe, expect, it } from "vitest";
import { createRiftboundExpert } from "./bot.ts";
import { RiftboundTestEngine } from "./test-engine.ts";
import { charmExposesHolder, vexReserveValue } from "./bot-vex-plan.ts";
import { applyAction, inspectActionPayment, previewPlayPrice } from "./reducer.ts";
import { board, definition, units } from "./queries.ts";
import { type Action, type GameState, type PlayerId } from "./types.ts";
import { findWinningOpenConquest } from "./bot-scoring-plan.ts";
import { vexReviewMulligan } from "./bot-vex-mulligan.ts";
import { tournamentDecks } from "./practice-decks.ts";
import { createGame } from "./setup.ts";

const boots = "sfd-133-221";
const deckhand = "ogn-176-298";
const legend = "unl-193-219";

describe("Boots payment costs", () => {
  const heron = "ven-044-166";
  const checks = [
    { maxNodes: 40, herons: 1, remaining: 1, enemyPoints: 7 },
    { maxNodes: 768, herons: 2, remaining: 0, enemyPoints: 4 },
  ] as const;
  it.each(checks)(
    "pays $remaining Energy for Boots after $herons Heron triggers",
    ({ maxNodes, herons, remaining, enemyPoints }) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            legend: "unl-193-219",
            hand: ["ogn-219-298", boots],
            points: 7,
            board: [
              ...Array.from({ length: herons }, () => ({
                cardId: heron,
                location: "battlefield:0" as const,
              })),
              ...Array.from({ length: 8 }, () => ({ cardId: "ogn-166-298" })),
            ],
          },
          p2: {
            points: enemyPoints,
            board: [{ cardId: "ven-099-166", location: "battlefield:1" }],
          },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      game.playerOne.energy(4).play("ogn-219-298", { location: "p1:base" });
      game.settle({ triggerOrder: "listed" });
      expect(game.state.players.p1.nextCardDiscounts).toHaveLength(herons);
      const card = game.id("p1", boots, "hand");
      const expert = createRiftboundExpert({
        maxNodes,
        reviewSafety: maxNodes === 768,
        groupPayments: true,
      });
      const result = expert(game.state);
      const actions = result.actions ?? [result.action];
      expect(actions.at(-1)).toMatchObject({ type: "play", card });
      expect(actions.filter((a) => a.type === "rune" && a.mode === "energy")).toHaveLength(
        remaining,
      );
      expect(result.nodes).toBeLessThanOrEqual(maxNodes);
      for (const action of actions) game.playerOne.act(action);
      expect(game.state.cards[card].zone).toBe("board");
      expect(game.state.players.p1.energy).toBe(0);
    },
  );
});

describe("Charm targets", () => {
  const charm = "ogn-043-298";
  const swap = "sfd-145-221";
  const abandon = "unl-131-219";
  const calm = "ogn-042-298";
  const chaos = "ogn-166-298";

  it.each([
    { enemyRunes: [chaos, chaos, calm], ownCounter: null, danger: true },
    { enemyRunes: [chaos, chaos], ownCounter: null, danger: false },
    { enemyRunes: [chaos, chaos, calm], ownCounter: abandon, danger: false },
    { enemyRunes: [chaos, chaos, calm], ownCounter: "sfd-045-221", danger: false },
  ])(
    "checks actual Switcheroo payment with $enemyRunes and counter availability $ownCounter",
    ({ enemyRunes, ownCounter, danger }) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            legend: "unl-193-219",
            hand: ownCounter ? [charm, ownCounter] : [charm],
            board: [
              { cardId: "sfd-057-221", location: "battlefield:1" },
              ...[calm, calm, chaos, chaos].map((cardId) => ({ cardId })),
            ],
          },
          p2: {
            hand: [swap],
            board: [
              { cardId: "unl-141-219", location: "battlefield:0" },
              ...enemyRunes.map((cardId) => ({ cardId })),
            ],
          },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      game.playerOne.energy(1).power(calm);
      const before = game.state;
      const action: Extract<Action, { type: "play" }> = {
        type: "play",
        card: game.id("p1", charm),
        targets: [[game.id("p2", "unl-141-219")]],
        destinations: ["battlefield:1"],
        location: "p1:base",
      };
      game.playerOne.act(action);
      let quote: ReturnType<typeof previewPlayPrice>;
      const play = (
        position: GameState,
        seat: PlayerId,
        spell: Extract<Action, { type: "play" }>,
      ) => {
        if (position.cards[spell.card].cardId === swap) {
          expect(position.showdown?.location).toBe("battlefield:1");
          expect(position.priority).toBe("p2");
          quote = previewPlayPrice(position, seat, spell);
        }
        let state = position;
        for (let n = 0; n < 12; n++) {
          const {
            result,
            shortfall,
            preferredPowerDomains: domains,
          } = inspectActionPayment(state, seat, spell, { includeActionMetadata: true });
          if (result.ok) return result.state;
          if (!shortfall) return;
          const rune = board(state, seat)
            .filter(
              (c) =>
                definition(c).kind === "rune" &&
                (shortfall === "energy"
                  ? c.ready
                  : !domains?.length || definition(c).domains.some((d) => domains.includes(d))),
            )
            .sort((a, b) => Number(a.ready) - Number(b.ready))[0];
          if (!rune) return;
          const paid = applyAction(state, seat, { type: "rune", card: rune.id, mode: shortfall });
          if (!paid.ok) return;
          state = paid.state;
        }
      };
      const risk = charmExposesHolder(
        before,
        game.state,
        "p1",
        action,
        (s) => {
          const r = applyAction(s, s.priority, { type: "pass" });
          return r.ok ? r.state : undefined;
        },
        play,
      );
      expect(quote).toEqual({ energy: 2, power: 3 });
      expect(risk).toBe(danger);
    },
  );
});

describe("Sneaky Deckhand deployment", () => {
  const student = "ogn-103-298";
  const rune = "ogn-042-298";
  const limits = [
    { maxNodes: 40 },
    { maxNodes: 768, reviewSafety: true, depth: 6, beamWidth: 3, candidatesPerNode: 24 },
  ];

  function conquestFixture(defended = false, reserve = false, lastField = "ogn-278-298") {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: "unl-193-219",
          hand: [deckhand],
          points: 6,
          board: [
            { cardId: student },
            ...(reserve ? [{ cardId: student }] : []),
            ...Array.from({ length: 3 }, () => ({ cardId: rune })),
          ],
        },
        p2: defended ? { board: [{ cardId: student, location: "battlefield:1" }] } : {},
      },
      ["ogn-278-298", lastField],
    );
    game.playerOne.move([game.id("p1", student, "board")], "battlefield:0");
    game.settle({ showdown: true, triggerOrder: "listed" });
    expect(game.playerOne.state.points).toBe(7);
    expect(game.playerOne.state.scored).toEqual(["battlefield:0"]);
    return game;
  }

  it.each(limits)(
    "pays one missing Energy and deploys Deckhand for the last point at $maxNodes nodes",
    (options) => {
      const game = conquestFixture();
      const runes = game.ids("p1", rune, "board");
      for (const card of runes.slice(0, 2))
        game.playerOne.act({ type: "rune", card, mode: "energy" });
      const target = game.id("p1", deckhand, "hand");
      const play = { type: "play", card: target, location: "battlefield:1" } as const;
      expect(game.attempt("p1", play).ok).toBe(false);
      const expert = createRiftboundExpert(options);
      const payment = expert(game.state);
      expect(payment.nodes).toBeLessThanOrEqual(options.maxNodes);
      expect(payment.action).toEqual({ type: "rune", card: runes[2], mode: "energy" });
      game.playerOne.act(payment.action);
      const deploy = expert(game.state);
      expect(deploy.nodes).toBeLessThanOrEqual(options.maxNodes);
      expect(deploy).toMatchObject({ continuation: true, action: play });
      game.playerOne.act(deploy.action);
      game.settle({ showdown: true, triggerOrder: "listed" });
      expect(game.state.winner).toBe("p1");
      expect(game.playerOne.state.points).toBe(8);
    },
  );

  it("uses the two-Energy price at Hunters' Circle before spending a third rune", () => {
    const game = conquestFixture(false, false, "rad-163-167");
    const runes = game.ids("p1", rune, "board");
    for (const card of runes.slice(0, 2))
      game.playerOne.act({ type: "rune", card, mode: "energy" });
    const action = createRiftboundExpert({ maxNodes: 40 })(game.state).action;
    expect(action).toEqual({
      type: "play",
      card: game.id("p1", deckhand, "hand"),
      location: "battlefield:1",
    });
    game.playerOne.act(action);
    game.settle({ showdown: true, triggerOrder: "listed" });
    expect(game.state.winner).toBe("p1");
    expect(game.card(runes[2]!).ready).toBe(true);
  });

  it("keeps a winning movement ahead of funding Deckhand", () => {
    const game = conquestFixture(false, true);
    expect(createRiftboundExpert({ maxNodes: 40 })(game.state).action).toMatchObject({
      type: "move",
      destination: "battlefield:1",
    });
  });

  it("does not fund Deckhand when the only unscored field has a defender", () => {
    const game = conquestFixture(true);
    expect(findWinningOpenConquest(game.state, "p1", applyAction)).toBeUndefined();
    expect(
      game.attempt("p1", {
        type: "play",
        card: game.id("p1", deckhand, "hand"),
        location: "battlefield:1",
      }).ok,
    ).toBe(false);
  });
});

describe("holding battlefields", () => {
  const chaosRune = "ogn-166-298";
  const fields = ["ogn-278-298", "ogn-278-298"];
  const limits = [
    { maxNodes: 40 },
    { maxNodes: 768, reviewSafety: true, depth: 6, beamWidth: 3, candidatesPerNode: 24 },
  ];

  it.each(limits)(
    "develops Deckhand on the open field while behind at $maxNodes nodes",
    (options) => {
      const deckhand = "ogn-176-298";
      const game = new RiftboundTestEngine(
        {
          p1: {
            legend,
            hand: [deckhand],
            board: Array.from({ length: 4 }, () => ({ cardId: chaosRune })),
          },
          p2: { points: 1, board: [{ cardId: "unl-053-219", location: "battlefield:0" }] },
        },
        fields,
      );
      const expert = createRiftboundExpert(options);
      const card = game.id("p1", deckhand);
      for (let i = 0; i < 4; i++) {
        const decision = expert(game.state);
        expect(decision.nodes).toBeLessThanOrEqual(options.maxNodes);
        expect(decision.action).toMatchObject(
          i < 3
            ? { type: "rune", mode: "energy" }
            : { type: "play", card, location: "battlefield:1" },
        );
        game.playerOne.act(decision.action);
      }
      game.settle({ showdown: true });
      expect(game.playerOne.state.points).toBe(1);
      expect(game.state.battlefields[1]?.controller).toBe("p1");
    },
  );

  it.each(limits)(
    "returns the final defender and reclaims the battlefield at $maxNodes nodes",
    (options) => {
      const rebuke = "ogn-172-298";
      const soldier = "ven-099-166";
      const vex = "unl-150-219";
      const game = new RiftboundTestEngine(
        {
          p1: {
            legend,
            hand: [rebuke],
            points: 6,
            board: [
              { cardId: soldier },
              { cardId: soldier },
              ...Array.from({ length: 4 }, () => ({ cardId: chaosRune })),
            ],
          },
          p2: { points: 7, board: [{ cardId: vex, location: "battlefield:1" }] },
        },
        fields,
      );
      game.playerOne.move([game.ids("p1", soldier, "board")[0]!], "battlefield:0");
      game.settle({ showdown: true });
      expect(game.playerOne.state.points).toBe(7);
      const target = game.id("p2", vex);
      const expert = createRiftboundExpert(options);
      for (let i = 0; i < 20 && !game.state.winner; i++) {
        const state = game.state;
        const decision = expert(state);
        expect(decision.nodes).toBeLessThanOrEqual(options.maxNodes);
        game.act(state.prompt?.player ?? state.priority, decision.action);
      }
      expect(game.playerTwo.state.hand).toContain(target);
      expect(game.state.winner).toBe("p1");
    },
  );

  it.each(limits)(
    "uses Boots to reach and break an opposing hold at $maxNodes nodes",
    (options) => {
      const boots = "sfd-133-221";
      const carrier = "ven-044-166";
      const game = new RiftboundTestEngine(
        {
          p1: {
            legend,
            hand: [boots],
            board: [
              { cardId: carrier, location: "battlefield:0" },
              ...Array.from({ length: 4 }, () => ({ cardId: chaosRune })),
            ],
          },
          p2: { points: 7, board: [{ cardId: "ven-099-166", location: "battlefield:1" }] },
        },
        fields,
      );
      const heron = game.id("p1", carrier);
      game.playerOne.expectFailure({ type: "move", cards: [heron], destination: "battlefield:1" });
      const expert = createRiftboundExpert(options);
      for (let i = 0; i < 20 && game.state.battlefields[1]?.controller !== "p1"; i++) {
        const state = game.state;
        const decision = expert(state);
        expect(decision.nodes).toBeLessThanOrEqual(options.maxNodes);
        game.act(state.prompt?.player ?? state.priority, decision.action);
      }
      expect(game.card(game.id("p1", boots)).attachedTo?.id).toBe(heron);
      expect(game.state.battlefields[1]?.controller).toBe("p1");
    },
  );
});

describe("opening hands", () => {
  function opening(seed: number, seat: PlayerId = "p1") {
    const vex = tournamentDecks["manila-vex"]!;
    const akali = tournamentDecks["manila-akali"]!;
    const state = createGame({
      players: seat === "p1" ? [vex, akali] : [akali, vex],
      firstPlayer: "p1",
      seed,
    });
    if (seat === "p1") return state;
    const result = applyAction(state, "p1", { type: "mulligan", cards: [] });
    if (!result.ok) throw new Error(result.error);
    return result.state;
  }

  it("looks for an early bearer for Guardian Angel without looking ahead", () => {
    const state = opening(5887658);
    const review = createRiftboundExpert({ maxNodes: 768, reviewSafety: true });
    const result = review(state);
    if (result.action.type !== "mulligan") throw new Error("Missing mulligan");
    expect(result.action.cards.map((id) => state.cards[id].cardId)).toEqual([
      "ven-099-166",
      "unl-042-219",
    ]);
    expect(result.nodes).toBe(1);
    expect(applyAction(state, "p1", result.action).ok).toBe(true);
    const reversed = structuredClone(state);
    reversed.players.p1.deck.reverse();
    expect(vexReviewMulligan(reversed, "p1")).toEqual(result.action);
    const quick = createRiftboundExpert({ maxNodes: 40 })(state);
    if (quick.action.type !== "mulligan") throw new Error("Missing quick mulligan");
    expect(quick.action.cards.map((id) => state.cards[id].cardId)).toEqual(["unl-042-219"]);
  });

  it("keeps Sneaky Deckhand and Boots of Swiftness together on the first seat", () => {
    const state = opening(3);
    const pick = vexReviewMulligan(state, "p1")!;
    expect(
      state.players.p1.hand
        .filter((id) => !pick.cards.includes(id))
        .map((id) => state.cards[id].cardId),
    ).toEqual(["ogn-176-298", "sfd-133-221"]);
  });

  it("keeps the first native pair when equally rated replacements are legal", () => {
    const state = opening(3, "p2");
    expect(vexReviewMulligan(state, "p2")?.cards).toEqual(state.players.p2.hand.slice(0, 2));
  });

  it("defers to normal search with an affordable first-turn unit in either seat", () => {
    expect(vexReviewMulligan(opening(2), "p1")).toBeUndefined();
    expect(vexReviewMulligan(opening(5887658, "p2"), "p2")).toBeUndefined();
  });

  it.each([
    { seat: "p1" as const, replace: ["ogn-043-298"] },
    { seat: "p2" as const, replace: ["ogn-058-298"] },
  ])("uses normal review search when seat $seat has no Equipment", ({ seat, replace }) => {
    const state = opening(1029269917, seat);
    if (seat === "p2") {
      expect(state.players[seat].hand.map((id) => state.cards[id].cardId)).toContain("rad-106-167");
    }
    expect(vexReviewMulligan(state, seat)).toBeUndefined();
    const decision = createRiftboundExpert({
      maxNodes: 768,
      depth: 6,
      beamWidth: 3,
      candidatesPerNode: 24,
      reviewSafety: true,
      equipmentDevelopment: true,
    })(state);
    expect(decision.nodes).toBeGreaterThan(1);
    if (decision.action.type !== "mulligan") throw new Error("Missing review mulligan");
    expect(decision.action.cards.map((id) => state.cards[id].cardId)).toEqual(replace);
  });
});

describe("combat decisions", () => {
  it.each([
    { maxNodes: 40 },
    { maxNodes: 768, depth: 6, beamWidth: 3, candidatesPerNode: 24, reviewSafety: true },
  ])(
    "empowers Steel Paws and conquers for Vex's final point at $maxNodes nodes",
    (options) => {
      const paws = "ven-043-166";
      const rune = "ogn-042-298";
      const game = new RiftboundTestEngine(
        {
          p1: {
            legend: "unl-193-219",
            points: 6,
            deck: Array(10).fill("ogn-045-298"),
            board: [
              { cardId: paws },
              { cardId: "rad-107-167", location: "battlefield:0" },
              ...Array.from({ length: 7 }, () => ({ cardId: rune })),
            ],
          },
          p2: { points: 4, board: [{ cardId: "ven-099-166", location: "battlefield:1" }] },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      game.playerOne.endTurn();
      game.settle();
      game.playerTwo.endTurn();
      game.settle();
      game.playerOne.chooseTargets([], { payCost: false });
      game.settle();
      expect(game.playerOne.state.points).toBe(7);
      const carrier = game.id("p1", paws, "board");
      expect(game.might(carrier)).toBe(0);
      const decide = { p1: createRiftboundExpert(options), p2: createRiftboundExpert(options) };
      const turn = game.state.turn;
      for (let i = 0; i < 32 && !game.state.winner && game.state.turn === turn; i++) {
        const state = game.state;
        const player = state.prompt?.player ?? state.priority;
        const decision = decide[player](state);
        expect(decision.nodes).toBeLessThanOrEqual(options.maxNodes);
        game.act(player, decision.action);
      }
      expect(game.state.winner).toBe("p1");
      expect(game.state.turn).toBe(turn);
      expect(game.playerOne.state.points).toBe(8);
      expect(game.might(carrier)).toBe(7);
      expect(game.card(carrier).location).toBe("battlefield:1");
      expect(game.ids("p1", rune, "board")).toHaveLength(7);
    },
    20_000,
  );
});

describe("units in reserve", () => {
  it.each([
    { maxNodes: 40 },
    { maxNodes: 768, reviewSafety: true, depth: 6, beamWidth: 3, candidatesPerNode: 24 },
  ])("keeps an attacker in reserve with enough field defenders at $maxNodes nodes", (options) => {
    const heron = "ven-044-166",
      calm = "ogn-042-298",
      chaos = "ogn-166-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: "unl-193-219",
          points: 2,
          hand: [
            "ogn-199-298",
            heron,
            heron,
            "unl-145-219",
            "ven-099-166",
            "ogn-169-298",
            "ogn-045-298",
          ],
          board: [
            { cardId: "unl-150-219", location: "battlefield:0" },
            { cardId: "ven-099-166", location: "battlefield:0" },
            ...[calm, calm, calm, calm, chaos, chaos, chaos].map((cardId) => ({ cardId })),
          ],
        },
        p2: {
          legend: "ven-139-166",
          points: 1,
          board: [
            { cardId: "ven-021-166", location: "battlefield:1", ready: false },
            { cardId: "unl-022-219", location: "battlefield:1", ready: false },
          ],
        },
      },
      ["ven-166-166", "rad-163-167"],
    );
    for (const card of game.ids("p1", calm, "board").slice(0, 3))
      game.playerOne.act({ type: "rune", card, mode: "energy" });
    const expert = createRiftboundExpert(options);
    const commands = [];
    for (let step = 0; step < 10; step++) {
      const decision = expert(game.state);
      commands.push(decision.action);
      expect(decision.nodes).toBeLessThanOrEqual(options.maxNodes);
      game.playerOne.act(decision.action);
      if (decision.action.type !== "rune") break;
    }
    const deployed = commands.at(-1);
    expect(deployed).toMatchObject({ type: "play", location: "p1:base" });
    if (deployed?.type !== "play") throw Error("Expected a deployment");
    expect(game.card(deployed.card).zone).toBe("board");
    expect(game.might(deployed.card)).toBeGreaterThanOrEqual(3);
    expect(game.state.battlefields[0]?.controller).toBe("p1");
  });

  it("removes the reserve bonus while the held field is under attack", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [{ cardId: "unl-022-219" }, { cardId: "rad-107-167", location: "battlefield:1" }],
        },
        p2: {
          legend: "unl-193-219",
          board: [
            { cardId: "ogn-176-298", location: "battlefield:0" },
            { cardId: "unl-145-219", ready: false },
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const credit = () =>
      vexReserveValue(game.state, "p2", units(game.state, "p2"), game.state.battlefields[0]!);
    expect(credit()).toBe(0);
    game.playerOne.act({
      type: "move",
      cards: [game.id("p1", "unl-022-219", "board")],
      destination: "battlefield:0",
    });
    expect(game.state.battlefields[0]).toMatchObject({ controller: "p2", contested: "p1" });
    expect(credit()).toBe(0);
  });
});

describe("split battlefield control", () => {
  const profiles = [
    { maxNodes: 40 },
    { maxNodes: 768, reviewSafety: true, depth: 6, beamWidth: 3, candidatesPerNode: 24 },
  ];
  const tornado = "ven-099-166";
  const calmField = "ogn-278-298";
  const fields = [calmField, calmField];

  it.each(profiles)(
    "equips a second holder to conquer the empty field at $maxNodes nodes",
    (options) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            legend,
            hand: [boots],
            board: [
              { cardId: tornado, location: "battlefield:0" },
              { cardId: deckhand, location: "battlefield:0" },
              ...Array.from({ length: 5 }, () => ({ cardId: "ogn-166-298" })),
            ],
          },
        },
        fields,
      );
      const carrier = game.id("p1", tornado);
      game.playerOne.expectFailure({
        type: "move",
        cards: [carrier],
        destination: "battlefield:1",
      });
      const expert = createRiftboundExpert(options);
      for (let i = 0; i < 16 && game.state.battlefields[1]?.controller !== "p1"; i++) {
        const state = game.state;
        const player = state.prompt?.player ?? state.priority;
        const decision = expert(state);
        expect(decision.nodes).toBeLessThanOrEqual(options.maxNodes);
        game.act(player, decision.action);
      }
      expect(game.card(game.id("p1", boots)).attachedTo?.id).toBe(carrier);
      expect(game.card(carrier).location).toBe("battlefield:1");
      expect(game.card(game.id("p1", deckhand)).location).toBe("battlefield:0");
      expect(game.state.battlefields.map((field) => field.controller)).toEqual(["p1", "p1"]);
    },
  );

  it.each(profiles)(
    "develops a unit strong enough to take the first opposing hold at $maxNodes nodes",
    (options) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            legend,
            hand: ["unl-141-219", tornado],
            board: Array.from({ length: 3 }, () => ({ cardId: "ogn-166-298" })),
          },
          p2: { points: 1, board: [{ cardId: deckhand, location: "battlefield:0" }] },
        },
        fields,
      );
      const expert = createRiftboundExpert(options);
      const attacker = game.id("p1", tornado);
      for (let i = 0; i < 5 && game.card(attacker).zone === "hand"; i++) {
        const decision = expert(game.state);
        expect(decision.nodes).toBeLessThanOrEqual(options.maxNodes);
        game.playerOne.act(decision.action);
      }
      expect(game.card(attacker).location).toBe("p1:base");
      expect(game.card(game.id("p1", "unl-141-219")).zone).toBe("hand");
    },
  );

  it.each(profiles)(
    "draws with Gloomist while both players hold a field at $maxNodes nodes",
    (options) => {
      const game = new RiftboundTestEngine(
        {
          p1: { legend, board: [{ cardId: tornado, location: "battlefield:0" }] },
          p2: { board: [{ cardId: tornado, location: "battlefield:1" }] },
        },
        fields,
      );
      game.playerOne.endTurn();
      game.settle();
      game.playerTwo.endTurn();
      game.settle();
      const handSize = game.playerOne.state.hand.length;
      const expert = createRiftboundExpert(options);
      const decision = expert(game.state);
      expect(decision.nodes).toBeLessThanOrEqual(options.maxNodes);
      expect(decision.action).toMatchObject({ type: "chooseTargets" });
      if (options.maxNodes === 40) expect(decision.action).toMatchObject({ payCost: true });
      game.playerOne.act(decision.action);
      game.settle();
      // The beginning phase also draws a card after the hold trigger resolves.
      expect(game.playerOne.state.hand.length).toBe(handSize + 2);
      expect(game.card(game.id("p1", legend)).ready).toBe(false);
    },
  );
});
