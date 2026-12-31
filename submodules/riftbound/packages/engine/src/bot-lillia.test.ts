import { describe, expect, it } from "vitest";
import { createRiftboundExpert } from "./bot.ts";
import { lilliaCombatPlan, reserveLilliaAttacker } from "./bot-lillia-plan.ts";
import { applyAction } from "./reducer.ts";
import { RiftboundTestEngine } from "./test-engine.ts";
import { runeBoard, testRunes } from "./test-fixtures.ts";
import { postBanProfile } from "../tools/post-ban-profile.ts";

const legend = "unl-189-219";
const sprite = "unl-t07";
const fawn = "unl-082-219";
const crab = "unl-053-219";
const irelia = "sfd-057-221";
const watcher = "ogn-116-298";
const mirrors = "unl-083-219";
const charm = "ogn-043-298";
const student = "ogn-103-298";
const preparations = "rad-032-167";

describe("Bashful Bloom attacks", () => {
  const growth = "rad-035-167";
  const options = [
    { maxNodes: 40 },
    { maxNodes: 768, reviewSafety: true, depth: 6, beamWidth: 3, candidatesPerNode: 24 },
  ];

  it.each(options)(
    "funds Invigorating Bloom and sends both Sprites at $maxNodes nodes",
    (limits) => {
      const field = "battlefield:0";
      const game = new RiftboundTestEngine(
        {
          p1: {
            legend,
            points: 6,
            hand: [growth],
            board: [
              ...runeBoard(3, ["calm"]),
              { cardId: sprite, buff: 4 },
              { cardId: sprite },
              { cardId: "unl-082-219", location: "battlefield:1" },
            ],
          },
          p2: { points: 1, board: [{ cardId: "ven-046-166", location: field }] },
        },
        ["unl-205-219", "ogn-297-298"],
      );
      const expert = createRiftboundExpert(limits);
      const act = () => {
        const decision = expert(game.state);
        expect(decision.nodes).toBeLessThanOrEqual(limits.maxNodes);
        game.playerOne.act(decision.action);
        return decision.action;
      };
      for (const kind of ["rune", "rune", "rune", "play"]) expect(act().type).toBe(kind);
      const attackers = game.ids("p1", sprite, "board");
      game.settle();
      expect(act()).toMatchObject({ type: "chooseTargets", targets: [[attackers[0]]] });
      game.settle();
      expect(game.might(attackers[0]!)).toBe(10);
      expect(act()).toEqual({ type: "move", cards: attackers, destination: field });
      expect(game.state.showdown?.location).toBe(field);
    },
  );

  it("keeps a funded Charm and permanent development available when the opponent trails", () => {
    const game = new RiftboundTestEngine({
      p1: {
        legend,
        points: 5,
        hand: ["ogn-043-298", "ogn-103-298", "ogn-103-298"],
        board: runeBoard(8, ["calm"]),
      },
      p2: {
        points: 4,
        board: [
          { cardId: "sfd-036-221", location: "battlefield:0" },
          { cardId: "unl-120-219", location: "battlefield:1" },
        ],
      },
    });
    const tacticalPlan = lilliaCombatPlan(game.state, "p1", applyAction);
    expect(tacticalPlan?.at(-1)?.action.type).not.toBe("activate");
  });

  it("keeps the review planner available when two holds would leave the opponent on six", () => {
    const game = new RiftboundTestEngine({
      p1: {
        legend,
        hand: ["sfd-057-221"],
        board: runeBoard(5, ["calm"]),
      },
      p2: {
        points: 4,
        board: [
          { cardId: "sfd-036-221", location: "battlefield:0" },
          { cardId: "sfd-036-221", location: "battlefield:1" },
        ],
      },
    });
    const quick = lilliaCombatPlan(game.state, "p1", applyAction);
    expect(quick?.at(-1)?.action.type).toBe("activate");
    expect(lilliaCombatPlan(game.state, "p1", applyAction, true)).toBeUndefined();
  });

  it.each([
    { units: [], withFountain: true, expected: "play" },
    { units: [sprite], withFountain: false, expected: "activate" },
    { units: ["sfd-057-221"], withFountain: true, expected: undefined },
  ])(
    "spends on a temporary army near the winning hold with $units",
    ({ units, withFountain, expected }) => {
      const fountain = "unl-078-219";
      const game = new RiftboundTestEngine({
        p1: {
          legend,
          points: 3,
          hand: ["sfd-057-221", ...(withFountain ? [fountain] : [])],
          board: [...runeBoard(5, ["mind"]), ...units.map((cardId) => ({ cardId }))],
        },
        p2: {
          points: 5,
          board: [
            { cardId: "sfd-036-221", location: "battlefield:0" },
            { cardId: "sfd-036-221", location: "battlefield:1" },
          ],
        },
      });
      const action = lilliaCombatPlan(game.state, "p1", applyAction, true)?.at(-1)?.action;
      expect(action?.type).toBe(expected);
      if (action?.type === "play") expect(action.card).toBe(game.id("p1", fountain, "hand"));
    },
  );
});

