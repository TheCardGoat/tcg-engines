import { expect, it } from "vite-plus/test";
import { getCard, action, hawk } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { keywordValue } from "../index.ts";
import {
  staged,
  green,
  blue,
  white,
  black,
  red,
  triggers,
  select,
  resolve,
  spent,
} from "./nexus-helpers.ts";

const improvised = staged(66),
  gearwin = staged(117),
  angelic = staged(189),
  entity = staged(42);
it.each([true, false])(
  "66 transfers control, draws on Challenge and offers only still-attached Weapons (survives %s)",
  (survives) => {
    const holder = survives ? staged(39) : entity;
    const g = Spec.fromFixture({
      definitions: stagedCardData,
      playerOne: { hand: [improvised], resource: [green], deck: [white, blue, green] },
      playerTwo: { clash: [holder] },
    });
    const host = g.playerTwo.at(holder, "clash");
    const id = g.playerOne.play(improvised, host).instanceId;
    triggers(g);
    expect(g.state.cards[id]).toMatchObject({
      zone: "clash",
      controller: "player-two",
      owner: "player-one",
      attachedTo: host.instanceId,
    });
    expect(g.playerTwo.atk(host)).toBe(survives ? 5 : 3);
    expect(g.playerTwo.dfn(host)).toBe(survives ? 4 : 3);
    expect(g.fail({ type: "detachWeapon", playerId: "player-two", weaponId: id })).toBeTruthy();
    g.playerTwo.turn();
    const before = g.playerOne.handCount();
    g.playerTwo.attack(host, g.playerOne.contender());
    g.clashToDamage();
    triggers(g);
    expect(g.playerOne.handCount()).toBe(before + 1);
    if (!survives) {
      expect(g.state.pendingChoices).toHaveLength(0);
      expect(g.state.cards[id]).toMatchObject({
        controller: "player-two",
        owner: "player-one",
        zone: "accessory",
      });
      return;
    }
    expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
    select(g, improvised.name);
    triggers(g);
    expect(g.state.cards[id]).toMatchObject({
      controller: "player-one",
      owner: "player-one",
      zone: "oblivion",
    });
  },
);
it.each([true, false])("66 start-of-turn attach or health loss (%s)", (take) => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { accessory: [improvised], clash: [entity] },
  });
  expect(g.playerOne.attachFail(improvised, entity)).toContain("no attach cost");
  const before = g.playerOne.health();
  g.playerTwo.turn();
  g.playerTwo.endTurn();
  triggers(g);
  select(g, take ? entity.name : "Do not attach");
  triggers(g);
  expect(g.playerOne.zone(improvised)).toBe(take ? "clash" : "accessory");
  expect(g.playerOne.health()).toBe(before - (take ? 0 : 1));
});
it.each([true, false])(
  "117 declares a separate player and Contender and uses only damage dealt to that Contender (%s)",
  (damaged) => {
    const g = Spec.fromFixture({
      definitions: stagedCardData,
      playerOne: { clash: [gearwin], deck: [blue, green, red, white, black, hawk] },
    });
    const before = g.playerTwo.health();
    g.playerOne.attack(gearwin, g.playerTwo.contender());
    g.clashToDamage();
    resolve(g, "player-one");
    resolve(g, (damaged ? g.playerTwo : g.playerOne).contender().instanceId);
    triggers(g);
    const dealt = before - g.playerTwo.health();
    expect(dealt).toBeGreaterThan(0);
    expect(g.state.deckOrder["player-one"]).toHaveLength(6 - (damaged ? dealt : 0));
  },
);
it.each(["main", "alternate"] as const)(
  "189 Conquer reduces only the selected price %s and continuously grants Siege",
  (option) => {
    const ground = getCard("ac-ac1-098"),
      agent = getCard("ac-ac2-007");
    const g = Spec.fromFixture({
      definitions: stagedCardData,
      playerOne: {
        accessory: [angelic],
        clashground: [ground],
        clash: [agent],
        resource: [red, white],
      },
    });
    const host = g.playerOne.contender(),
      id = g.playerOne.at(angelic, "accessory").instanceId;
    const before = g.playerOne.atk(host);
    expect(keywordValue(g.state, id, "shroud")).toBe(2);
    expect(keywordValue(g.state, g.playerOne.at(agent, "clash").instanceId, "siege")).toBe(1);
    g.playerOne.attach(angelic, host, option);
    expect(spent(g)).toEqual([option === "main" ? red.id : white.id]);
    expect(g.playerOne.atk(host)).toBe(before + 2);
  },
);
it("189 only reduces the first Clashground each turn, retains Shroud zero with none", () => {
  const first = getCard("ac-ac3-058"),
    second = getCard("ac-ac1-097");
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { hand: [first, second], accessory: [angelic], resource: [green, red] },
  });
  const id = g.playerOne.at(angelic, "accessory").instanceId;
  expect(keywordValue(g.state, id, "shroud")).toBe(0);
  g.playerOne.play(first);
  triggers(g);
  expect(spent(g)).toHaveLength(0);
  expect(keywordValue(g.state, id, "shroud")).toBe(1);
  g.playerOne.play(second);
  triggers(g);
  expect(spent(g)).toHaveLength(2);
});
it("189 draws on the first opposing non-Clash diminish only", () => {
  const mill = action({
    id: "mill",
    name: "Test diminish",
    colors: [],
    cost: { total: 0 },
    subtype: "basic",
    effects: [{ type: "diminish", controller: "opponent", amount: 3 }],
  });
  const g = Spec.fromFixture({
    definitions: [...stagedCardData, mill],
    playerOne: { accessory: [angelic], hand: [mill] },
    playerTwo: { deck: [gearwin, mill, mill, gearwin] },
  });
  g.playerOne.play(mill);
  triggers(g);
  expect(g.playerOne.handCount()).toBe(1);
});
