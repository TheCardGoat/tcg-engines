import { expect, it } from "vite-plus/test";
import { action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import { previewResourceCost } from "../index.ts";
import { Spec } from "../testing/index.ts";
const queen = getCard("ac-ac5-012"),
  black = getCard("ac-ac4-008"),
  green = getCard("ac-ac2-025");
const death = clashCard({
  id: "queen-death",
  name: "Death, First",
  characterName: "Death",
  affiliation: "harbinger",
  colors: ["black"],
  cost: { total: 1 },
  attack: 2,
  defense: 4,
});
const deaths = Array.from({ length: 6 }, (_, i) => ({
  ...death,
  id: `queen-death-${i}`,
  name: `Death, ${i}`,
}));
function settle(g: Spec) {
  for (let n = 0; n < 30 && g.state.responseWindow && !g.state.pendingChoices.length; n++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function command(g: Spec, count?: number) {
  return {
    type: "playCard" as const,
    playerId: "player-one" as const,
    cardId: g.playerOne.at(queen, "hand").instanceId,
    ...(count === undefined ? {} : { selfCostReductionCount: count }),
  };
}
it.each([0, 1, 2, 3, 4, 6])(
  "Queen reduces black requirements and total for %s distinct Death names, capped at three",
  (n) => {
    const reduction = Math.min(n, 3),
      g = Spec.fromFixture({
        definitions: deaths,
        playerOne: {
          hand: [queen],
          oblivion: deaths.slice(0, n),
          resource: [...Array.from({ length: 3 - reduction }, () => black), green, green, green],
        },
      });
    expect(previewResourceCost(g.state, command(g))).toMatchObject({
      total: 6 - reduction,
      pips: { black: 3 - reduction },
    });
    g.run(command(g));
    settle(g);
    expect(g.playerOne.at(queen, "clash")).toBeDefined();
    expect(
      Object.values(g.state.cards).filter(
        (c) => c.controller === "player-one" && c.zone === "resource" && c.ready,
      ),
    ).toHaveLength(0);
  },
);
it.each([0, 1, 2, 3])(
  "Queen can apply exactly %s of its optional per-name reductions through JSON",
  (count) => {
    const g = Spec.fromFixture({
      definitions: deaths,
      playerOne: {
        hand: [queen],
        oblivion: deaths.slice(0, 3),
        resource: [black, black, black, green, green, green],
      },
    });
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state))),
      before = structuredClone(saved.state);
    expect(previewResourceCost(saved.state, command(saved, count))).toMatchObject({
      total: 6 - count,
      pips: { black: 3 - count },
    });
    expect(saved.state).toEqual(before);
    saved.run(command(saved, count));
    settle(saved);
    expect(saved.playerOne.at(queen, "clash")).toBeDefined();
    expect(
      Object.values(saved.state.cards).filter(
        (c) => c.controller === "player-one" && c.zone === "resource" && c.ready,
      ),
    ).toHaveLength(count);
  },
);
it("Queen counts distinct full names only among friendly Death Clash cards in Oblivion", () => {
  const otherPrinting = { ...death, id: "queen-other-printing" },
    impostor = { ...death, id: "queen-impostor", name: "Death's friend", characterName: "Moxie" };
  const actionDeath = action({
    id: "queen-action",
    name: "Death's Action",
    colors: [],
    cost: { total: 0 },
    subtype: "basic",
    effects: [],
  });
  const g = Spec.fromFixture({
    definitions: [death, otherPrinting, impostor, actionDeath, ...deaths],
    playerOne: {
      hand: [queen, deaths[1]],
      clash: [deaths[2]],
      resource: [black, black, green, green, green],
      oblivion: [death, death, otherPrinting, impostor, actionDeath],
    },
    playerTwo: { oblivion: [deaths[3]] },
  });
  expect(previewResourceCost(g.state, command(g))).toMatchObject({ total: 5, pips: { black: 2 } });
  g.run(command(g));
  settle(g);
  expect(g.playerOne.at(queen, "clash")).toBeDefined();
});
it.each([-1, 0.5, 4, Number.NaN, Number.POSITIVE_INFINITY])(
  "Queen rejects invalid reduction count %s atomically",
  (count) => {
    const g = Spec.fromFixture({
        definitions: deaths,
        playerOne: {
          hand: [queen],
          oblivion: deaths.slice(0, 3),
          resource: [black, black, black, green, green, green],
        },
      }),
      before = structuredClone(g.state);
    expect(g.fail(command(g, count))).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it("Queen rejects a count greater than the eligible names, or conflicting decline declarations", () => {
  const g = Spec.fromFixture({
      definitions: [death],
      playerOne: {
        hand: [queen],
        oblivion: [death],
        resource: [black, black, black, green, green, green],
      },
    }),
    before = structuredClone(g.state);
  expect(g.fail(command(g, 2))).toBeTruthy();
  expect(g.state).toEqual(before);
  expect(g.fail({ ...command(g, 1), declineSelfCostReduction: true })).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Queen's optional discount can be declined in full", () => {
  const g = Spec.fromFixture({
      definitions: deaths,
      playerOne: {
        hand: [queen],
        oblivion: deaths.slice(0, 3),
        resource: [black, black, black, green, green, green],
      },
    }),
    cmd = { ...command(g), declineSelfCostReduction: true };
  expect(previewResourceCost(g.state, cmd)).toMatchObject({ total: 6, pips: { black: 3 } });
  g.run(cmd);
  settle(g);
  expect(g.playerOne.at(queen, "clash")).toBeDefined();
});
it.each(["total", "black"])(
  "Queen rejects insufficient %s payment after applying its discount",
  (kind) => {
    const g = Spec.fromFixture({
        definitions: deaths,
        playerOne: {
          hand: [queen],
          oblivion: [deaths[0]],
          resource:
            kind === "total" ? [black, black, green, green] : [black, green, green, green, green],
        },
      }),
      before = structuredClone(g.state);
    expect(g.fail(command(g))).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it("an unrelated card cannot declare Queen's optional count", () => {
  const g = Spec.fromFixture({
      definitions: [death],
      playerOne: { hand: [death], resource: [black] },
    }),
    before = structuredClone(g.state);
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(death, "hand").instanceId,
      selfCostReductionCount: 0,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Queen's paid cost stays fixed when a response removes a counted Death from Oblivion", () => {
  const response = action({
    id: "queen-response",
    name: "Banish Death",
    colors: [],
    cost: { total: 0 },
    subtype: "quick",
    counterTags: ["counter-play"],
    effects: [{ type: "banish", target: { type: "card", zones: ["oblivion"], chosen: true } }],
  });
  const g = Spec.fromFixture({
    definitions: [...deaths, response],
    playerOne: { hand: [queen], oblivion: deaths.slice(0, 3), resource: [green, green, green] },
    playerTwo: { hand: [response] },
  });
  g.run(command(g));
  g.playerTwo.respond(response, g.playerOne.at(deaths[0], "oblivion"));
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  settle(saved);
  expect(saved.playerOne.at(queen, "clash")).toBeDefined();
  expect(saved.playerOne.zone(deaths[0])).toBe("banished");
});
it.each(["flight", "interception"] as const)(
  "Queen's Flight requires Flight or Interception to obstruct (%s)",
  (keyword) => {
    const blocker = clashCard({
      ...death,
      affiliation: "harbinger",
      id: "queen-blocker",
      name: "Blocker",
      keywords: [keyword],
    });
    const g = Spec.fromFixture({
      definitions: [death, blocker],
      playerOne: { clash: [queen] },
      playerTwo: { clash: [death, blocker] },
    });
    g.playerOne.attack(queen, g.playerTwo.contender());
    settle(g);
    if (g.state.clash?.step === "counter") g.playerTwo.passRound();
    const before = structuredClone(g.state);
    expect(g.playerTwo.obstructFail([death])).toBeTruthy();
    expect(g.state).toEqual(before);
    g.playerTwo.obstruct([blocker]);
    expect(g.state.clash?.obstructors).toEqual([g.playerTwo.at(blocker, "clash").instanceId]);
  },
);
it.each([0, 1, 2])(
  "Queen played from Oblivion counts only the %s Death names left there after its proposal",
  (n) => {
    const breath = getCard("ac-ac5-084"),
      white = getCard("ac-ac1-051");
    const g = Spec.fromFixture({
      definitions: deaths,
      playerOne: {
        hand: [breath],
        oblivion: [queen, ...deaths.slice(0, n)],
        resource: [black, black, black, white, green, green, green],
      },
    });
    const id = g.playerOne.at(queen, "oblivion").instanceId;
    g.playerOne.play(breath);
    settle(g);
    const choice = g.state.pendingChoices[0];
    expect(choice).toHaveProperty("effectPlay");
    const cmd = {
        type: "resolveChoice" as const,
        playerId: "player-one" as const,
        choiceId: choice.id,
        optionId: id,
      },
      before = structuredClone(g.state);
    expect(previewResourceCost(g.state, cmd)).toMatchObject({
      total: 7 - n,
      pips: { white: 1, black: 3 - n },
    });
    expect(g.state).toEqual(before);
    g.run(cmd);
    settle(g);
    expect(g.state.cards[id].zone).toBe("clash");
  },
);
