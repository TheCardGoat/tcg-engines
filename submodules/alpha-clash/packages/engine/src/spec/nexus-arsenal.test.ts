import { alphaClashExpertCandidates } from "../automation/candidates.ts";
import { expect, it } from "vite-plus/test";
import { hawk, action } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { keywordValue } from "../index.ts";
import {
  staged,
  white,
  red,
  black,
  select,
  roundTrip,
  triggers,
  tokens,
  spent,
} from "./nexus-helpers.ts";
const general = staged(166),
  quick = staged(168),
  vengeance = staged(173),
  helmet = staged(186),
  wings = staged(100),
  shield = staged(29),
  city = staged(146),
  brute = staged(158),
  enemy = staged(159);
const blank = action({
  id: "blank",
  name: "Blank",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [],
});
const spawn = action({
  ...blank,
  id: "spawn",
  name: "Forge",
  effects: [
    {
      type: "createTokens",
      token: {
        name: "Test Weapon",
        cardType: "accessory",
        subtype: "weapon",
        attachCost: { red: 1 },
        colors: ["red"],
      },
      amount: 1,
      controller: "friendly",
    },
  ],
});
const kill = action({
  ...blank,
  id: "defeat",
  name: "Defeat",
  effects: [
    {
      type: "defeat",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
});
const definitions = [...stagedCardData, kill, blank, spawn];
it.each([true, false])(
  "166 only grants power and the opt-in Defeat transfer to a Hunter with a token Weapon (%s)",
  (take) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: {
        hand: [spawn, kill],
        resource: [red, white],
        clash: [general, quick, hawk, brute],
        accessory: [wings],
      },
    });
    const a = g.playerOne,
      base = a.atk(quick);
    a.play(spawn);
    triggers(g);
    const token = tokens(g, "Test Weapon")[0];
    a.attach(token, quick);
    triggers(g);
    expect(a.atk(quick)).toBe(base + 1);
    const first = a.atk(general);
    a.attach(wings, general);
    triggers(g);
    expect(a.atk(general)).toBe(first + 1);
    a.play(kill, quick);
    triggers(g);
    const p = g.state.pendingChoices[0];
    if (p?.kind !== "modal") throw Error("Expected an attachment choice");
    expect(p.options.map((o) => o.label).some((l) => l.includes(quick.name))).toBe(false);
    g = roundTrip(g);
    select(g, take ? hawk.name : "Do not");
    triggers(g);
    expect(g.playerOne.zone(quick)).toBe("oblivion");
    expect(g.state.cards[token.instanceId].attachedTo).toBe(
      take ? g.playerOne.at(hawk, "clash").instanceId : undefined,
    );
  },
);
it.each([true, false])(
  "168 readies after Challenge but cannot attack a second time (%s)",
  (armed) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [quick], accessory: [wings], resource: [white] },
    });
    const a = g.playerOne;
    if (armed) {
      a.attach(wings, quick);
      triggers(g);
    }
    a.attack(quick, g.playerTwo.contender());
    g.clashToDamage();
    triggers(g);
    expect(a.ready(quick)).toBe(armed);
    expect(a.attackFail(quick, g.playerTwo.contender())).toBeTruthy();
  },
);
it("168 Counter - Play pays only Engage and selects a legal low-cost Weapon after choosing its host", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [blank] },
    playerTwo: { clash: [quick, hawk], accessory: [wings, helmet] },
  });
  g.playerOne.play(blank);
  g.playerTwo.activate(quick, 1, hawk);
  triggers(g);
  const p = g.state.pendingChoices[0];
  if (p?.kind !== "modal") throw Error("Missing attachment choice");
  expect(p.options.map((o) => o.label)).toEqual([wings.name + " to " + hawk.name]);
  select(g, wings.name);
  triggers(g);
  expect(g.playerTwo.ready(quick)).toBe(false);
  expect(g.playerTwo.at(wings, "clash").attachedTo).toBe(g.playerTwo.at(hawk, "clash").instanceId);
});
it.each([true, false])(
  "173 costs one less with Conquer, engages itself and checks Conquer at end (%s)",
  (conquer) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: {
        resource: [red, red],
        accessory: [vengeance],
        clashground: conquer ? [city] : [],
      },
      playerTwo: { clash: [hawk] },
    });
    const a = g.playerOne;
    const base = a.atk(a.contender());
    a.attach(vengeance, a.contender());
    triggers(g);
    expect(spent(g)).toHaveLength(conquer ? 1 : 2);
    expect(a.atk(a.contender())).toBe(base + (conquer ? 2 : 1));
    a.activate(vengeance, 1, hawk);
    triggers(g);
    expect(a.ready(vengeance)).toBe(false);
    expect(a.contender().ready).toBe(true);
    expect(g.playerTwo.at(hawk, "clash").distracted).toBe(true);
    a.endTurn();
    triggers(g);
    expect(a.ready(vengeance)).toBe(conquer);
  },
);
it.each([true, false])(
  "173 Counter - Attack boosts its host and conditions Distract on Conquer (%s)",
  (conquer) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: {
        resource: [red, red],
        accessory: [vengeance],
        clashground: conquer ? [city] : [],
      },
      playerTwo: { clash: [hawk] },
    });
    const a = g.playerOne,
      b = g.playerTwo;
    a.attach(vengeance, a.contender());
    triggers(g);
    a.endTurn();
    triggers(g);
    b.pass();
    const base = a.atk(a.contender());
    b.attack(hawk, a.contender());
    a.activate(vengeance, 2);
    triggers(g);
    expect(a.atk(a.contender())).toBe(base + 2);
    expect(b.at(hawk, "clash").distracted ?? false).toBe(conquer);
    g.clashToDamage();
    triggers(g);
    expect(a.atk(a.contender())).toBe(base);
  },
);
it.each([true, false])(
  "186 grants an extra slot and increments only existing friendly Brutal under Conquer (%s)",
  (conquer) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: {
        clash: [brute, hawk, enemy],
        resource: [red, red, white, black, black],
        accessory: [helmet, wings, shield],
        clashground: conquer ? [city] : [],
      },
      playerTwo: { clash: [brute] },
    });
    const a = g.playerOne;
    const host = a.at(brute, "clash");
    const def = a.dfn(host);
    expect(keywordValue(g.state, host.instanceId, "brutal")).toBe(3);
    a.attach(helmet, host);
    triggers(g);
    expect(spent(g)).toHaveLength(conquer ? 0 : 2);
    expect(a.dfn(host)).toBe(def + 1);
    expect(keywordValue(g.state, host.instanceId, "brutal")).toBe(conquer ? 4 : 3);
    expect(keywordValue(g.state, a.at(enemy, "clash").instanceId, "brutal")).toBe(conquer ? 2 : 1);
    expect(keywordValue(g.state, a.at(hawk, "clash").instanceId, "brutal")).toBe(0);
    expect(keywordValue(g.state, g.playerTwo.at(brute, "clash").instanceId, "brutal")).toBe(3);
    a.attach(wings, host);
    triggers(g);
    expect(a.at(wings, "clash").attachedTo).toBe(host.instanceId);
    expect(a.attachFail(shield, host)).toBeTruthy();
  },
);

