import { expect, it } from "vite-plus/test";
import { action, clashCard } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { alphaClashExpertCandidates } from "../automation/candidates.ts";
import {
  gallery,
  red,
  green,
  blue,
  white,
  black,
  resolve,
  select,
  roundTrip,
  spent,
  triggers,
} from "./nexus-helpers.ts";

const clarity = gallery("ac5-061"),
  duelist = gallery("ac5-001");
const basic = action({
  id: "act",
  name: "Act",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [{ type: "activatePortal" }],
});
const quick = action({
  id: "reply",
  name: "Reply",
  subtype: "quick",
  counterTags: ["counter-attack"],
  colors: ["black", "white", "red"],
  cost: { total: 3, pips: { black: 1, white: 1, red: 1 } },
  effects: [{ type: "activatePortal" }],
});
const buff = action({
  id: "boost",
  name: "Boost",
  subtype: "clash-buff",
  colors: [],
  cost: { total: 0 },
  effects: [{ type: "draw", amount: 1, controller: "friendly" }],
});
const send = action({
  id: "send",
  name: "Send",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [
    {
      type: "sendToOblivion",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
});
const body = clashCard({
  id: "body",
  name: "Body",
  colors: ["red"],
  affiliation: "alpha",
  cost: { total: 0 },
  attack: 2,
  defense: 2,
});
const definitions = [...stagedCardData, basic, quick, buff, send, body];

it("AC5-061 first non-Clash play and first health gain ignore earlier Clash plays and don't repeat", () => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions,
    playerOne: {
      contender: clarity,
      health: 13,
      hand: [body, basic, basic],
      deck: [green, white, red],
    },
  });
  g.playerOne.play(body);
  triggers(g);
  expect(g.playerOne.health()).toBe(13);
  g.playerOne.play(basic);
  triggers(g);
  expect(g.playerOne.health()).toBe(14);
  const [first, second] = g.state.deckOrder["player-one"];
  const c = g.state.pendingChoices[0];
  expect(c?.playerId).toBe("player-one");
  g.run({
    type: "resolveChoice",
    playerId: "player-one",
    choiceId: c.id,
    deckOrder: { top: [second], bottom: [first] },
  });
  triggers(g);
  expect(g.state.deckOrder["player-one"][0]).toBe(second);
  g.playerOne.play(basic);
  triggers(g);
  expect(g.playerOne.health()).toBe(14);
  expect(g.state.pendingChoices).toHaveLength(0);
});
function flip(g: Spec) {
  const one = g.playerOne;
  one.activate(one.contender(), 0);
  triggers(g);
  if (g.state.pendingChoices[0]?.kind === "target") resolve(g, one.hand(blue).instanceId);
  triggers(g);
  expect(g.playerOne.contender().definitionId).toBe(duelist.id);
  expect(g.playerOne.at(blue, "oblivion")).toBeDefined();
}
it("AC5-061 and AC5-001 share the flip limit, keep one object and draw on return", () => {
  let g = Spec.fromFixture({
    definitions,
    turnNumber: 3,
    playerOne: { contender: clarity, hand: [blue, red], deck: [green, white, black, red] },
  });
  const id = g.playerOne.contender().instanceId;
  flip(g);
  expect(g.playerOne.activateFail(g.playerOne.contender(), 1)).toMatch(/already/);
  g = roundTrip(g);
  g.playerOne.endTurn();
  triggers(g);
  g.playerTwo.pass();
  g.playerTwo.endTurn();
  triggers(g);
  g.playerOne.pass();
  triggers(g);
  const top = g.state.deckOrder["player-one"][0];
  g.playerOne.activate(g.playerOne.contender(), 1);
  triggers(g);
  if (g.state.pendingChoices.length) select(g, blue.name);
  triggers(g);
  expect(g.playerOne.contender()).toMatchObject({ instanceId: id, definitionId: clarity.id });
  expect(g.playerOne.at(blue, "banished")).toBeDefined();
  expect(g.state.cards[top].zone).toBe("hand");
  expect(g.playerOne.activateFail(g.playerOne.contender(), 0)).toMatch(/already/);
});
it.each([12, 13])(
  "AC5-001 guards only engaged allies at 12 and takes extra clash damage from a Clash (%i)",
  (health) => {
    const g = Spec.fromFixture({
      definitions,
      turnNumber: 3,
      playerOne: {
        contender: clarity,
        health,
        hand: [blue],
        clash: [{ card: body, ready: false }, red],
      },
      playerTwo: { hand: [send, send], clash: [body] },
    });
    flip(g);
    g.playerOne.endTurn();
    triggers(g);
    g.playerTwo.pass();
    const ally = g.playerOne.at(body, "clash");
    g.playerTwo.play(send, ally);
    triggers(g);
    expect(g.playerOne.zone(ally)).toBe(health === 12 ? "clash" : "oblivion");
    g.playerTwo.play(send, red);
    triggers(g);
    expect(g.playerOne.zone(red)).toBe("oblivion");
    g.playerTwo.attack(body, g.playerOne.contender());
    g.clashToDamage();
    triggers(g);
    expect(g.playerOne.health()).toBe(health - 3);
  },
);
it.each([false, true])(
  "AC5-001 permits a non-Buff response for BW less until next turn, banishing only on resolution (play %s)",
  (play) => {
    let g = Spec.fromFixture({
      definitions,
      turnNumber: 3,
      playerOne: { contender: clarity, hand: [blue], resource: [red], oblivion: [quick, buff] },
      playerTwo: { clash: [body] },
    });
    flip(g);
    const id = g.playerOne.at(quick, "oblivion").instanceId;
    g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
    g.clashToDamage();
    triggers(g);
    if (g.state.pendingChoices[0]?.kind === "option") resolve(g, "yes");
    triggers(g);
    expect(g.state.playPermissions.map((p) => p.cardId)).toEqual([id]);
    g = roundTrip(g);
    g.playerOne.endTurn();
    triggers(g);
    g.playerTwo.pass();
    g.playerTwo.attack(body, g.playerOne.contender());
    expect(alphaClashExpertCandidates(g.state, "player-one")).toContainEqual(
      expect.objectContaining({ type: "respond", cardId: id }),
    );
    if (play) {
      g.playerOne.respond(g.playerOne.at(quick, "oblivion"));
      expect(g.state.cards[id].zone).toBe("standby");
      triggers(g);
      expect(g.state.cards[id].zone).toBe("banished");
      expect(g.state.portalOpen).toBe(true);
      expect(spent(g)).toEqual([red.id]);
    }
    g.clashToDamage();
    triggers(g);
    g.playerTwo.endTurn();
    triggers(g);
    expect(g.state.playPermissions).toHaveLength(0);
    expect(g.state.cards[id].zone).toBe(play ? "banished" : "oblivion");
  },
);