describe("permanent holders", () => {
  const fields = ["sfd-217-221", "ogn-297-298"];

  it.each([false, true])(
    "protects the last permanent holder when setting up Smoke and Mirrors (second holder: %s)",
    (hasSecondHolder) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            legend,
            points: 6,
            hand: [mirrors],
            board: [
              ...runeBoard(2, ["calm"]),
              { cardId: sprite },
              { cardId: irelia, location: "battlefield:0", buff: 6, ready: false },
              ...(hasSecondHolder
                ? [{ cardId: crab, location: "battlefield:0" as const, ready: false }]
                : []),
            ],
          },
          p2: { points: 5, board: [{ cardId: watcher, location: "battlefield:1" }] },
        },
        fields,
      );
      const plan = lilliaCombatPlan(game.state, "p1", applyAction);
      if (!hasSecondHolder) {
        expect(plan).toBeUndefined();
        return;
      }
      expect(plan?.[0]?.action).toEqual({
        type: "move",
        cards: [game.id("p1", sprite, "board")],
        destination: "battlefield:1",
      });
      game.playerOne.act(plan![0]!.action);
      expect(game.state.showdown?.location).toBe("battlefield:1");
      expect(game.card(game.id("p1", crab, "board")).location).toBe("battlefield:0");
    },
  );

  it("keeps Fae Fawn at the field when another friendly unit can act", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend,
          points: 5,
          board: [{ cardId: fawn, location: "battlefield:0" }, { cardId: sprite }],
        },
        p2: { board: [{ cardId: watcher, ready: false }] },
      },
      fields,
    );
    expect(lilliaCombatPlan(game.state, "p1", applyAction)).toBeUndefined();
  });

  it.each([
    { holder: crab, reserve: false },
    { holder: irelia, reserve: true },
  ])(
    "keeps Charm when the holder has zero Might or another enemy can attack ($holder, $reserve)",
    ({ holder, reserve }) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            legend,
            points: 6,
            hand: [charm],
            board: [
              ...runeBoard(3, ["calm"]),
              { cardId: sprite, buff: 7, location: "battlefield:1", ready: false },
            ],
          },
          p2: {
            points: 5,
            board: [
              { cardId: holder, location: "battlefield:0", ready: false },
              ...(reserve ? [{ cardId: sprite }] : []),
            ],
          },
        },
        fields,
      );
      for (const id of game.ids("p1", testRunes.calm, "board").slice(0, 2)) {
        game.playerOne.rune(id, "energy");
        game.playerOne.rune(id, "power");
      }
      // The target and payment are legal. The tactical decision preserves Charm.
      expect(
        applyAction(game.state, "p1", {
          type: "play",
          card: game.id("p1", charm, "hand"),
          targets: [[game.id("p2", holder, "board")]],
          destinations: ["battlefield:1"],
        }).ok,
      ).toBe(true);
      expect(lilliaCombatPlan(game.state, "p1", applyAction)).toBeUndefined();
    },
  );
});

