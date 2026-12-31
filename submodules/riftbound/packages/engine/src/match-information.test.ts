import { expect, it } from "vitest";
import { Match, fields } from "./match-test-helpers.ts";
import { RiftboundTestEngine, projectMatch } from "./index.ts";
const smite = "unl-007-219",
  hourglass = "ogn-077-298",
  rune = "ogn-007-298";
function setup(hand: string[]) {
  const match = new Match();
  match.start();
  const game = new RiftboundTestEngine(
    { p1: { hand, board: [{ cardId: rune }], points: 2 } },
    fields.slice(0, 2),
  );
  match.state.game = game.state;
  return { match, game };
}
it("affirming, denying or declining to name Smite in hand gives identical opponent statements whether or not it is there", () => {
  const views = [smite, hourglass].map((secret) => {
    const { match } = setup([secret]);
    const before = structuredClone(match.state.game);
    for (const answer of [true, false, null]) {
      match.act("p1", {
        type: "answerGameQuestion",
        statement: { subject: "ownHandContains", cardName: "Smite", answer },
      });
    }
    const view = projectMatch(match.state, "p2");
    expect(view.game?.players.p1.hand).toBeUndefined();
    expect(match.state.game).toEqual(before);
    expect(view.informationAnswers?.map((entry) => entry.statement.answer)).toEqual([
      true,
      false,
      null,
    ]);
    expect(view.informationAnswers?.every((entry) => entry.speaker === "p1")).toBe(true);
    return view.informationAnswers;
  });
  expect(views[0]).toEqual(views[1]);
});
it("answering a public hand count, score or Energy question requires the current value even when the cards are private", () => {
  const { match, game } = setup([smite]);
  for (const [subject, value] of [
    ["score", 2],
    ["handCount", 1],
    ["energy", 0],
  ] as const) {
    for (const answer of [null, value + 1])
      match.reject(
        "p1",
        { type: "answerGameQuestion", statement: { subject, player: "p1", answer } },
        "accurate answer",
      );
    match.act("p2", {
      type: "answerGameQuestion",
      statement: { subject, player: "p1", answer: value },
    });
  }
  match.act("p1", {
    type: "gameAction",
    action: { type: "rune", card: game.id("p1", rune, "board"), mode: "energy" },
  });
  match.reject(
    "p2",
    { type: "answerGameQuestion", statement: { subject: "energy", player: "p1", answer: 0 } },
    "accurate answer",
  );
  match.act("p2", {
    type: "answerGameQuestion",
    statement: { subject: "energy", player: "p1", answer: 1 },
  });
  expect(projectMatch(match.state, "p1").informationAnswers).toHaveLength(4);
});
it("an opponent can decline a derived recycle question but cannot falsely deny a publicly recycled rune", () => {
  const { match, game } = setup([smite]);
  const instance = game.id("p1", rune, "board");
  const question = { subject: "publiclyRecycled", instance } as const;
  match.act("p2", { type: "answerGameQuestion", statement: { ...question, answer: false } });
  match.act("p1", { type: "gameAction", action: { type: "rune", card: instance, mode: "power" } });
  match.state = JSON.parse(JSON.stringify(match.state));
  match.act("p2", { type: "answerGameQuestion", statement: { ...question, answer: null } });
  match.reject(
    "p2",
    { type: "answerGameQuestion", statement: { ...question, answer: false } },
    "Derived information",
  );
  match.act("p2", { type: "answerGameQuestion", statement: { ...question, answer: true } });
  expect(
    projectMatch(match.state, "p1").informationAnswers?.map((x) => x.statement.answer),
  ).toEqual([false, null, true]);
});

it("showing one actual hand card leaves the remaining hand private and preserves priority", () => {
  const { match, game } = setup([smite, hourglass]);
  const before = structuredClone(match.state.game);
  const gear = game.id("p1", hourglass, "hand");
  match.reject("p2", { type: "showHand", cards: [gear] }, "own hand");
  match.reject("p1", { type: "showHand", cards: [gear, gear] }, "distinct cards");
  match.act("p1", { type: "showHand", cards: [gear] });
  const view = projectMatch(match.state, "p2");
  expect(view.opponentLastShown).toEqual([hourglass]);
  expect(view.game?.players.p1.hand).toBeUndefined();
  expect(match.state.game).toEqual(before);
  view.opponentLastShown?.pop();
  expect(projectMatch(match.state, "p2").opponentLastShown).toEqual([hourglass]);
  match.act("p1", { type: "showHand" });
  expect(projectMatch(match.state, "p2").opponentLastShown).toEqual([smite, hourglass]);
  match.win("p2");
  match.start();
  expect(projectMatch(match.state, "p2").opponentLastShown).toBeUndefined();
});
