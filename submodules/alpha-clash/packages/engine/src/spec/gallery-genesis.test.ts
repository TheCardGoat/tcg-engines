import { matchesCharacterName } from "../character-names.ts";
import { expect, it } from "vite-plus/test";
import { action, getCard } from "@tcg/alpha-clash-cards";
import { effectiveKeywords } from "../state.ts";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { projectState } from "../projection.ts";
import { previewResourceCost } from "../commands.ts";
import { alphaClashExpertCandidates } from "../automation/candidates.ts";
import {
  gallery,
  tokens,
  red,
  blue,
  black,
  roundTrip,
  select,
  resolve,
  triggers,
  spent,
} from "./nexus-helpers.ts";
const genesis = gallery("ac4-088"),
  villain = gallery("ac5-103"),
  genius = gallery("ac5-104"),
  gear = gallery("ac7-195"),
  quick = gallery("ac2-023"),
  body = gallery("ac5-129");
const oppressor = getCard("ac-ac4-098"),
  competitor = getCard("ac-sotv-028"),
  strategist = getCard("ac-ac4-096"),
  dominion = getCard("ac-ac7-109"),
  fury = getCard("ac-ac6-151");
const target = { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true } as const;
const strike = action({
  id: "strike",
  name: "Strike",
  colors: ["blue"],
  cost: { total: 1, pips: { blue: 1 } },
  subtype: "basic",
  effects: [{ type: "dealDamage", amount: 3, damageType: "non-clash", target }],
});
const kill = action({
  id: "kill",
  name: "Kill",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [{ type: "defeat", target }],
});
const definitions = [...stagedCardData, strike, kill];
function play(cardId: string) {
  return { type: "playCard", playerId: "player-one", cardId } as const;
}
it.each([true, false])(
  "AC4-088 the play retains its Resource Zone origin through a save, Portal activation %s",
  (accept) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: {
        contender: genesis,
        health: 30,
        resource: [villain, genius, blue, blue, blue],
        hand: [body],
      },
    });
    const id = g.playerOne.at(villain, "resource").instanceId,
      cmd = play(id);
    expect(projectState(g.state, "player-one").playPermissions.some((p) => p.cardId === id)).toBe(
      true,
    );
    expect(projectState(g.state, "player-two").playPermissions).toHaveLength(0);
    expect(
      alphaClashExpertCandidates(g.state, "player-one").some(
        (c) => c.type === "playCard" && c.cardId === id,
      ),
    ).toBe(true);
    expect(previewResourceCost(g.state, cmd)?.total).toBe(2);
    expect(
      g.fail({
        ...cmd,
        resourcePayment: [
          { cardId: id, color: "blue" },
          { cardId: g.playerOne.at(genius, "resource").instanceId, color: "blue" },
        ],
      }),
    ).toMatch(/itself/);
    expect(spent(g)).toHaveLength(0);
    g.run(cmd);
    expect(g.playerOne.zone(villain)).toBe("standby");
    expect(spent(g)).toHaveLength(2);
    expect(g.state.pendingChoices[0]?.prompt).toContain("Resource Zone");
    g = roundTrip(g);
    select(g, body.name);
    triggers(g);
    expect(g.playerOne.at(body, "resource").ready).toBe(true);
    expect(g.state.pendingChoices[0]?.prompt).toContain("Portal");
    resolve(g, accept ? "yes" : "no");
    triggers(g);
    expect(g.state.portalOpen).toBe(accept);
    expect(g.playerOne.zone(villain)).toBe("clash");
    expect(g.playerOne.handCount()).toBe(1);
    expect(projectState(g.state, "player-one").playPermissions).toHaveLength(0);
    expect(g.fail(play(g.playerOne.at(body, "resource").instanceId))).toBeTruthy();
  },
);
it("Genesis FAC excludes the proposed resource and replacement from the payment", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: genesis, health: 30, resource: [villain, blue], hand: [body] },
  });
  const id = g.playerOne.at(villain, "resource").instanceId;
  expect(g.fail(play(id))).toMatch(/resources|pay/);
  expect(g.playerOne.handCount()).toBe(1);
  expect(spent(g)).toHaveLength(0);
  expect(projectState(g.state, "player-one").playPermissions.some((p) => p.cardId === id)).toBe(
    true,
  );
});
it.each([15, 16])(
  "Genesis 15 reduces the printed blue cost and an empty hand is legal (%i)",
  (health) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { contender: genesis, health, resource: [villain, red, blue] },
    });
    const cmd = play(g.playerOne.at(villain, "resource").instanceId);
    expect(previewResourceCost(g.state, cmd)?.total).toBe(health === 15 ? 1 : 2);
    g.run(cmd);
    triggers(g);
    resolve(g, "no");
    triggers(g);
    expect(spent(g)).toHaveLength(health === 15 ? 1 : 2);
    expect(g.playerOne.handCount()).toBe(1);
  },
);
it("Genesis FAC only a departing Bound resource permits the duplicate replacement", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: genesis, resource: [gear, villain, red, red, blue], hand: [gear] },
  });
  const a = g.playerOne;
  expect(g.fail(play(a.at(villain, "resource").instanceId))).toBeTruthy();
  const id = a.at(gear, "resource").instanceId;
  const replacement = a.hand(gear).instanceId;
  g.run(play(id));
  select(g, gear.name);
  triggers(g);
  expect(g.state.cards[id].zone).toBe("clash");
  expect(g.state.cards[replacement]).toMatchObject({ zone: "resource", ready: true });
});
it("Genesis FAC requires a legal hand card whenever one exists and excludes engaged rows", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      contender: genesis,
      resource: [gear, { card: villain, ready: false }, body, red, red],
      hand: [gear, blue],
    },
  });
  const a = g.playerOne;
  expect(g.fail(play(a.at(villain, "resource").instanceId))).toBeTruthy();
  g.run(play(a.at(body, "resource").instanceId));
  const p = g.state.pendingChoices[0];
  if (p.kind !== "modal") throw Error("Missing replacement");
  expect(p.options.map((o) => o.label)).toHaveLength(1);
  select(g, blue.name);
  triggers(g);
  expect(a.at(blue, "resource").ready).toBe(true);
  expect(a.hand(gear)).toBeDefined();
});
it("Genesis also permits a legal Counter response from resources", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [body], resource: [red, red] },
    playerTwo: { contender: genesis, resource: [quick, black, black], clash: [villain] },
  });
  g.playerOne.play(body);
  g.run({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(quick, "resource").instanceId,
    xValue: 2,
  });
  triggers(g);
  expect(g.playerTwo.zone(quick)).toBe("oblivion");
  expect(g.playerTwo.dfn(villain)).toBe(4);
  expect(projectState(g.state, "player-two").playPermissions).toHaveLength(0);
});
it.each([true, false])(
  "AC5-104 trades a resource to deck top, optional engaged replacement %s",
  (accept) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [genius], resource: [blue, red], hand: [villain] },
    });
    const a = g.playerOne,
      top = a.at(red, "resource").instanceId;
    a.activate(genius, 0);
    triggers(g);
    select(g, red.name);
    triggers(g);
    expect(g.state.deckOrder["player-one"][0]).toBe(top);
    select(g, accept ? villain.name : "Done");
    triggers(g);
    expect(a.zone(villain)).toBe(accept ? "resource" : "hand");
    if (accept) expect(a.ready(villain)).toBe(false);
    expect(a.ready(genius)).toBe(false);
  },
);

