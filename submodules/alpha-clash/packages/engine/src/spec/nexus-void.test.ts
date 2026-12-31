import { expect, it } from "vite-plus/test";
import { getCard, hawk, action } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { effectiveKeywords } from "../index.ts";
import {
  roundTrip,
  staged,
  white,
  green,
  red,
  black,
  blue,
  spent,
  settle,
  triggers,
  select,
  resolve,
} from "./nexus-helpers.ts";

const challenge = staged(18),
  menace = staged(19),
  control = staged(20),
  unleashed = staged(21),
  thragor = staged(23),
  despair = staged(24);
const banish = action({
  id: "void-banish",
  name: "Banish",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "banish",
      target: {
        type: "card",
        zones: ["clash", "oblivion", "hand"],
        cardTypes: ["clash"],
        chosen: true,
      },
    },
  ],
});
const definitions = [...stagedCardData, banish];
function grantsBreakthrough(g: Spec) {
  return effectiveKeywords(g.state, g.playerOne.at(challenge, "clash").instanceId).includes(
    "breakthrough",
  );
}

it.each(["player-one", "player-two"] as const)(
  "18 Challenge banishes only the declared player's top card and only rewards our Void (%s)",
  (playerId) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [challenge], oblivion: [menace, hawk] },
      playerTwo: { oblivion: [menace, hawk] },
    });
    g.playerOne.attack(challenge, g.playerTwo.contender());
    g.clashToDamage();
    settle(g);
    const selected = g.asPlayer(playerId),
      id = g.state.oblivionOrder[playerId][0];
    expect(g.state.cards[id].definitionId).toBe(menace.id);
    resolve(g, playerId);
    triggers(g);
    expect(g.state.cards[id].zone).toBe("banished");
    expect(selected.zone(hawk)).toBe("oblivion");
    expect(g.state.pendingChoices[0]?.playerId).toBe(playerId);
    resolve(g, "decline");
    triggers(g);
    expect(grantsBreakthrough(g)).toBe(playerId === "player-one");
    g.playerOne.endTurn();
    triggers(g);
    expect(grantsBreakthrough(g)).toBe(false);
  },
);
it("18 an ordinary banish does not trigger Void", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [challenge], hand: [banish], oblivion: [hawk] },
  });
  g.playerOne.play(banish, g.playerOne.at(hawk, "oblivion"));
  triggers(g);
  expect(grantsBreakthrough(g)).toBe(false);
});
it.each([true, false])(
  "19 permits just that banished object to play now, still paying its cost (%s)",
  (pay) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: { hand: [banish], resource: [pay ? black : blue], oblivion: [menace] },
    });
    const card = g.playerOne.at(menace, "oblivion"),
      id = card.instanceId;
    g.playerOne.play(banish, card);
    triggers(g);
    g = roundTrip(g);
    const p = g.state.pendingChoices[0];
    if (p?.kind !== "option") throw Error("Expected a replay");
    if (pay) {
      resolve(g, id);
      triggers(g);
      expect(g.state.cards[id].zone).toBe("clash");
      expect(spent(g)).toEqual([black.id]);
    } else {
      expect(
        g.fail({ type: "resolveChoice", playerId: p.playerId, choiceId: p.id, optionId: id }),
      ).toBeTruthy();
      resolve(g, "decline");
      triggers(g);
      expect(g.state.cards[id].zone).toBe("banished");
      expect(spent(g)).toEqual([]);
      expect(g.fail({ type: "playCard", playerId: p.playerId, cardId: id })).toMatch(/hand/);
    }
  },
);
it("20 makes a legal opposing attacker attack the following turn, just once", () => {
  let g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [control, challenge] },
    playerTwo: { clash: [hawk] },
  });
  expect(g.playerOne.activateFail(control, 0, challenge)).toBeTruthy();
  g.playerOne.activate(control, 0, g.playerTwo.at(hawk, "clash"));
  triggers(g);
  expect(g.playerOne.ready(control)).toBe(false);
  g.playerOne.endTurn();
  triggers(g);
  g.playerTwo.pass();
  g = roundTrip(g);
  expect(g.playerTwo.endTurnFail()).toMatch(/attack/);
  g.playerTwo.attack(hawk, g.playerOne.contender());
  g.clashToDamage();
  triggers(g);
  g.playerTwo.endTurn();
  triggers(g);
  g.playerOne.pass();
  g.playerOne.endTurn();
  triggers(g);
  g.playerTwo.pass();
  g.playerTwo.endTurn();
});
it("20 Void engages a two-cost Clash card and excludes a four-cost one", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [banish], clash: [challenge], oblivion: [control] },
    playerTwo: { clash: [hawk] },
  });
  g.playerOne.play(banish, g.playerOne.at(control, "oblivion"));
  settle(g);
  const target = g.state.pendingChoices[0];
  if (target?.kind !== "target") throw Error("Missing target");
  const id = g.playerTwo.at(hawk, "clash").instanceId;
  expect(target.candidates).toEqual([id]);
  resolve(g, id);
  triggers(g);
  expect(g.playerTwo.ready(hawk)).toBe(false);
  expect(grantsBreakthrough(g)).toBe(true);
});
it.each(["no-black", "decline", "pay", "send"] as const)(
  "21 Void payment precedes resolution and only a paid Void counts (%s)",
  (mode) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: {
        clash: [challenge],
        hand: [banish],
        resource: [mode === "no-black" ? blue : black],
        oblivion: [unleashed],
      },
      playerTwo: { accessory: [despair] },
    });
    g.playerOne.play(banish, g.playerOne.at(unleashed, "oblivion"));
    triggers(g);
    const paid = mode === "pay" || mode === "send";
    if (mode !== "no-black") {
      g = roundTrip(g);
      resolve(g, paid ? "yes" : "no");
      triggers(g);
    }
    expect(spent(g)).toEqual(paid ? [black.id] : []);
    if (paid) {
      g = roundTrip(g);
      resolve(g, mode === "send" ? "yes" : "no");
      triggers(g);
    }
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerTwo.zone(despair)).toBe(mode === "send" ? "oblivion" : "accessory");
    expect(grantsBreakthrough(g)).toBe(paid);
  },
);
it("21 requires a friendly Accessory to attack a Contender", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [unleashed] },
    playerTwo: { accessory: [despair], clash: [{ card: hawk, ready: false }] },
  });
  expect(g.playerOne.attackFail(unleashed, g.playerTwo.contender())).toMatch(/Clash/);
  g.playerOne.attack(unleashed, g.playerTwo.at(hawk, "clash"));
  const withRelic = Spec.fromFixture({
    definitions,
    playerOne: { clash: [unleashed], accessory: [despair] },
  });
  withRelic.playerOne.attack(unleashed, withRelic.playerTwo.contender());
});
it("23 plays only from Oblivion, cannot attack Contenders, leaves at its controller's turn end", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [thragor], oblivion: [thragor], resource: [black, black] },
  });
  expect(g.playerOne.playFail(thragor)).toMatch(/Oblivion/);
  const id = g.playerOne.playFromOblivion(thragor).instanceId;
  triggers(g);
  expect(g.state.cards[id].zone).toBe("clash");
  g.playerOne.endTurn();
  triggers(g);
  expect(g.state.cards[id].zone).toBe("oblivion");
  const combat = Spec.fromFixture({
    definitions,
    playerOne: { clash: [thragor] },
    playerTwo: { clash: [hawk] },
  });
  expect(combat.playerOne.attackFail(thragor, combat.playerTwo.contender())).toMatch(/Clash/);
  combat.playerOne.attack(thragor, combat.playerTwo.at(hawk, "clash"));
});
const resources = { blue, black, green, white, red };
const grounds = {
  black: "ac-ac1-001",
  green: "ac-ac1-025",
  white: "ac-ac1-048",
  blue: "ac-ac1-072",
  red: "ac-ac5-122",
};
for (const [number, left, right] of [
  [24, "white", "black"],
  [60, "black", "green"],
  [97, "red", "white"],
  [136, "green", "blue"],
  [169, "blue", "red"],
  [201, "black", "blue"],
  [202, "green", "white"],
  [203, "black", "red"],
  [204, "blue", "white"],
  [205, "green", "red"],
] as const) {
  for (const pip of [left, right])
    it(`${number} draws then sacrifices itself to waive one ${pip} pip`, () => {
      const card = staged(number),
        ground = getCard(grounds[pip]),
        color = pip.charAt(0).toUpperCase() + pip.slice(1);
      const g = Spec.fromFixture({
        definitions,
        playerOne: {
          hand: [card, ground, ground],
          resource: [resources[left], resources[right]],
          deck: [hawk],
        },
      });
      g.playerOne.play(card);
      triggers(g);
      expect(g.playerOne.zone(hawk)).toBe("hand");
      g.playerOne.activate(card, 1);
      triggers(g);
      expect(g.playerOne.zone(card)).toBe("oblivion");
      select(g, color);
      triggers(g);
      g.playerOne.play(ground);
      triggers(g);
      expect(g.playerOne.at(ground, "clashground")).toBeTruthy();
      expect(g.playerOne.playFail(ground)).toBeTruthy();
    });
}