describe("keeping attackers ready", () => {
  it.each([1, 2])("assesses Life from Stone with %i ready base attackers", (count) => {
    const stone = "rad-029-167";
    const irelia = "sfd-057-221";
    const game = new RiftboundTestEngine({
      p1: {
        legend: "unl-189-219",
        hand: [stone],
        board: [
          ...runeBoard(1, ["calm"]),
          ...Array.from({ length: count }, () => ({ cardId: irelia })),
        ],
      },
      p2: { points: 4, board: [{ cardId: "sfd-036-221", location: "battlefield:0" }] },
    });
    game.playerOne.energy(1);
    const action = {
      type: "play" as const,
      card: game.id("p1", stone, "hand"),
      costs: [[game.ids("p1", irelia, "board")[0]!]],
    };
    expect(applyAction(game.state, "p1", action).ok).toBe(true);
    expect(reserveLilliaAttacker(game.state, "p1", action)).toBe(count === 1);
  });
});

describe("holding battlefields", () => {
  const fields: [string, string] = ["sfd-217-221", "ogn-297-298"];

  it.each([
    { maxNodes: 40 },
    { maxNodes: 768, reviewSafety: true, depth: 6, beamWidth: 3, candidatesPerNode: 24 },
  ])(
    "leaves a Sprite when the lone Fawn would face a larger attacker at $maxNodes nodes",
    (options) => {
      const game = new RiftboundTestEngine(
        {
          p1: { legend, points: 5, board: [{ cardId: fawn, location: "battlefield:1" }] },
          p2: { board: [{ cardId: watcher, ready: false }] },
        },
        fields,
      );
      const champion = game.id("p1", fawn, "board");
      const decision = createRiftboundExpert(options)(game.state);
      expect(decision.nodes).toBeLessThanOrEqual(options.maxNodes);
      expect(decision.action).toEqual({ type: "move", cards: [champion], destination: "p1:base" });
      game.playerOne.act(decision.action);
      game.settle({ showdown: true, triggerOrder: "listed" });
      expect(game.card(champion).location).toBe("p1:base");
      expect(game.card(game.id("p1", sprite, "board")).location).toBe("battlefield:1");
      expect(game.state.battlefields[1].controller).toBe("p1");
    },
  );

  it("preserves a second attacker while denying a lethal hold by zero-Might defenders", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { legend, points: 7, board: [{ cardId: sprite }, { cardId: sprite }] },
        p2: {
          points: 7,
          board: [
            { cardId: crab, location: "battlefield:0" },
            { cardId: crab, location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const ids = game.ids("p1", sprite, "board");
    const expert = createRiftboundExpert({ maxNodes: 40 });
    const first = expert(game.state);
    expect(first.action).toEqual({ type: "move", cards: [ids[0]], destination: "battlefield:0" });
    game.playerOne.act(first.action);
    expect(game.card(ids[1]).ready).toBe(true);
  });

  it("exchanges an exhausted Sprite into a second showdown that a Crab opened", () => {
    const mirrors = "unl-083-219";
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend,
          points: 6,
          hand: [mirrors],
          board: [
            ...runeBoard(2, ["calm"]),
            { cardId: sprite, buff: 6, location: "battlefield:0", ready: false },
            { cardId: crab },
          ],
        },
        p2: { points: 5, board: [{ cardId: watcher, location: "battlefield:1" }] },
      },
      fields,
    );
    const reserve = game.id("p1", sprite, "board");
    const starter = game.id("p1", crab, "board");
    const expert = createRiftboundExpert({ maxNodes: 40 });
    const start = expert(game.state);
    expect(start.action).toEqual({ type: "move", cards: [starter], destination: "battlefield:1" });
    game.playerOne.act(start.action);
    let swapped = false;
    for (let step = 0; step < 25 && game.state.showdown; step++) {
      const seat = game.state.prompt?.player ?? game.state.priority;
      if (seat === "p2") {
        game.playerTwo.pass();
        continue;
      }
      const turn = expert(game.state);
      expect(turn.nodes).toBeLessThanOrEqual(40);
      if (turn.action.type === "play" && turn.action.card === game.id("p1", mirrors)) {
        expect(turn.action.targets).toEqual([[starter], [reserve]]);
        swapped = true;
      }
      game.playerOne.act(turn.action);
      if (game.card(reserve).location === "battlefield:1") break;
    }
    expect(swapped).toBe(true);
    expect(game.card(starter).location).toBe("battlefield:0");
    expect(game.card(reserve).location).toBe("battlefield:1");
  });

  it("uses Charm to remove a holder by moving it to the stronger friendly field", () => {
    const charm = "ogn-043-298";
    const irelia = "sfd-057-221";
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend,
          points: 6,
          hand: [charm],
          board: [
            ...runeBoard(3, ["calm"]),
            { cardId: sprite, buff: 7, location: "battlefield:1", ready: false },
          ],
        },
        p2: { points: 5, board: [{ cardId: irelia, location: "battlefield:0", ready: false }] },
      },
      fields,
    );
    // Irelia has Deflect. Exercise the same paid state as the archived play.
    for (const id of game.ids("p1", testRunes.calm, "board").slice(0, 2)) {
      game.playerOne.rune(id, "energy");
      game.playerOne.rune(id, "power");
    }
    const target = game.id("p2", irelia, "board");
    const expert = createRiftboundExpert({ maxNodes: 40 });
    let played = false;
    for (let i = 0; i < 5; i++) {
      const decision = expert(game.state);
      expect(decision.nodes).toBeLessThanOrEqual(40);
      if (decision.action.type === "play") {
        expect(decision.action).toMatchObject({
          card: game.id("p1", charm, "hand"),
          targets: [[target]],
          destinations: ["battlefield:1"],
        });
        played = true;
      }
      game.playerOne.act(decision.action);
      if (played) break;
    }
    expect(played).toBe(true);
    for (
      let step = 0;
      step < 25 && (game.state.chain.length || game.state.showdown || game.state.prompt);
      step++
    ) {
      const seat = game.state.prompt?.player ?? game.state.priority;
      if (game.state.prompt) {
        const decision = expert(game.state);
        (seat === "p1" ? game.playerOne : game.playerTwo).act(decision.action);
      } else {
        (seat === "p1" ? game.playerOne : game.playerTwo).pass();
      }
    }
    expect(game.card(target).zone).toBe("trash");
    expect(game.state.battlefields[0].controller).toBeUndefined();
    expect(game.state.battlefields[1].controller).toBe("p1");
  });
});