it.each([true, false])(
  "AC4-096 negates only Attack triggers during the opponent's turn (strategy is opposing: %s)",
  (opposing) => {
    const g = Spec.fromFixture({
      definitions,
      portalOpen: true,
      playerOne: { clash: opposing ? [fury] : [fury, strategist] },
      playerTwo: { clash: opposing ? [strategist] : [] },
    });
    const card = g.playerOne.at(fury, "clash");
    g.playerOne.attack(fury, g.playerTwo.contender());
    triggers(g);
    expect(effectiveKeywords(g.state, card.instanceId).includes("breakthrough")).toBe(!opposing);
  },
);
it("AC4-096 applies its blue discount only to Actions played from the row", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      contender: genesis,
      clash: [strategist],
      resource: [strike, villain, blue, blue],
      hand: [strike],
    },
    playerTwo: { clash: [body] },
  });
  const a = g.playerOne,
    targetId = g.playerTwo.at(body, "clash").instanceId;
  expect(previewResourceCost(g.state, play(a.at(villain, "resource").instanceId))?.total).toBe(2);
  expect(
    previewResourceCost(g.state, { ...play(a.hand(strike).instanceId), targetId })?.total,
  ).toBe(1);
  g.run({ ...play(a.at(strike, "resource").instanceId), targetId });
  select(g, strike.name);
  triggers(g);
  expect(spent(g)).toHaveLength(0);
  expect(g.playerTwo.zone(body)).toBe("oblivion");
});
it("AC4-098 readies up to two resources, including a nonblue one, when played from the row", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: genesis, resource: [oppressor, blue, blue, blue, red, red, red] },
  });
  g.run(play(g.playerOne.at(oppressor, "resource").instanceId));
  triggers(g);
  resolve(g, "no");
  triggers(g);
  expect(spent(g)).toHaveLength(6);
  select(g, red.name);
  select(g, blue.name);
  triggers(g);
  expect(spent(g)).toHaveLength(4);
  expect(g.playerOne.zone(oppressor)).toBe("clash");
});
it("AC4-098 Counter - Attack engages only blue resources and only protects from the declared attacker", () => {
  let g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [villain] },
    playerTwo: { resource: [red, blue, blue], clash: [oppressor] },
  });
  const life = g.playerTwo.health(),
    victim = g.playerTwo.contender();
  g.playerOne.attack(villain, victim);
  g.playerTwo.activate(oppressor, 1, villain);
  triggers(g);
  const p = g.state.pendingChoices[0];
  if (p?.kind !== "modal") throw Error("Expected blue resource selection");
  expect(p.options.some((o) => o.label.includes(red.name))).toBe(false);
  select(g, blue.name);
  g = roundTrip(g);
  select(g, blue.name);
  triggers(g);
  expect(g.playerTwo.ready(red)).toBe(true);
  g.clashToDamage();
  triggers(g);
  expect(g.playerTwo.health()).toBe(life);
  expect(g.state.sharedDamageBarriers).toHaveLength(0);
});
it("AC4-098 Counter - Play protects its chosen ally and accepts all colors", () => {
  let g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [strike], resource: [blue] },
    playerTwo: { resource: [red, black], clash: [oppressor, body] },
  });
  g.playerOne.play(strike, body);
  g.playerTwo.activate(oppressor, 2, body);
  triggers(g);
  select(g, red.name);
  g = roundTrip(g);
  select(g, black.name);
  triggers(g);
  expect(g.playerTwo.ready(red)).toBe(false);
  expect(g.playerTwo.ready(black)).toBe(false);
  expect(g.playerTwo.dfn(body)).toBe(2);
  expect(g.playerTwo.dfn(oppressor)).toBe(5);
});
it.each([false, true])(
  "SOTV-028 returns to the row engaged only with the temporary grant (expire: %s)",
  (expire) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: {
        contender: genesis,
        resource: [competitor, blue, blue, blue, black],
        hand: [body, kill],
      },
    });
    const a = g.playerOne;
    g.run(play(a.at(competitor, "resource").instanceId));
    select(g, body.name);
    triggers(g);
    resolve(g, "no");
    triggers(g);
    const id = a.at(competitor, "clash").instanceId;
    expect(effectiveKeywords(g.state, id)).toContain("close-combat");
    if (expire) {
      a.endTurn();
      triggers(g);
      g.playerTwo.pass();
      g.playerTwo.endTurn();
      triggers(g);
      a.pass();
      expect(effectiveKeywords(g.state, id)).not.toContain("close-combat");
      expect(a.attackFail(competitor, g.playerTwo.contender())).toBeTruthy();
    }
    a.play(kill, competitor);
    triggers(g);
    expect(g.state.cards[id].zone).toBe(expire ? "oblivion" : "resource");
    if (!expire) expect(g.state.cards[id].ready).toBe(false);
  },
);
it.each([true, false])(
  "AC7-109 opposing non-token winners create their own Observant War Minion, Portal %s",
  (portalOpen) => {
    const g = Spec.fromFixture({
      definitions,
      portalOpen,
      playerTwo: { clashground: [dominion], clash: [{ card: body, ready: false }] },
      playerOne: { clash: [oppressor] },
    });
    g.playerOne.attack(oppressor, body);
    g.clashToDamage();
    triggers(g);
    const minions = tokens(g, "War Minion");
    expect(minions).toHaveLength(1);
    const keys = effectiveKeywords(g.state, minions[0].instanceId);
    expect(keys).toContain("observant");
    expect(keys.includes("daunting")).toBe(portalOpen);
    expect(tokens(g, "War Minion", "player-two")).toHaveLength(0);
  },
);

it("checks names on the face even when the title has a different character", () => {
  const herald = getCard("ac-vtd1-003-p-black");
  expect(herald).toMatchObject({
    name: "Clarity, Harbinger of Darkness",
    characterName: "Death",
    keywords: ["necrotic"],
  });
  expect(matchesCharacterName(herald, "Clarity")).toBe(false);
  expect(matchesCharacterName(herald, "Death")).toBe(true);
  const both = gallery("ac8-190");
  for (const name of ["Amalgamight", "Harmonisworn", "Harmonisworn/Amalgamight"])
    expect(matchesCharacterName(both, name)).toBe(true);
  for (const name of ["Amalgam", "sWorn", "Synthorians"])
    expect(matchesCharacterName(both, name)).toBe(false);
});
