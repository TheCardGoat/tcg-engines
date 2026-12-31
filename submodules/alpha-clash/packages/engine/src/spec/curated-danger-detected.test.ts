import { expect, it } from "vite-plus/test";
import { action, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
import { alphaClashExpertCandidates } from "../automation/candidates.ts";
const danger = getCard("ac-sotv-034"),
  trap = getCard("ac-ac1-019"),
  ambush = getCard("ac-ac6-120"),
  blue = getCard("ac-ac4-113"),
  body = getCard("ac-ac3-007");
const target = { type: "card", zones: ["accessory"], chosen: true } as const;
function settle(g: Spec) {
  for (let i = 0; i < 30 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
it.each(["returnToHand", "banish", "turnFaceUp"] as const)(
  "Danger cancels its entire paragraph if a response makes its target illegal: %s",
  (type) => {
    const response = action({
      id: `danger-response-${type}`,
      name: "Response",
      colors: [],
      cost: { total: 0 },
      subtype: "quick",
      counterTags: ["counter-play"],
      effects: [{ type, target }],
    });
    const g = Spec.fromFixture({
      definitions: [response],
      playerOne: { hand: [danger, body], resource: [blue] },
      playerTwo: {
        accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }],
        hand: [response, body],
      },
    });
    const c = g.playerTwo.at(trap, "accessory");
    g.playerOne.play(danger, c);
    g.playerTwo.respond(response, c);
    settle(g);
    expect(g.playerOne.handCount()).toBe(1);
    expect(g.playerOne.zone(body)).toBe("hand");
    expect(g.playerTwo.at(body, "hand").zone).toBe("hand");
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.zone(c)).toBe(
      type === "returnToHand" ? "hand" : type === "banish" ? "banished" : "accessory",
    );
    expect(g.playerOne.at(blue, "resource").ready).toBe(false);
    expect(g.playerOne.zone(danger)).toBe("oblivion");
  },
);
it("Danger returns a Trap and lets its owner discard the exact second duplicate after JSON", () => {
  const g = Spec.fromFixture({
      playerOne: { hand: [danger], resource: [blue] },
      playerTwo: { accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }], hand: [body, body] },
    }),
    copies = g.playerTwo.instances(body).map((c) => c.instanceId),
    id = g.playerTwo.at(trap, "accessory").instanceId;
  g.playerOne.playAndResolve(danger, g.state.cards[id]);
  expect(g.state.cards[id].zone).toBe("hand");
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state))),
    choice = saved.state.pendingChoices[0];
  expect(choice.playerId).toBe("player-two");
  saved.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: copies[1],
  });
  expect(saved.state.cards[copies[0]].zone).toBe("hand");
  expect(saved.state.cards[copies[1]].zone).toBe("oblivion");
  expect(saved.state.cards[id].zone).toBe("hand");
});
it("Danger may discard the returned Trap when its owner's hand was empty", () => {
  const g = Spec.fromFixture({
    playerOne: { hand: [danger], resource: [blue] },
    playerTwo: { accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }] },
  });
  g.playerOne.playAndResolve(danger, g.playerTwo.at(trap, "accessory"));
  expect(g.playerTwo.zone(trap)).toBe("oblivion");
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("Danger sends an Ambush Clash to Oblivion without playing it or making its owner discard", () => {
  const g = Spec.fromFixture({
    playerOne: { hand: [danger], resource: [blue] },
    playerTwo: { accessory: [{ card: ambush, faceDown: true, setOnTurn: 1 }], hand: [body] },
  });
  g.playerOne.playAndResolve(danger, g.playerTwo.at(ambush, "accessory"));
  expect(g.playerTwo.zone(ambush)).toBe("oblivion");
  expect(g.playerTwo.zone(body)).toBe("hand");
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.cardsPlayedThisTurn["player-two"].clash ?? 0).toBe(0);
});
it("Danger binds the owner rather than the current controller for return and discard", () => {
  const steal = action({
    id: "danger-steal",
    name: "Steal",
    colors: [],
    cost: { total: 0 },
    subtype: "basic",
    effects: [{ type: "takeControl", target }],
  });
  const g = Spec.fromFixture({
      definitions: [steal],
      playerOne: { hand: [steal, danger, body], resource: [blue] },
      playerTwo: { accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }], hand: [body] },
    }),
    id = g.playerTwo.at(trap, "accessory").instanceId;
  g.playerOne.playAndResolve(steal, g.state.cards[id]);
  expect(g.state.cards[id].controller).toBe("player-one");
  g.playerOne.playAndResolve(danger, g.state.cards[id]);
  expect(g.state.pendingChoices[0].playerId).toBe("player-two");
  expect(g.state.cards[id]).toMatchObject({
    zone: "hand",
    owner: "player-two",
    controller: "player-two",
  });
  expect(g.playerOne.zone(body)).toBe("hand");
});
it.each(["face-up", "clash", "missing"])(
  "Danger rejects an illegal declaration atomically: %s",
  (kind) => {
    const g = Spec.fromFixture({
        playerOne: { hand: [danger], resource: [blue] },
        playerTwo: { accessory: [trap], clash: [body] },
      }),
      before = structuredClone(g.state);
    expect(
      g.fail({
        type: "playCard",
        playerId: "player-one",
        cardId: g.playerOne.hand(danger).instanceId,
        targetId:
          kind === "face-up"
            ? g.playerTwo.at(trap, "accessory").instanceId
            : kind === "clash"
              ? g.playerTwo.at(body, "clash").instanceId
              : undefined,
      }),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it("the agent enumerates Danger with each legal facedown target instead of an untargeted play", () => {
  const g = Spec.fromFixture({
      playerOne: {
        hand: [danger],
        resource: [blue],
        accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }],
      },
      playerTwo: { accessory: [{ card: ambush, faceDown: true, setOnTurn: 1 }, trap] },
    }),
    source = g.playerOne.hand(danger).instanceId;
  const commands = alphaClashExpertCandidates(g.state, "player-one").filter(
    (c) => c.type === "playCard" && c.cardId === source,
  );
  expect(new Set(commands.flatMap((c) => (c.type === "playCard" ? [c.targetId] : [])))).toEqual(
    new Set([
      g.playerOne.at(trap, "accessory").instanceId,
      g.playerTwo.at(ambush, "accessory").instanceId,
    ]),
  );
});