describe("last ready attacker", () => {
  it.each([false, true])(
    "compares two opposing holds when another Sprite is ready: %s",
    (spareReady) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            legend,
            points: 4,
            hand: ["ogn-058-298"],
            board: [
              ...runeBoard(1, ["calm"]),
              { cardId: sprite },
              { cardId: sprite, ready: spareReady },
            ],
          },
          p2: {
            points: 6,
            board: [
              { cardId: crab, location: "battlefield:0" },
              { cardId: irelia, location: "battlefield:1" },
              { cardId: student, location: "battlefield:1" },
            ],
          },
        },
        ["sfd-217-221", "ogn-297-298"],
      );
      const sprites = game.ids("p1", sprite, "board");
      const plan = lilliaCombatPlan(game.state, "p1", applyAction);
      if (!spareReady) {
        expect(plan).toBeUndefined();
        return;
      }
      expect(plan?.[0]?.action).toEqual({
        type: "move",
        cards: [sprites[0]],
        destination: "battlefield:0",
      });
      game.playerOne.act(plan![0]!.action);
      expect(game.card(sprites[1]!).ready).toBe(true);
    },
  );
});

describe("Sprite payments", () => {
  const fields = ["sfd-217-221", "ogn-297-298"];

  it("funds the Deflect cost and remembers the stronger friendly field during payment", () => {
    const charm = "ogn-043-298";
    const irelia = "sfd-057-221";
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend,
          points: 6,
          hand: [charm],
          board: [
            ...runeBoard(3, ["calm"]),
            { cardId: sprite, buff: 7, location: "battlefield:1", ready: false },
          ],
        },
        p2: { points: 5, board: [{ cardId: irelia, location: "battlefield:0", ready: false }] },
      },
      fields,
    );
    const target = game.id("p2", irelia, "board");
    const expert = createRiftboundExpert({ maxNodes: 40 });
    let played = false;
    for (let i = 0; i < 5; i++) {
      const decision = expert(game.state);
      expect(decision.nodes).toBeLessThanOrEqual(40);
      if (decision.action.type === "play") {
        expect(decision.action).toMatchObject({
          card: game.id("p1", charm, "hand"),
          targets: [[target]],
          destinations: ["battlefield:1"],
        });
        played = true;
      }
      game.playerOne.act(decision.action);
      if (played) break;
    }
    expect(played).toBe(true);
    expect(game.ids("p1", testRunes.calm, "board").length).toBe(1);
    for (
      let step = 0;
      step < 25 && (game.state.chain.length || game.state.showdown || game.state.prompt);
      step++
    ) {
      const seat = game.state.prompt?.player ?? game.state.priority;
      if (game.state.prompt) {
        const decision = expert(game.state);
        (seat === "p1" ? game.playerOne : game.playerTwo).act(decision.action);
      } else {
        (seat === "p1" ? game.playerOne : game.playerTwo).pass();
      }
    }
    expect(game.card(target).zone).toBe("trash");
    expect(game.state.battlefields[0].controller).toBeUndefined();
    expect(game.state.battlefields[1].controller).toBe("p1");
  });
});

