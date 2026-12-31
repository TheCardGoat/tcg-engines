import { expect, it } from "vite-plus/test";
import { action, clashCard, contender, getCard } from "@tcg/alpha-clash-cards";
import { previewResourceCost } from "../index.ts";
import { Spec } from "../testing/index.ts";

const titan = getCard("ac-ac6-175");
const resource = action({
  id: "titan-audit-resource",
  name: "Resource",
  colors: ["black", "green"],
  cost: { total: 0 },
  subtype: "basic",
  effects: [],
});
const ally = clashCard({
  id: "titan-audit-ally",
  name: "Ally",
  characterName: "Thragor",
  colors: [],
  affiliation: "discarded",
  cost: { total: 0 },
  attack: 1,
  defense: 4,
});
const partner = clashCard({
  ...ally,
  affiliation: "discarded",
  id: "titan-audit-partner",
  name: "Partner",
  characterName: "Cadavros",
});
const banish = action({
  id: "titan-audit-banish",
  name: "Banish",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [{ type: "banish", target: { type: "card", zones: ["oblivion"], chosen: true } }],
});
const send = action({
  ...banish,
  id: "titan-audit-send",
  name: "Send",
  effects: [{ type: "sendToOblivion", target: { type: "card", zones: ["clash"], chosen: true } }],
});
const defender = contender({
  id: "titan-audit-hero",
  name: "Defender",
  affiliation: "alpha",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
});
function settle(g: Spec) {
  for (let n = 0; n < 30 && g.state.responseWindow && !g.state.pendingChoices.length; n++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function quote(g: Spec) {
  return previewResourceCost(g.state, {
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(titan, "oblivion").instanceId,
  });
}

it.each(["characters", "misleading-titles", "one-character", "opponent", "oblivion"])(
  "Dread Titan's BG discount follows printed character names: %s",
  (mode) => {
    const first =
      mode === "misleading-titles"
        ? { ...ally, name: "Thragor's follower", characterName: "Moxie" }
        : ally;
    const second =
      mode === "misleading-titles"
        ? { ...partner, name: "Cadavros's follower", characterName: "Haven" }
        : partner;
    const g = Spec.fromFixture({
      definitions: [resource, first, second],
      playerOne: {
        oblivion: mode === "oblivion" ? [titan, first, second] : [titan],
        clash:
          mode === "characters" || mode === "misleading-titles"
            ? [first, second]
            : mode === "one-character"
              ? [first]
              : [],
        resource: Array(9).fill(resource),
      },
      playerTwo: { clash: mode === "opponent" ? [first, second] : [] },
    });
    const before = structuredClone(g.state);
    expect(quote(g)).toEqual(
      mode === "characters"
        ? { total: 7, pips: { black: 2, green: 1 } }
        : { total: 9, pips: { black: 3, green: 2 } },
    );
    expect(g.state).toEqual(before);
  },
);
it("Dread Titan rechecks a lost partner before paying and preserves a saved discounted play", () => {
  const g = Spec.fromFixture({
    definitions: [resource, ally, partner, banish, send],
    playerOne: {
      clash: [ally, partner],
      oblivion: [titan],
      hand: [send],
      resource: Array(7).fill(resource),
    },
  });
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  saved.playerOne.playFromOblivion(titan);
  settle(saved);
  expect(saved.playerOne.zone(titan)).toBe("clash");
  g.playerOne.playAndResolve(send, partner);
  const before = structuredClone(g.state);
  expect(g.playerOne.playFromOblivionFail(titan)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Dread Titan counts both Oblivions dynamically, excluding Actions and itself after entry", () => {
  const g = Spec.fromFixture({
    definitions: [resource, ally, partner, banish, send],
    playerOne: {
      oblivion: [titan, ally, banish],
      hand: [banish, send],
      resource: Array(9).fill(resource),
    },
    playerTwo: { oblivion: [partner] },
  });
  const played = g.playerOne.playFromOblivion(titan);
  settle(g);
  expect(g.atk(played)).toBe(4);
  expect(g.dfn(played)).toBe(4);
  g.playerOne.playAndResolve(banish, g.playerTwo.at(partner, "oblivion"));
  expect(g.atk(played)).toBe(3);
  expect(g.dfn(played)).toBe(3);
  g.playerOne.playAndResolve(send, played);
  expect(g.playerOne.zone(titan)).toBe("oblivion");
});
it("Dread Titan stops protecting Oblivion as soon as it enters Standby", () => {
  const quick = action({
    ...banish,
    id: "titan-audit-quick",
    subtype: "quick",
    counterTags: ["counter-play"],
  });
  const g = Spec.fromFixture({
    definitions: [resource, ally, quick],
    playerOne: { oblivion: [titan, ally], resource: Array(9).fill(resource) },
    playerTwo: { hand: [quick] },
  });
  g.playerOne.playFromOblivion(titan);
  g.playerTwo.respond(quick, g.playerOne.at(ally, "oblivion"));
  settle(g);
  expect(g.playerOne.zone(ally)).toBe("banished");
  expect(g.playerOne.zone(titan)).toBe("clash");
  expect(g.playerOne.atk(titan)).toBe(2);
});
it("Dread Titan's Breakthrough applies its live Oblivion bonus to obstructed damage", () => {
  const blocker = clashCard({
    ...ally,
    affiliation: "discarded",
    id: "titan-audit-blocker",
    name: "Blocker",
    defense: 2,
  });
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [resource, ally, partner, blocker, defender],
    playerOne: { clash: [titan], oblivion: [ally, partner, ally] },
    playerTwo: { contender: defender, clash: [blocker] },
  });
  g.playerOne.attack(titan, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.obstruct([blocker]);
  g.clashToDamage();
  expect(g.playerTwo.health()).toBe(27);
  expect(g.playerTwo.zone(blocker)).toBe("oblivion");
  expect(g.playerOne.atk(titan)).toBe(6);
});
