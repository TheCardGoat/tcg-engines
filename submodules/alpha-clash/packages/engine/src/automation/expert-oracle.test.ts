import { describe, expect, it } from "vite-plus/test";
import {
  action,
  allCards,
  clashCard,
  contender,
  skirmisher,
  tormentor,
  vanguard,
} from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
import { applyCommand } from "../commands.ts";
import { projectState } from "../projection.ts";
import { createAlphaClashExpert } from "./expert-oracle.ts";
import { alphaClashExpertCandidates } from "./candidates.ts";
import { alphaClashSearchActor, alphaClashSearchKey, forkAlphaClashState } from "./search-state.ts";

const body = clashCard({
  id: "expert-body",
  name: "Expert body",
  affiliation: "alpha",
  colors: ["red"],
  cost: { total: 1 },
  attack: 8,
  defense: 8,
});
const buff = action({
  id: "expert-buff",
  name: "Expert buff",
  colors: ["red"],
  subtype: "basic",
  cost: { total: 0 },
  effects: [
    {
      type: "modifyStats",
      target: { type: "card", controller: "friendly", zones: ["clash"], chosen: true },
      attack: 5,
      defense: 0,
      duration: "endOfTurn",
    },
  ],
});
const quietHero = contender({
  id: "expert-quiet-hero",
  name: "Quiet hero",
  colors: [],
  affiliation: "alpha",
  health: 30,
  attack: 0,
  defense: 1,
});
const blue = action({
  id: "expert-blue",
  name: "Blue resource",
  colors: ["blue"],
  subtype: "basic",
  cost: { total: 0 },
  effects: [],
});
const red = action({
  id: "expert-red",
  name: "Red resource",
  colors: ["red"],
  subtype: "basic",
  cost: { total: 0 },
  effects: [],
});

function step(game: Spec, expert: ReturnType<typeof createAlphaClashExpert>) {
  const seat = alphaClashSearchActor(game.state);
  if (!seat) throw Error("No actor");
  const before = structuredClone(game.state);
  const decision = expert.decide(game.state, seat);
  expect(game.state).toEqual(before);
  expect(decision.command).not.toBeNull();
  if (!decision.command) throw Error("No command");
  game.run(decision.command);
  return decision;
}

