import { it, expect } from "vite-plus/test";
import { getCard, contender, action } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
import { red, black, blue, green, roundTrip, resolve, select, triggers } from "./nexus-helpers.ts";
const weapon = getCard("ac-ac7-191");
const champion = contender({
  id: "champion",
  name: "Champion",
  attack: 3,
  defense: 0,
  colors: [],
  affiliation: "alpha",
  health: 30,
});
const pips = action({
  id: "pips",
  name: "Pips",
  colors: ["blue"],
  cost: { total: 5, pips: { blue: 2 } },
  subtype: "basic",
  effects: [],
});
function prepare(cards = 2) {
  const g = Spec.fromFixture({
    definitions: [pips, champion],
    playerOne: {
      contender: champion,
      health: 25,
      accessory: [weapon],
      deck: [pips, green].slice(0, cards),
      oblivion: [red, black, blue, green],
    },
  });
  const a = g.playerOne;
  const weaponId = a.at(weapon, "accessory").instanceId;
  const first = a.at(red, "oblivion").instanceId,
    second = a.at(black, "oblivion").instanceId;
  const host = a.contender();
  g.run({
    type: "attachWeapon",
    playerId: "player-one",
    weaponId,
    targetId: host.instanceId,
    banishForAttachIds: [second, first],
  });
  triggers(g);
  expect(g.state.cards[weaponId].attachedTo).toBe(host.instanceId);
  expect(a.health()).toBe(24);
  expect(a.atk(host)).toBe(4);
  expect([g.state.cards[first].zone, g.state.cards[second].zone]).toEqual(["banished", "banished"]);
  return g;
}
it("310.7 charges the full price to detach, including health loss", () => {
  const g = roundTrip(prepare());
  const a = g.playerOne;
  const cmd = {
    type: "detachWeapon" as const,
    playerId: "player-one" as const,
    weaponId: a.at(weapon, "accessory").instanceId,
  };
  const other = a.at(blue, "oblivion").instanceId;
  expect(g.fail(cmd)).toContain("cost");
  expect(g.fail({ ...cmd, banishForAttachIds: [other, other] })).toContain("cost");
  expect(a.health()).toBe(24);
  g.run({ ...cmd, banishForAttachIds: [other, a.at(green, "oblivion").instanceId] });
  triggers(g);
  expect(a.health()).toBe(23);
  expect(a.atk(a.contender())).toBe(3);
  expect(a.at(weapon, "accessory").attachedTo).toBeUndefined();
});
it("two instances of the same name cannot pay the cost", () => {
  const g = Spec.fromFixture({ playerOne: { accessory: [weapon], oblivion: [red, red] } });
  const ids = g
    .instances(red)
    .filter((c) => c.zone === "oblivion")
    .map((c) => c.instanceId);
  expect(ids).toHaveLength(2);
  expect(
    g.fail({
      type: "attachWeapon",
      playerId: "player-one",
      weaponId: g.playerOne.at(weapon, "accessory").instanceId,
      targetId: g.playerOne.contender().instanceId,
      banishForAttachIds: ids,
    }),
  ).toContain("cost");
  expect(ids.every((id) => g.state.cards[id].zone === "oblivion")).toBe(true);
});
it.each(["decline", "take", "banish", "order", "take and banish"])(
  "Challenge may reveal two cards, take one for its printed pips and banish one (%s)",
  (mode) => {
    let g = prepare();
    const deck = g.state.deckOrder["player-one"].slice();
    g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
    g.clashToDamage();
    triggers(g);
    const afterDamage = g.playerOne.health();
    expect(afterDamage).toBe(22);
    resolve(g, mode === "decline" ? "no" : "yes");
    const take = mode.includes("take"),
      banish = mode.includes("banish");
    if (mode !== "decline") {
      g = roundTrip(g);
      select(g, take ? pips.name : "Take no card");
      expect(g.playerOne.health()).toBe(afterDamage - (take ? 2 : 0));
      g = roundTrip(g);
      select(g, banish ? "Banish " + green.name : "Banish no card");
      if (!banish) select(g, green.name);
      if (!take) select(g, pips.name);
    }
    triggers(g);
    const first = g.state.cards[deck[0]],
      second = g.state.cards[deck[1]];
    expect(first.zone).toBe(take ? "hand" : "deck");
    expect(second.zone).toBe(banish ? "banished" : "deck");
    expect(g.state.deckOrder["player-one"]).toEqual(
      mode === "decline" ? deck : [...(banish ? [] : [deck[1]]), ...(take ? [] : [deck[0]])],
    );
    expect(g.state.pendingChoices).toHaveLength(0);
  },
);
it.each(["take", "banish", "return"])(
  "AC7-191 FAC allows all three options when only one card remains (%s)",
  (choice) => {
    const g = prepare(1);
    const id = g.state.deckOrder["player-one"][0];
    g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
    g.clashToDamage();
    triggers(g);
    const afterDamage = g.playerOne.health();
    expect(afterDamage).toBe(22);
    resolve(g, "yes");
    select(g, choice === "take" ? pips.name : "Take no card");
    if (choice !== "take") select(g, choice === "banish" ? "Banish Pips" : "Banish no card");
    if (choice === "return") select(g, "Pips");
    triggers(g);
    expect(g.state.cards[id].zone).toBe(
      choice === "take" ? "hand" : choice === "banish" ? "banished" : "deck",
    );
    expect(g.playerOne.health()).toBe(afterDamage - (choice === "take" ? 2 : 0));
  },
);
