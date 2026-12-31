import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, projectGame, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const pairofant = "unl-008-219",
  shadow = "unl-037-219",
  poro = "unl-156-219",
  leblanc = "unl-172-219",
  shard = "unl-174-219",
  yeti = "unl-018-219",
  vi = "unl-187-219",
  grounds = "unl-217-219",
  sprite = "unl-t07",
  bird = "unl-t02",
  gold = "unl-t05",
  unit = "ogn-219-298",
  small = "ogn-044-298",
  kill = "ogn-229-298",
  ruin = "unl-180-219",
  moonlight = "unl-066-219",
  pulse = "ogn-133-298",
  fading = "ogn-180-298",
  smite = "unl-007-219",
  retreat = "ogn-104-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, field = "ogn-278-298") {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [field, "ogn-297-298"],
  );
}
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = game.state;
    if (s.prompt?.type === "orderTriggers")
      game.asPlayer(s.prompt.player).orderTriggers(s.prompt.ids);
    // These scenarios choose base; token-location tests cover the other legal choices.
    else if (s.prompt?.type === "token")
      game.asPlayer(s.prompt.player).chooseLocation(`${s.prompt.player}:base`);
    else if (s.prompt || !s.chain.length) return;
    else game.pass();
  }
  throw new Error("Unsettled chain");
}
function play(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
  resolve = true,
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
  if (resolve) settle(game);
}
function killInResponse(game: RiftboundTestEngine, target: string) {
  play(game, pulse, [], "p1", false);
  game.pass();
  game.pass();
  expect(game.card(target).damage).toBe(1);
  play(game, moonlight, [[target]]);
  expect(game.card(target).zone).toBe("trash");
}
function end(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  settle(game);
}
function draws(game: RiftboundTestEngine, player: PlayerId = "p1") {
  return game.state.events
    .filter((e) => e.type === "draw" && e.player === player)
    .reduce((n, e) => n + (e.amount ?? 0), 0);
}
function combat(game: RiftboundTestEngine, cards: string[]) {
  game.playerOne.move(cards, "battlefield:0");
  for (let i = 0; i < 60; i++) {
    const s = game.state;
    if (s.prompt?.type === "damage") game.asPlayer(s.prompt.player).assignDamage(s.prompt.targets);
    else if (s.prompt?.type === "orderTriggers")
      game.asPlayer(s.prompt.player).orderTriggers(s.prompt.ids);
    else if (s.prompt?.type === "token")
      game.asPlayer(s.prompt.player).chooseLocation(`${s.prompt.player}:base`);
    else if (s.prompt || (!s.showdown && !s.chain.length)) return;
    else game.pass();
  }
  throw new Error("Unfinished combat");
}

describe("Towering Pairofant's turn death history", () => {
  it("enters exhausted without a death", () => {
    const game = setup({ hand: [pairofant] });
    play(game, pairofant);
    expect(game.card(game.id("p1", pairofant)).ready).toBe(false);
  });
  for (const owner of ["p1", "p2"] as const)
    for (const victim of [unit, sprite])
      it(`enters ready after an actual ${owner} ${victim} death`, () => {
        const board = [{ cardId: victim }];
        const game = setup(
          { hand: [kill, pairofant], board: owner === "p1" ? board : [] },
          { board: owner === "p2" ? board : [] },
        );
        play(game, kill, [[game.id(owner, victim)]]);
        play(game, pairofant);
        expect(game.card(game.id("p1", pairofant)).ready).toBe(true);
      });
  for (const departure of [smite, retreat])
    it(`does not count ${departure} as a death`, () => {
      const game = setup({
        hand: [departure, pairofant],
        board: [{ cardId: small, location: "battlefield:0" }],
      });
      play(game, departure, [[game.id("p1", small)]]);
      play(game, pairofant);
      expect(game.card(game.id("p1", pairofant)).ready).toBe(false);
    });
  it("does not count a gear death", () => {
    const game = setup({ hand: [pairofant], board: [{ cardId: gold }] });
    const id = game.id("p1", gold);
    game.playerOne.activate(id, 0, { costs: [[id]] });
    play(game, pairofant);
    expect(game.card(game.id("p1", pairofant)).ready).toBe(false);
  });
  it("clears both players' death histories on the next turn", () => {
    const game = setup({ hand: [kill], board: [{ cardId: unit }] }, { hand: [pairofant] });
    play(game, kill, [[game.id("p1", unit, "board")]]);
    end(game);
    play(game, pairofant, [], "p2");
    expect(game.card(game.id("p2", pairofant)).ready).toBe(false);
    expect(game.playerOne.state.unitsDiedThisTurn).toBe(0);
  });
});