describe("combat decisions", () => {
  const bloom = "unl-189-219";
  const poro = "sfd-036-221";

  it("replaces a temporary holder with a permanent before the Sprite expires", () => {
    const field = "battlefield:0";
    const game = new RiftboundTestEngine({
      p1: {
        legend: bloom,
        hand: [mirrors],
        board: [
          ...runeBoard(2, ["calm"]),
          { cardId: sprite, location: field, ready: false },
          { cardId: irelia, ready: false },
        ],
      },
    });
    const expert = createRiftboundExpert({ maxNodes: 40 });
    const holder = game.id("p1", sprite, "board");
    const relief = game.id("p1", irelia, "board");
    for (const kind of ["rune", "rune", "play"]) {
      const decision = expert(game.state);
      expect(decision.nodes).toBeLessThanOrEqual(40);
      expect(decision.action.type).toBe(kind);
      if (kind === "play") {
        expect(decision.continuation).toBe(true);
        expect(decision.action).toMatchObject({ targets: [[holder], [relief]] });
      }
      game.playerOne.act(decision.action);
    }
    expect(game.settle().reason).toBe("idle");
    expect(game.card(holder).location).toBe("p1:base");
    expect(game.card(relief).location).toBe(field);
    expect(game.state.battlefields[0].controller).toBe("p1");
  });

  it("funds Battle Preparations without gear and wins a contested battlefield", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: bloom,
          hand: [preparations],
          board: [...runeBoard(2, ["calm"]), { cardId: sprite }],
        },
        p2: {
          board: [
            { cardId: poro, location: "battlefield:0" },
            { cardId: poro, location: "battlefield:0" },
          ],
        },
      },
      ["sfd-217-221", "ogn-297-298"],
    );
    const attacker = game.id("p1", sprite, "board");
    const defenders = game.ids("p2", poro, "board");
    game.playerOne.move([attacker], "battlefield:0");
    const expert = createRiftboundExpert({ maxNodes: 40 });
    for (const kind of ["rune", "rune", "play"]) {
      const decision = expert(game.state);
      expect(decision.action.type).toBe(kind);
      if (kind === "play") expect(decision.action).toMatchObject({ targets: [[attacker], []] });
      game.playerOne.act(decision.action);
    }
    expect(game.settle({ showdown: true, triggerOrder: "listed" }).reason).toBe("prompt");
    game.playerOne.assignDamage(defenders);
    if (game.state.prompt?.type === "damage") game.playerTwo.assignDamage([attacker]);
    expect(game.settle({ showdown: true, triggerOrder: "listed" }).reason).toBe("idle");
    expect(game.state.battlefields[0].controller).toBe("p1");
    expect(game.ids("p2", poro, "board")).toEqual([]);
    expect(game.card(attacker).location).toBe("battlefield:0");
  });

  it("takes the winning conquest before playing Frigid Jewel", () => {
    const student = "ogn-103-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: bloom,
          points: 6,
          hand: ["unl-074-219"],
          board: [...runeBoard(2, ["calm"]), { cardId: sprite }, { cardId: student }],
        },
      },
      ["sfd-217-221", "ogn-297-298"],
    );
    game.playerOne.move([game.id("p1", sprite, "board")], "battlefield:0");
    expect(game.settle({ showdown: true, triggerOrder: "listed" }).reason).toBe("idle");
    expect(game.state.players.p1.points).toBe(7);
    const decision = createRiftboundExpert({ maxNodes: 40 })(game.state);
    expect(decision.action).toEqual({
      type: "move",
      cards: [game.id("p1", student, "board")],
      destination: "battlefield:1",
    });
    game.playerOne.act(decision.action);
    expect(game.settle({ showdown: true, triggerOrder: "listed" })).toEqual({
      reason: "winner",
      winner: "p1",
    });
  });

  it("uses the second draw to strengthen the Sprite fighting for the field", () => {
    const jewel = "unl-074-219";
    const discipline = "ogn-058-298";
    const stupefy = "ogn-095-298";
    const field = "battlefield:0";
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: bloom,
          hand: [jewel, discipline, stupefy],
          board: [...runeBoard(5, ["calm"]), { cardId: sprite }, { cardId: irelia, ready: false }],
        },
        p2: {
          board: [
            { cardId: poro, location: field },
            { cardId: poro, location: field },
          ],
        },
      },
      ["sfd-217-221", "ogn-297-298"],
    );
    const expert = createRiftboundExpert({ maxNodes: 40 });
    const act = () => game.playerOne.act(expert(game.state).action);
    const attacker = game.id("p1", sprite, "board");
    const bench = game.id("p1", irelia, "board");
    for (let i = 0; i < 3; i++) act();
    game.settle();
    expect(game.ids("p1", jewel, "board")).toHaveLength(1);
    game.playerOne.energy(2).play(discipline, { targets: [[bench]] });
    game.settle({ triggerOrder: "listed" });
    game.playerOne.move([attacker], field);
    act();
    act();
    expect(game.settle({ triggerOrder: "listed" }).reason).toBe("prompt");
    expect(game.might(bench)).toBe(7);
    const target = expert(game.state);
    expect(target.action).toEqual({ type: "chooseTargets", targets: [[attacker]] });
    game.playerOne.act(target.action);
    game.settle();
    expect(game.might(attacker)).toBe(5);
    expect(game.might(bench)).toBe(7);
  });

  it.each([
    { maxNodes: 40 },
    { maxNodes: 768, reviewSafety: true, depth: 6, beamWidth: 3, candidatesPerNode: 24 },
  ])("makes a ready Sprite to contest two opposing holds at $maxNodes nodes", (options) => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: bloom,
          hand: [irelia],
          board: runeBoard(5, ["calm"]),
        },
        p2: {
          points: 6,
          board: [
            { cardId: poro, location: "battlefield:0" },
            { cardId: poro, location: "battlefield:1" },
          ],
        },
      },
      ["sfd-217-221", "ogn-297-298"],
    );
    const expert = createRiftboundExpert(options);
    for (const kind of ["rune", "rune", "rune", "rune", "activate"]) {
      const decision = expert(game.state);
      expect(decision.nodes).toBeLessThanOrEqual(options.maxNodes);
      expect(decision.action.type).toBe(kind);
      game.playerOne.act(decision.action);
    }
    expect(game.settle().reason).toBe("idle");
    const attacker = game.id("p1", sprite, "board");
    expect(game.card(attacker).ready).toBe(true);
    const attack = expert(game.state).action;
    expect(attack).toMatchObject({ type: "move", cards: [attacker] });
  });

  it.each([{ maxNodes: 40 }, { maxNodes: 768, reviewSafety: true }])(
    "uses a reserve Sprite to protect a permanent holder at $maxNodes nodes",
    (options) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            legend: bloom,
            points: 2,
            board: [
              { cardId: "ogn-103-298", location: "battlefield:0", ready: false },
              { cardId: "unl-082-219", location: "battlefield:1", ready: false },
              { cardId: sprite },
            ],
          },
          p2: { board: [{ cardId: "ogn-132-298", ready: false }] },
        },
        ["ogn-280-298", "sfd-217-221"],
      );
      const choice = createRiftboundExpert(options)(game.state);
      const reserve = game.id("p1", sprite, "board");
      expect(choice.action).toEqual({
        type: "move",
        cards: [reserve],
        destination: "battlefield:0",
      });
      game.playerOne.act(choice.action);
      expect(game.card(reserve).location).toBe("battlefield:0");
      expect(game.state.battlefields.map((field) => field.controller)).toEqual(["p1", "p1"]);
    },
  );

  it("keeps a reserve when two permanent units already hold the threatened field", () => {
    const student = "ogn-103-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: bloom,
          points: 3,
          board: [
            { cardId: student, location: "battlefield:0", ready: false },
            { cardId: student, location: "battlefield:0", ready: false },
            { cardId: "ven-044-166", location: "battlefield:1", ready: false },
            { cardId: sprite },
          ],
        },
        p2: { points: 1, board: [{ cardId: irelia, ready: false }] },
      },
      ["ogn-280-298", "sfd-217-221"],
    );
    const decision = createRiftboundExpert({ maxNodes: 768, reviewSafety: true })(game.state);
    expect(decision.action).toEqual({ type: "endTurn" });
    game.playerOne.act(decision.action);
    expect(game.ids("p1", student, "board")).toHaveLength(2);
  });
});

