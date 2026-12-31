import { expect, it } from "vite-plus/test";
import type {
  AcActionCard,
  AcClashCard,
  AcContenderCard,
  AcAccessoryCard,
  AcController,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";

const resource: AcActionCard = {
  id: "history-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [],
};
const flip: AcActionCard = {
  ...resource,
  id: "history-flip",
  name: "Flip",
  effects: [{ type: "flipContender", controller: "friendly" }],
};
const bounce: AcActionCard = {
  ...resource,
  id: "history-bounce",
  name: "Bounce",
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", zones: ["clash", "accessory", "oblivion"], chosen: true },
    },
  ],
};
const steal: AcActionCard = {
  ...resource,
  id: "history-steal",
  name: "Steal",
  effects: [{ type: "takeControl", target: { type: "card", zones: ["clash"], chosen: true } }],
};
const front: AcContenderCard = {
  id: "history-front",
  name: "Front",
  cardType: "contender",
  health: 25,
  attack: 0,
  defense: 0,
  colors: [],
  otherFaceId: "history-back",
};
const body: AcClashCard = {
  id: "history-body",
  name: "Body",
  cardType: "clash",
  attack: 2,
  defense: 5,
  cost: { total: 0 },
  colors: [],
};
const accessory: AcAccessoryCard = {
  id: "history-accessory",
  name: "Accessory",
  cardType: "accessory",
  subtype: "weapon",
  attachCost: {},
  cost: { total: 0 },
  colors: [],
};
const replaced: AcClashCard = {
  ...body,
  id: "history-replaced",
  name: "Replaced",
  abilities: [
    { kind: "static", text: "Banish on leave", banishOnLeave: { target: { type: "self" } } },
  ],
};
function game(controller: AcController = "friendly") {
  const back: AcContenderCard = {
    ...front,
    id: "history-back",
    name: "Back",
    otherFaceId: front.id,
    abilities: [
      {
        kind: "triggered",
        text: "Draw after an actual return this turn",
        trigger: { event: "contenderFlipped" },
        condition: {
          type: "clashReturnedToHandCount",
          controller,
          comparison: { operator: "gte", value: 1 },
        },
        effects: [{ type: "draw", controller: "friendly", amount: 1 }],
      },
    ],
  };
  return Spec.fromFixture({
    definitions: [front, back, body, resource, flip, bounce, steal, accessory, replaced],
    playerOne: {
      contender: front,
      clash: [body, replaced],
      accessory: [accessory],
      oblivion: [body],
      hand: [bounce, bounce, steal, flip, flip, flip],
      deck: [resource, resource, resource, resource],
    },
    playerTwo: { contender: front, clash: [body], deck: [resource, resource, resource] },
  });
}
function checkFlip(g: Spec, draws: boolean) {
  const count = g.playerOne.handCount();
  g.playerOne.playAndResolve(flip);
  expect(g.playerOne.handCount()).toBe(count - 1 + Number(draws));
}
it("A friendly Clash-to-hand return enables the new face's draw", () => {
  const g = game();
  g.playerOne.playAndResolve(bounce, g.playerOne.at(body, "clash"));
  checkFlip(g, true);
});
it("No return does not enable the draw", () => checkFlip(game(), false));
it.each(["accessory", "oblivion"] as const)("A return from %s does not count", (zone) => {
  const g = game();
  g.playerOne.playAndResolve(bounce, g.playerOne.at(zone === "accessory" ? accessory : body, zone));
  checkFlip(g, false);
});
it("An opposing Clash return does not count for the friendly player", () => {
  const g = game();
  g.playerOne.playAndResolve(bounce, g.playerTwo.at(body, "clash"));
  checkFlip(g, false);
});
it.each(["opponent", "any"] as const)(
  "An opposing Clash return counts for %s scope",
  (controller) => {
    const g = game(controller);
    g.playerOne.playAndResolve(bounce, g.playerTwo.at(body, "clash"));
    checkFlip(g, true);
  },
);
it("A borrowed Clash returns to its owner, so neither player's own-zone condition is met", () => {
  const g = game("any");
  const target = g.playerTwo.at(body, "clash");
  g.playerOne.playAndResolve(steal, target);
  g.playerOne.playAndResolve(bounce, target);
  expect(target.zone).toBe("hand");
  expect(target.controller).toBe("player-two");
  checkFlip(g, false);
});
it("A replaced return to Banishment does not count", () => {
  const g = game();
  const target = g.playerOne.at(replaced, "clash");
  g.playerOne.playAndResolve(bounce, target);
  expect(target.zone).toBe("banished");
  checkFlip(g, false);
});
it("The return remains recorded across multiple flips this turn", () => {
  const g = game();
  g.playerOne.playAndResolve(bounce, g.playerOne.at(body, "clash"));
  checkFlip(g, true);
  g.playerOne.playAndResolve(flip);
  checkFlip(g, true);
});
it("Return history clears when the next turn begins", () => {
  const g = game();
  g.playerOne.playAndResolve(bounce, g.playerOne.at(body, "clash"));
  g.playerOne.endTurn();
  g.playerTwo.passRound();
  g.playerTwo.endTurn();
  g.playerOne.passRound();
  checkFlip(g, false);
});
it("Copied matches retain return history and resolve the same draw", () => {
  const g = game();
  g.playerOne.playAndResolve(bounce, g.playerOne.at(body, "clash"));
  const copy = Spec.fromState(structuredClone(g.state));
  checkFlip(g, true);
  checkFlip(copy, true);
  expect(copy.state).toEqual(g.state);
});