describe("Beginning Phase history and Shadow Watcher", () => {
  it("records a friendly Temporary death through the whole turn and resets it next turn", () => {
    const game = setup({ hand: [shadow], board: [{ cardId: sprite }] });
    end(game);
    end(game);
    expect(game.playerOne.state.unitsDiedInBeginningThisTurn).toBe(1);
    expect(projectGame(game.state, "p2").players.p1.unitsDiedInBeginningThisTurn).toBe(1);
    play(game, shadow);
    expect(game.card(game.id("p1", shadow)).ready).toBe(true);
    end(game);
    expect(game.playerOne.state.unitsDiedInBeginningThisTurn).toBe(0);
    expect(game.state.startPhase).toBeUndefined();
  });
  for (const owner of ["p1", "p2"] as const)
    it(`does not qualify from a ${owner} death in the main phase`, () => {
      const board = [{ cardId: unit }];
      const game = setup(
        { hand: [kill, shadow], board: owner === "p1" ? board : [] },
        { board: owner === "p2" ? board : [] },
      );
      play(game, kill, [[game.id(owner, unit)]]);
      play(game, shadow);
      expect(game.card(game.id("p1", shadow)).ready).toBe(false);
    });
  it("does not count a friendly death during the opponent's Beginning Phase", () => {
    const game = setup(
      { hand: [moonlight, pulse, shadow], board: [{ cardId: unit, location: "battlefield:0" }] },
      { board: [{ cardId: sprite }] },
    );
    game.playerOne.endTurn();
    expect(game.state).toMatchObject({ phase: "start", startPhase: "beginning", turnPlayer: "p2" });
    killInResponse(game, game.id("p1", unit, "board"));
    expect(game.playerOne.state.unitsDiedInBeginningThisTurn).toBe(0);
    end(game);
    play(game, shadow);
    expect(game.card(game.id("p1", shadow)).ready).toBe(false);
  });
  it("does not count a replaced Temporary death", () => {
    const game = setup({ hand: [shadow], board: [{ cardId: sprite }, { cardId: "ogn-077-298" }] });
    end(game);
    end(game);
    play(game, shadow);
    expect(game.card(game.id("p1", shadow)).ready).toBe(false);
    expect(game.playerOne.state.unitsDiedInBeginningThisTurn).toBe(0);
  });
  it("keeps Awaken separate from Beginning, even when both phases have deaths", () => {
    const game = setup(
      {
        hand: [moonlight, pulse, shadow],
        board: [
          { cardId: leblanc, ready: false, location: "battlefield:0" },
          { cardId: "ogn-143-298" },
          { cardId: sprite },
          { cardId: shard },
        ],
      },
      { board: [{ cardId: unit }] },
    );
    end(game);
    game.playerTwo.endTurn();
    expect(projectGame(game.state).startPhase).toBe("awaken");
    killInResponse(game, game.id("p1", leblanc));
    expect(game.state.prompt).toMatchObject({ type: "selectCards", player: "p2" });
    expect(game.state.startPhase).toBe("beginning");
    expect(draws(game)).toBe(1); // LeBlanc died during Awaken, not Beginning.
    expect(game.playerOne.state.unitsDiedThisTurn).toBe(2);
    expect(game.playerOne.state.unitsDiedInBeginningThisTurn).toBe(1);
    game.playerTwo.chooseCards([game.id("p2", unit, "board")]);
    settle(game);
    play(game, shadow);
    expect(game.card(game.id("p1", shadow)).ready).toBe(true);
  });
  it("counts scoring-step deaths as Beginning Phase deaths", () => {
    const game = setup({
      hand: [moonlight, pulse, shadow],
      board: [
        { cardId: leblanc, location: "battlefield:0" },
        { cardId: "unl-043-219", location: "battlefield:0" },
      ],
    });
    end(game);
    game.playerTwo.endTurn();
    expect(game.state.startPhase).toBe("beginning");
    expect(game.playerOne.state.points).toBe(1);
    killInResponse(game, game.id("p1", leblanc));
    expect(draws(game)).toBe(3); // Two from LeBlanc, then the ordinary draw phase.
    play(game, shadow);
    expect(game.card(game.id("p1", shadow)).ready).toBe(true);
  });
});