const eternal = staged(182);
it.each([[], ["scarab"], ["scarab", "streak"], ["scarab", "scarab"]])(
  "182 counters come from one friendly permanent, reduce a black pip each, then detach at end ($0)",
  (...counters: string[]) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: {
        resource: [black, black],
        accessory: [eternal],
        clash: [{ card: quick, counters: { scarab: 2, streak: 1 } }, hawk],
      },
      playerTwo: { clash: [{ card: hawk, counters: { scarab: 2 } }] },
    });
    const a = g.playerOne;
    const id = a.at(quick, "clash").instanceId,
      host = a.at(hawk, "clash").instanceId,
      weaponId = a.at(eternal, "accessory").instanceId;
    const before = a.atk(hawk),
      def = a.dfn(hawk);
    const cmd = { type: "attachWeapon", playerId: "player-one", weaponId, targetId: host } as const;
    for (const spendCounters of [
      { cardId: id, counters: ["scarab", "scarab", "scarab"] },
      { cardId: id, counters: ["streak", "streak"] },
      { cardId: g.playerTwo.at(hawk, "clash").instanceId, counters: ["scarab"] },
    ]) {
      expect(g.fail({ ...cmd, spendCounters })).toMatch(/cost/);
      expect(spent(g)).toHaveLength(0);
    }
    g.run({ ...cmd, ...(counters.length ? { spendCounters: { cardId: id, counters } } : {}) });
    triggers(g);
    expect(spent(g)).toHaveLength(2 - counters.length);
    expect(g.state.cards[id].counters).toMatchObject({
      scarab: 2 - counters.filter((c) => c === "scarab").length,
      streak: 1 - Number(counters.includes("streak")),
    });
    expect(a.atk(hawk)).toBe(before + 1);
    expect(a.dfn(hawk)).toBe(def + 1);
    expect(keywordValue(g.state, host, "barrage")).toBe(1);
    a.endTurn();
    triggers(g);
    expect(a.zone(eternal)).toBe("accessory");
    expect(a.atk(hawk)).toBe(before);
    expect(keywordValue(g.state, host, "barrage")).toBe(0);
  },
);
it("182 never double-spends Temper as a general counter, including generated choices", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      clash: [hawk],
      accessory: [{ card: eternal, counters: { temper: 1, scarab: 1 } }],
    },
  });
  const weaponId = g.playerOne.at(eternal, "accessory").instanceId;
  const cmd = {
    type: "attachWeapon",
    playerId: "player-one",
    weaponId,
    targetId: g.playerOne.at(hawk, "clash").instanceId,
    spendTemper: "black",
  } as const;
  expect(g.fail({ ...cmd, spendCounters: { cardId: weaponId, counters: ["temper"] } })).toMatch(
    /cost/,
  );
  const proposal = { ...cmd, spendCounters: { cardId: weaponId, counters: ["scarab"] } };
  expect(alphaClashExpertCandidates(g.state, "player-one")).toContainEqual(
    expect.objectContaining(proposal),
  );
  g.run(proposal);
  triggers(g);
  expect(g.state.cards[weaponId].counters).toMatchObject({ temper: 0, scarab: 0 });
});