describe("Alpha Clash full-information Expert", () => {
  it("is deterministic, uses isolated native transitions, and obeys the node budget", () => {
    const game = Spec.fromFixture({
      definitions: [body, buff, red, blue],
      playerOne: { hand: [body, buff], clash: [skirmisher], resource: [red] },
    });
    const expert = createAlphaClashExpert({ maxNodes: 192 });
    const before = structuredClone(game.state);
    const a = expert.decide(game.state, "player-one");
    expect(expert.decide(game.state, "player-one")).toEqual(a);
    expect(a.diagnostics.nodesEvaluated).toBeLessThanOrEqual(192);
    expect(game.state).toEqual(before);
    expect(a.command && applyCommand(forkAlphaClashState(game.state), a.command).success).toBe(
      true,
    );
  });

  it("plays a buff before its attack to reach lethal damage", () => {
    const game = Spec.fromFixture({
      definitions: [body, buff, red, blue],
      playerOne: { clash: [body], hand: [buff] },
      playerTwo: { health: 10 },
    });
    const expert = createAlphaClashExpert();
    expect(step(game, expert).command).toMatchObject({ type: "playCard" });
    for (let i = 0; i < 30 && game.state.phase.name !== "complete"; i++) step(game, expert);
    expect(game.state.phase).toMatchObject({ name: "complete", winner: "player-one" });
  });

  it("uses two obstructors to stop Torment instead of accepting lethal damage", () => {
    const game = Spec.fromFixture({
      definitions: [body, buff, red, blue, quietHero],
      playerOne: { contender: quietHero, clash: [tormentor] },
      playerTwo: { clash: [skirmisher, vanguard], health: 1 },
    });
    game.playerOne.attack(tormentor, game.playerTwo.contender());
    for (let i = 0; i < 10 && game.state.clash?.step !== "obstruct"; i++) {
      const seat = alphaClashSearchActor(game.state)!;
      game.run({ type: "pass", playerId: seat });
    }
    const decision = step(game, createAlphaClashExpert());
    expect(decision.command).toMatchObject({ type: "declareObstructors" });
    if (decision.command?.type === "declareObstructors")
      expect(decision.command.obstructorIds).toHaveLength(2);
  });

  it("resources the color needed by the remaining hand", () => {
    const threat = clashCard({
      ...body,
      affiliation: "alpha",
      id: "expert-blue-threat",
      colors: ["blue"],
      cost: { total: 1, pips: { blue: 1 } },
    });
    const game = Spec.fromFixture({
      phase: { name: "expansion", step: "resource" },
      definitions: [body, buff, red, blue, threat],
      playerOne: { hand: [red, blue, threat] },
    });
    const command = step(game, createAlphaClashExpert()).command;
    expect(command).toMatchObject({
      type: "deployResource",
      cardId: game.playerOne.at(blue, "resource").instanceId,
    });
  });

  it("generates each choice of a multi-target Manifest play", () => {
    const card = (name: string) => allCards().find((entry) => entry.name === name)!;
    const game = Spec.fromFixture({
      definitions: [body, buff, red, blue],
      playerOne: {
        contender: card("Valen Solariel, Healer of Eldralore"),
        hand: [card("Endless Cycle")],
        oblivion: [red, red, red, red, blue],
        deck: [red, red, red, red],
      },
    });
    const candidates = alphaClashExpertCandidates(game.state, "player-one").filter(
      (command) => command.type === "playCard" && command.manifest,
    );
    expect(candidates.length).toBeGreaterThan(1);
    expect(
      candidates.some((command) => applyCommand(forkAlphaClashState(game.state), command).success),
    ).toBe(true);
  });

  it("does not change the player projection when inspecting private hands or deck order", () => {
    const game = Spec.fromFixture({
      definitions: [body, buff, red, blue],
      playerOne: { hand: [body], resource: [red] },
      playerTwo: { hand: [buff], deck: [blue, red] },
    });
    const before = projectState(game.state, "player-one");
    createAlphaClashExpert().decide(game.state, "player-one");
    expect(projectState(game.state, "player-one")).toEqual(before);
    const other = forkAlphaClashState(game.state);
    other.deckOrder["player-two"].reverse();
    expect(alphaClashSearchKey(other)).not.toBe(alphaClashSearchKey(game.state));
  });

  it("changes its plan when a private opposing hand can negate the buff", () => {
    const counter = action({
      id: "expert-counter",
      name: "Counter",
      colors: [],
      cost: { total: 0 },
      subtype: "quick",
      counterTags: ["counter-play"],
      effects: [{ type: "negate" }],
    });
    const without = Spec.fromFixture({
      definitions: [body, buff, counter],
      playerOne: { clash: [body], hand: [buff] },
      playerTwo: { health: 10 },
    });
    const withCounter = Spec.fromFixture({
      definitions: [body, buff, counter],
      playerOne: { clash: [body], hand: [buff] },
      playerTwo: { health: 10, hand: [counter] },
    });
    expect(createAlphaClashExpert().decide(without.state, "player-one").command?.type).toBe(
      "playCard",
    );
    const decision = createAlphaClashExpert().decide(withCounter.state, "player-one");
    expect(decision.command?.type).toBe("initiateClash");
    expect(
      decision.command &&
        applyCommand(forkAlphaClashState(withCounter.state), decision.command).success,
    ).toBe(true);
  });

  it("does not loop through a free optional activation and decline", () => {
    const optional = clashCard({
      ...body,
      affiliation: "alpha",
      id: "expert-optional",
      attack: 0,
      abilities: [
        {
          kind: "activated",
          text: "You may draw one.",
          effects: [
            {
              type: "optional",
              prompt: "Draw?",
              effects: [{ type: "draw", controller: "friendly", amount: 1 }],
            },
          ],
        },
      ],
    });
    const game = Spec.fromFixture({
      definitions: [optional],
      playerOne: { clash: [optional], deck: [] },
    });
    const expert = createAlphaClashExpert();
    const seen = new Set<string>();
    const turn = game.state.turnNumber;
    for (
      let i = 0;
      i < 8 && game.state.turnNumber === turn && game.state.phase.name !== "complete";
      i++
    ) {
      const key = alphaClashSearchKey(game.state);
      expect(seen.has(key)).toBe(false);
      seen.add(key);
      step(game, expert);
    }
    expect(game.state.turnNumber > turn || game.state.phase.name === "complete").toBe(true);
  });

  it("ignores log and pending-id counters for cycles but keeps gameplay counters", () => {
    const game = Spec.fromFixture({
      definitions: [body, buff, red, blue],
      playerOne: { hand: [body] },
    });
    const same = forkAlphaClashState(game.state);
    same.nextLogNumber += 12;
    same.nextChoiceNumber += 1;
    same.nextStandbyNumber += 1;
    same.stateID = 99;
    expect(alphaClashSearchKey(same)).toBe(alphaClashSearchKey(game.state));
    same.players["player-one"].health--;
    expect(alphaClashSearchKey(same)).not.toBe(alphaClashSearchKey(game.state));
  });
});
