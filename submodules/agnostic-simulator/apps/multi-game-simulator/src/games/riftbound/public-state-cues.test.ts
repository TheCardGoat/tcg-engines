import { describe, expect, it } from "vitest";
import { publicStateCues } from "./public-state-cues";

const player = { points: 0, energy: 0, spellEnergy: 0, power: {} };
const state = { players: { p1: player, p2: player }, turn: 1, phase: "main" };

describe("public state audio cues", () => {
  it("signals the result once from the viewing seat", () => {
    const ended = { ...state, winner: "p2", phase: "finished" };
    expect(publicStateCues(state, ended, "p1")).toEqual(["game.loss"]);
    expect(publicStateCues(state, ended, "p2")).toEqual(["game.win"]);
    expect(publicStateCues(ended, ended, "p1")).toEqual([]);
  });

  it("signals score changes for either player, once per transition", () => {
    const scored = {
      ...state,
      players: { p1: { ...player, points: 1 }, p2: { ...player, points: 2 } },
    };
    expect(publicStateCues(state, scored, "p1")).toEqual(["counter.land"]);
    expect(publicStateCues(scored, scored, "p1")).toEqual([]);
  });
});