describe("replacing a holder", () => {
  it.each([false, true])(
    "develops a unit at base for Smoke and Mirrors with review %s",
    (review) => {
      const game = new RiftboundTestEngine({
        p1: {
          legend,
          points: 6,
          hand: [student, mirrors, charm],
          board: [
            ...runeBoard(6, ["mind"]),
            { cardId: sprite, location: "battlefield:0", ready: false },
          ],
        },
        p2: { points: 6, board: [{ cardId: sprite, location: "battlefield:1", ready: false }] },
      });
      const plan = lilliaCombatPlan(game.state, "p1", applyAction, review);
      const unit = game.id("p1", student, "hand");
      expect(plan?.at(-1)?.action).toEqual({ type: "play", card: unit, location: "p1:base" });
      for (const step of plan ?? []) game.playerOne.act(step.action);
      game.settle();
      expect(game.state.cards[unit].location).toBe("p1:base");
      const exchange = lilliaCombatPlan(game.state, "p1", applyAction, review);
      expect(exchange?.at(-1)?.action).toMatchObject({
        type: "play",
        card: game.id("p1", mirrors, "hand"),
        targets: [[game.id("p1", sprite, "board")], [unit]],
      });
    },
  );

  it("keeps the last two Energy available for the exchange", () => {
    const game = new RiftboundTestEngine({
      p1: {
        legend,
        points: 6,
        hand: [student, mirrors, charm],
        board: [
          ...runeBoard(3, ["mind"]),
          { cardId: sprite, location: "battlefield:0", ready: false },
        ],
      },
      p2: { points: 6, board: [{ cardId: sprite, location: "battlefield:1" }] },
    });
    expect(lilliaCombatPlan(game.state, "p1", applyAction)?.at(-1)?.action).not.toMatchObject({
      type: "play",
      card: game.id("p1", student, "hand"),
    });
  });

  it("lets Fae Fawn's move trigger resolve before spending Discipline on the enemy at base", () => {
    const fawn = "unl-082-219";
    const discipline = "ogn-058-298";
    const game = new RiftboundTestEngine(
      {
        p1: { legend, hand: [discipline], board: [...runeBoard(5, ["calm"]), { cardId: fawn }] },
        p2: { legend, board: [{ cardId: fawn, ready: false }] },
      },
      ["sfd-217-221", "unl-209-219"],
    );
    game.playerOne.energy(2).act({
      type: "move",
      cards: [game.id("p1", fawn, "board")],
      destination: "battlefield:0",
    });
    const enemy = game.id("p2", fawn, "board");
    const spell = game.id("p1", discipline, "hand");
    expect(
      applyAction(game.state, "p1", { type: "play", card: spell, targets: [[enemy]] }).ok,
    ).toBe(true);
    const decision = createRiftboundExpert({ maxNodes: 40 })(game.state);
    expect(decision.action).toEqual({ type: "pass" });
    game.playerOne.act(decision.action);
    game.playerTwo.pass();
    expect(game.card(spell).zone).toBe("hand");
    expect(game.id("p1", sprite, "board")).toBeTruthy();
  });
});