describe("LeBlanc and Loyal Poro Deathknells", () => {
  it("LeBlanc draws one for a main-phase death", () => {
    const game = setup({ hand: [kill], board: [{ cardId: leblanc }] });
    play(game, kill, [[game.id("p1", leblanc)]]);
    expect(draws(game)).toBe(1);
  });
  it("LeBlanc draws two when Temporary kills her in her controller's Beginning", () => {
    const game = setup({
      hand: [fading],
      board: [{ cardId: leblanc, owner: "p2", location: "battlefield:0" }],
    });
    const id = game.id("p1", leblanc);
    play(game, fading, [[id]]);
    end(game);
    end(game);
    expect(draws(game)).toBe(3);
    expect(draws(game, "p2")).toBe(1);
    expect(game.card(id)).toMatchObject({ zone: "trash", controller: "p2" });
  });
  it("LeBlanc draws one during an opponent's Beginning", () => {
    const game = setup(
      { hand: [moonlight, pulse], board: [{ cardId: leblanc, location: "battlefield:0" }] },
      { board: [{ cardId: sprite }] },
    );
    game.playerOne.endTurn();
    killInResponse(game, game.id("p1", leblanc));
    expect(draws(game)).toBe(1);
  });
  for (const location of ["p1:base", "battlefield:0"] as const)
    it(`Loyal Poro draws with a friendly unit at ${location}`, () => {
      const game = setup({
        hand: [kill],
        board: [
          { cardId: poro, location },
          { cardId: unit, location },
        ],
      });
      play(game, kill, [[game.id("p1", poro)]]);
      expect(draws(game)).toBe(1);
    });
  it("does not count friendly units elsewhere or gear and runes here", () => {
    const game = setup({
      hand: [kill],
      board: [{ cardId: poro }, { cardId: gold }, { cardId: unit, location: "battlefield:0" }],
    });
    play(game, kill, [[game.id("p1", poro)]]);
    expect(draws(game)).toBe(0);
  });
  it("does not count an enemy fighting Poro at the same location", () => {
    const game = setup(
      { board: [{ cardId: poro }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    combat(game, [game.id("p1", poro)]);
    expect(draws(game)).toBe(0);
  });
  it("uses the pre-death board when two friendly Poros die simultaneously", () => {
    const game = setup({ hand: [ruin], board: [{ cardId: poro }, { cardId: poro }] });
    play(game, ruin);
    expect(draws(game)).toBe(2);
  });
  it("does not use a friend who died earlier", () => {
    const game = setup({ hand: [kill, kill], board: [{ cardId: poro }, { cardId: unit }] });
    play(game, kill, [[game.id("p1", unit, "board")]]);
    play(game, kill, [[game.id("p1", poro)]]);
    expect(draws(game)).toBe(0);
  });
  it("a replaced death does not produce Loyal Poro's draw", () => {
    const game = setup({
      hand: [smite],
      board: [
        { cardId: poro, location: "battlefield:0" },
        { cardId: unit, location: "battlefield:0" },
      ],
    });
    play(game, smite, [[game.id("p1", poro)]]);
    expect(draws(game)).toBe(0);
  });
});

describe("Shard of Undoing", () => {
  it("chooses one simultaneous first death and triggers only once for the batch", () => {
    const recruit = "ogn-271-298";
    const game = setup(
      {
        hand: [pulse],
        board: [
          { cardId: shard },
          { cardId: sprite },
          { cardId: recruit, location: "battlefield:0" },
          { cardId: recruit, location: "battlefield:0" },
        ],
      },
      { board: [{ cardId: unit }, { cardId: small }] },
    );
    end(game);
    game.playerTwo.endTurn();
    play(game, pulse);
    const deaths = game.ids("p1", recruit);
    expect(game.state.prompt).toMatchObject({
      type: "triggerSubject",
      player: "p1",
      cards: deaths,
    });
    expect(game.playerOne.state.unitsDiedInBeginningThisTurn).toBe(2);
    game.playerOne.chooseCards([deaths[1]]);
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "selectCards", player: "p2" });
    game.playerTwo.chooseCards([game.id("p2", small, "board")]);
    settle(game);
    expect(game.playerOne.state.unitsDiedInBeginningThisTurn).toBe(3);
    expect(game.ids("p2", unit, "board")).toHaveLength(1);
    expect(game.state.phase).toBe("main");
  });
  it("each copy independently observes the first death", () => {
    const game = setup(
      { board: [{ cardId: shard }, { cardId: shard }, { cardId: sprite }] },
      { board: [{ cardId: unit }, { cardId: small }] },
    );
    end(game);
    end(game);
    for (const card of [small, unit]) {
      expect(game.state.prompt).toMatchObject({ type: "selectCards", player: "p2" });
      game.playerTwo.chooseCards([game.id("p2", card, "board")]);
      settle(game);
    }
    expect(game.state.phase).toBe("main");
    expect(game.ids("p2", unit, "board")).toHaveLength(0);
    expect(game.ids("p2", small, "board")).toHaveLength(0);
  });
  it("a Shard dying before a Temporary unit no longer observes its death", () => {
    const game = setup(
      { hand: [fading], board: [{ cardId: shard }, { cardId: sprite }] },
      { board: [{ cardId: unit }] },
    );
    play(game, fading, [[game.id("p1", shard)]]);
    end(game);
    game.playerTwo.endTurn();
    expect(game.state.prompt?.type).toBe("orderTriggers");
    const triggers = game.state.triggers;
    const shardTrigger = triggers.find((t) => t.source.cardId === shard)!;
    const spriteTrigger = triggers.find((t) => t.source.cardId === sprite)!;
    game.playerOne.orderTriggers([spriteTrigger.id, shardTrigger.id]);
    settle(game);
    expect(game.card(game.id("p1", shard)).zone).toBe("trash");
    expect(game.state.prompt).toBeUndefined();
    expect(game.ids("p2", unit, "board")).toHaveLength(1);
  });
  it("lets the opponent choose exactly one unit for the first Beginning death only", () => {
    const game = setup(
      { board: [{ cardId: shard }, { cardId: sprite }, { cardId: sprite }] },
      { board: [{ cardId: unit }, { cardId: small }] },
    );
    end(game);
    end(game);
    const victim = game.id("p2", small),
      other = game.id("p2", unit, "board");
    expect(game.state.prompt).toMatchObject({ type: "selectCards", player: "p2", min: 1, max: 1 });
    game.playerOne.expectFailure({ type: "chooseCards", cards: [victim] });
    game.playerTwo.expectFailure({ type: "chooseCards", cards: [] });
    const saved = JSON.parse(JSON.stringify(game.state));
    const action = { type: "chooseCards" as const, cards: [victim] };
    expect([...suggestedActions(saved, "p2")]).toContainEqual(action);
    const replay = applyAction(saved, "p2", action);
    game.act("p2", action);
    expect(JSON.parse(JSON.stringify(replay))).toEqual(
      JSON.parse(JSON.stringify({ ok: true, state: game.state })),
    );
    settle(game);
    expect(game.card(victim).zone).toBe("trash");
    expect(game.card(other).zone).toBe("board");
    expect(game.playerOne.state.unitsDiedInBeginningThisTurn).toBe(2);
    expect(game.state.prompt).toBeUndefined();
  });
  it("does not observe ordinary main-phase deaths", () => {
    const game = setup(
      { hand: [kill], board: [{ cardId: shard }, { cardId: unit }] },
      { board: [{ cardId: unit }] },
    );
    play(game, kill, [[game.id("p1", unit, "board")]]);
    expect(game.state.prompt).toBeUndefined();
    expect(game.ids("p2", unit, "board")).toHaveLength(1);
  });
  it("does not observe enemy Beginning deaths", () => {
    const game = setup(
      { board: [{ cardId: shard }] },
      { board: [{ cardId: sprite }, { cardId: unit }] },
    );
    end(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.ids("p2", unit, "board")).toHaveLength(1);
  });
  it("finishes if the opponent has no units", () => {
    const game = setup({ board: [{ cardId: shard }, { cardId: sprite }] });
    end(game);
    end(game);
    expect(game.state.phase).toBe("main");
    expect(game.state.prompt).toBeUndefined();
  });
  it("does not count a death replaced by Hourglass", () => {
    const game = setup(
      { board: [{ cardId: shard }, { cardId: sprite }, { cardId: "ogn-077-298" }] },
      { board: [{ cardId: unit }] },
    );
    end(game);
    end(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.ids("p2", unit, "board")).toHaveLength(1);
  });
});

describe("three excess combat damage", () => {
  for (const field of ["ogn-278-298", grounds])
    for (const marked of [0, 1])
      it(`Yeti and ${field} require at least three excess (marked=${marked})`, () => {
        const game = setup(
          { board: [{ cardId: yeti }] },
          { board: [{ cardId: unit, damage: marked, location: "battlefield:0" }] },
          field,
        );
        combat(game, [game.id("p1", yeti)]);
        expect(game.ids("p1", gold, "board")).toHaveLength(marked ? 2 : 0);
        expect(game.ids("p1", bird, "board")).toHaveLength(marked && field === grounds ? 1 : 0);
        for (const id of [...game.ids("p1", gold, "board"), ...game.ids("p1", bird, "board")])
          expect(game.card(id)).toMatchObject({ ready: false, location: "p1:base" });
      });
  it("uses the whole attacking group's excess, not just Yeti's Might", () => {
    const game = setup(
      { board: [{ cardId: yeti }, { cardId: small }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    combat(game, [game.id("p1", yeti), game.id("p1", small)]);
    expect(game.ids("p1", gold, "board")).toHaveLength(2);
  });
  it("does not reward an uncontested conquer", () => {
    const game = setup({ legend: vi, board: [{ cardId: yeti }] }, {}, grounds);
    combat(game, [game.id("p1", yeti)]);
    expect(game.ids("p1", gold, "board")).toHaveLength(0);
    expect(game.ids("p1", bird, "board")).toHaveLength(0);
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(game.id("p1", vi)).ready).toBe(true);
  });
  it("does not reward a hold", () => {
    const game = setup(
      { legend: vi, board: [{ cardId: yeti, location: "battlefield:0" }] },
      {},
      grounds,
    );
    end(game);
    end(game);
    expect(game.playerOne.state.points).toBe(1);
    expect(game.ids("p1", gold, "board")).toHaveLength(0);
    expect(game.ids("p1", bird, "board")).toHaveLength(0);
    expect(game.state.prompt).toBeUndefined();
  });
  for (const targetPlayer of ["p1", "p2"] as const)
    it(`Piltover Enforcer may ready a ${targetPlayer} unit`, () => {
      const game = setup(
        { legend: vi, board: [{ cardId: yeti }, { cardId: unit, ready: false }] },
        {
          board: [
            { cardId: small, location: "battlefield:0" },
            { cardId: unit, ready: false },
          ],
        },
      );
      const target = game.id(targetPlayer, unit, "board"),
        legend = game.id("p1", vi);
      combat(game, [game.id("p1", yeti)]);
      expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
      expect(game.card(legend).ready).toBe(true);
      game.playerOne.chooseTargets([[target]], { payCost: true });
      expect(game.card(legend).ready).toBe(false);
      expect(game.card(target).ready).toBe(false);
      settle(game);
      expect(game.card(target).ready).toBe(true);
    });
  it("Piltover Enforcer may decline without exhausting", () => {
    const game = setup(
      { legend: vi, board: [{ cardId: yeti }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    combat(game, [game.id("p1", yeti)]);
    game.playerOne.chooseTargets([], { payCost: false });
    settle(game);
    expect(game.card(game.id("p1", vi)).ready).toBe(true);
  });
  it("does not offer Piltover Enforcer with only two excess", () => {
    const game = setup(
      { legend: vi, board: [{ cardId: yeti }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    combat(game, [game.id("p1", yeti)]);
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(game.id("p1", vi)).ready).toBe(true);
  });
});