describe("review action order", () => {
  const discipline = "ogn-058-298";
  const seatOfPower = "sfd-217-221";

  function firstPaidAction(game: RiftboundTestEngine) {
    const limits = postBanProfile("review");
    const expert = createRiftboundExpert(limits);
    for (let step = 0; step < 12; step++) {
      const { action, nodes } = expert(game.state);
      expect(nodes).toBeLessThanOrEqual(limits.maxNodes);
      game.playerOne.act(action);
      if (action.type !== "rune") return action;
    }
    throw new Error("The review expert did not finish payment");
  }

  it.each([4, 8])(
    "compares the defended field before sending a Student at the Crab with %i Energy",
    (energy) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            legend,
            points: 2,
            hand: [discipline, irelia],
            board: [...runeBoard(energy, ["calm"]), { cardId: student }, { cardId: student }],
          },
          p2: {
            points: 6,
            board: [
              { cardId: crab, location: "battlefield:0" },
              { cardId: irelia, location: "battlefield:1", buff: 3 },
            ],
          },
        },
        [seatOfPower, "ogn-297-298"],
      );
      const firstStudent = game.id("p1", student, "board");
      const action = firstPaidAction(game);
      if (energy === 4) {
        // All four Energy would go to Bashful Bloom, leaving no payment for Discipline.
        expect(action).toEqual({
          type: "move",
          cards: [firstStudent],
          destination: "battlefield:0",
        });
        expect(game.state.showdown?.location).toBe("battlefield:0");
        return;
      }
      expect(action).toEqual({
        type: "activate",
        card: game.id("p1", legend, "legend"),
        ability: 0,
      });
      game.settle();
      expect(game.card(game.id("p1", sprite, "board")).ready).toBe(true);
      for (const id of game.ids("p1", student, "board")) {
        expect(game.card(id)).toMatchObject({ location: "p1:base", ready: true });
      }
    },
  );

  it.each([2, 9])(
    "compares development before retreating the lone Fawn with %i Energy",
    (energy) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            legend,
            points: 5,
            hand: [preparations, irelia],
            board: [...runeBoard(energy, ["calm"]), { cardId: fawn, location: "battlefield:1" }],
          },
          p2: {
            points: 3,
            board: [
              { cardId: student, location: "battlefield:0", buff: 1, ready: false },
              { cardId: irelia, buff: 2, ready: false },
            ],
          },
        },
        [seatOfPower, seatOfPower],
      );
      const champion = game.id("p1", fawn, "board");
      const reserve = game.id("p1", irelia, "hand");
      const action = firstPaidAction(game);
      if (energy === 2) {
        expect(action).toEqual({ type: "move", cards: [champion], destination: "p1:base" });
        game.settle({ triggerOrder: "listed" });
        expect(game.card(game.id("p1", sprite, "board")).location).toBe("battlefield:1");
        return;
      }
      expect(action).toMatchObject({ type: "play", card: reserve, location: "battlefield:1" });
      game.settle();
      expect(game.card(reserve).location).toBe("battlefield:1");
      expect(game.card(champion)).toMatchObject({ location: "battlefield:1", ready: true });
    },
  );
});
