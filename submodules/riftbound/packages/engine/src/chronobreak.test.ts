import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions, might } from "./index.ts";
import type { Action, FixtureCard, Location, PlayerId } from "./index.ts";
const chrono = "rad-140-167",
  unit = "ogn-219-298",
  otherUnit = "ogn-218-298";
const runes = [
  "ogn-007-298",
  "ogn-042-298",
  "ogn-089-298",
  "ogn-126-298",
  "ogn-166-298",
  "ogn-214-298",
];
const resources = () => runes.flatMap((cardId) => Array.from({ length: 10 }, () => ({ cardId })));
const other = (p: PlayerId): PlayerId => (p === "p1" ? "p2" : "p1");
function setup(
  p: PlayerId,
  options: {
    stolen?: boolean;
    units?: FixtureCard[];
    hand?: string[];
    enemyHand?: string[];
    enemyUnits?: FixtureCard[];
  } = {},
) {
  const g = new RiftboundTestEngine(
    {
      [p]: {
        hand: [chrono, ...(options.hand ?? [])],
        board: [
          ...resources(),
          ...(options.units ?? [
            { cardId: unit, location: "battlefield:0" },
            { cardId: otherUnit },
          ]),
          ...(options.stolen
            ? [
                { cardId: unit, owner: other(p), location: "battlefield:0" as const },
                { cardId: otherUnit, owner: other(p) },
              ]
            : []),
        ],
      },
      [other(p)]: {
        hand: options.enemyHand,
        board: [...resources(), ...(options.enemyUnits ?? [])],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  if (p === "p2") g.act("p1", { type: "endTurn" });
  return g;
}
function play(g: RiftboundTestEngine, p: PlayerId, ids: string[]) {
  g.energy(p, 2);
  if (ids.length) g.power(p, runes[1], ids.length);
  g.act(p, {
    type: "play",
    card: g.id(p, chrono, "hand"),
    targets: [ids],
    additionalPower: ids.length,
  });
}
function resolve(g: RiftboundTestEngine) {
  for (let n = 0; n < 50 && g.state.chain.length && !g.state.prompt; n++) g.pass();
}
function order(g: RiftboundTestEngine, p: PlayerId, ids: string[]) {
  expect(g.state.prompt).toMatchObject({
    type: "playOrder",
    player: p,
    cards: expect.arrayContaining(ids),
  });
  g.act(p, { type: "chooseCards", cards: ids });
}
function finalize(
  g: RiftboundTestEngine,
  p: PlayerId,
  id: string,
  location: Location = `${p}:base`,
) {
  expect(g.state.prompt).toMatchObject({ type: "finalizePlay", player: p, pending: { card: id } });
  g.act(p, { type: "play", card: id, location });
}
function reject(g: RiftboundTestEngine, p: PlayerId, action: Action) {
  const before = g.state,
    result = g.attempt(p, action);
  expect(result.ok).toBe(false);
  expect(result.state).toEqual(before);
  expect(g.state).toEqual(before);
}
function unitsOf(g: RiftboundTestEngine, p: PlayerId) {
  return Object.values(g.state.cards).filter(
    (c) => c.controller === p && c.zone === "board" && getGameplayCard(c.cardId).kind === "unit",
  );
}
function fund(g: RiftboundTestEngine, p: PlayerId, id: string) {
  const cost = getGameplayCard(id).cost;
  g.energy(p, cost.energy);
  if (cost.power)
    g.power(
      p,
      runes.find((r) => getGameplayCard(r).domains.includes(cost.domains[0]))!,
      cost.power,
    );
}
describe("Chronobreak owner-ordered unit replays", () => {
  for (const p of ["p1", "p2"] as const) {
    it(`${p} pays universal Power on finalization and chooses the order of their own replays`, () => {
      const g = setup(p),
        ids = Object.values(g.state.cards)
          .filter(
            (c) =>
              c.controller === p && c.zone === "board" && getGameplayCard(c.cardId).kind === "unit",
          )
          .map((c) => c.id);
      play(g, p, ids);
      expect(g.state.players[p].power.calm ?? 0).toBe(0);
      expect(ids.every((id) => g.state.cards[id].zone === "board")).toBe(true);
      resolve(g);
      expect(ids.every((id) => g.state.cards[id].zone === "banished")).toBe(true);
      order(g, p, [...ids].reverse());
      for (const id of [...ids].reverse()) finalize(g, p, id);
      expect(g.state.events.filter((e) => e.type === "playPending").map((e) => e.card)).toEqual(
        [...ids].reverse(),
      );
    });
  }
  for (const p of ["p1", "p2"] as const) {
    it(`${p}'s official five-unit example lets each owner order and finalize before play triggers`, () => {
      const q = other(p),
        yordle = "ogn-087-298";
      const g = setup(p, {
        units: [
          { cardId: yordle },
          { cardId: yordle },
          { cardId: yordle },
          { cardId: yordle, owner: q },
          { cardId: yordle, owner: q },
        ],
        enemyHand: ["ogn-064-298"],
      });
      const own = unitsOf(g, p)
          .filter((c) => c.owner === p)
          .map((c) => c.id)
          .reverse(),
        stolen = unitsOf(g, p)
          .filter((c) => c.owner === q)
          .map((c) => c.id)
          .reverse();
      play(g, p, [stolen[0], own[0], stolen[1], own[1], own[2]]);
      resolve(g);
      expect([...own, ...stolen].every((id) => g.state.cards[id].zone === "banished")).toBe(true);
      reject(g, q, { type: "chooseCards", cards: own });
      reject(g, p, { type: "chooseCards", cards: [own[0], own[0], own[1]] });
      reject(g, p, { type: "chooseCards", cards: [...own, stolen[0]] });
      order(g, p, own);
      expect(own.every((id) => g.state.cards[id].zone === "chain")).toBe(true);
      expect(stolen.every((id) => g.state.cards[id].zone === "banished")).toBe(true);
      const json = applyAction(JSON.parse(JSON.stringify(g.state)), q, {
        type: "chooseCards",
        cards: stolen,
      });
      order(g, q, stolen);
      expect(json.ok && json.state).toEqual(g.state);
      expect(g.state.events.filter((e) => e.type === "playPending").map((e) => e.card)).toEqual([
        ...own,
        ...stolen,
      ]);
      const events = g.state.events;
      expect(
        Math.max(...events.filter((e) => e.type === "banished").map((e) => e.sequence)),
      ).toBeLessThan(
        Math.min(...events.filter((e) => e.type === "playPending").map((e) => e.sequence)),
      );
      const hands = [g.state.players[p].hand.length, g.state.players[q].hand.length];
      for (const [owner, ids] of [
        [p, own],
        [q, stolen],
      ] as const)
        for (const id of ids) {
          reject(g, other(owner), { type: "play", card: id });
          finalize(g, owner, id);
          expect(g.state.cards[id]).toMatchObject({
            zone: "board",
            owner,
            controller: owner,
            location: `${owner}:base`,
            ready: false,
          });
          expect([g.state.players[p].hand.length, g.state.players[q].hand.length]).toEqual(hands);
        }
      // Independent play events retain chronological order and await all five unit finalizations.
      expect(g.state.prompt).toBeUndefined();
      expect(g.state.chain).toHaveLength(5);
      expect(
        g.state.chain.every(
          (link) =>
            getGameplayCard(g.state.cards[link.source.id].cardId).name === "Lecturing Yordle",
        ),
      ).toBe(true);
      expect([...own, ...stolen].every((id) => g.state.cards[id].zone === "board")).toBe(true);
      expect([g.state.players[p].hand.length, g.state.players[q].hand.length]).toEqual(hands);
      resolve(g);
      expect(g.state.players[p].hand.length).toBe(hands[0] + 3);
      expect(g.state.players[q].hand.length).toBe(hands[1] + 2);
    });
    for (const destination of ["same", "base"] as const)
      it(`${p}'s stolen battlefield unit replays to its owner's ${destination} location`, () => {
        const g = setup(p, {
            stolen: true,
            enemyUnits: [{ cardId: otherUnit, location: "battlefield:1" }],
          }),
          q = other(p),
          card = unitsOf(g, p).find((c) => c.owner === q && c.location === "battlefield:0")!;
        play(g, p, [card.id]);
        resolve(g);
        expect(g.state.prompt).toMatchObject({ type: "finalizePlay", player: q });
        const suggestions = [...suggestedActions(g.state, q)].filter((a) => a.type === "play");
        expect(suggestions).toContainEqual(
          expect.objectContaining({ type: "play", card: card.id, location: "battlefield:0" }),
        );
        expect(suggestions).toContainEqual(
          expect.objectContaining({ type: "play", card: card.id, location: `${q}:base` }),
        );
        reject(g, q, { type: "play", card: card.id, location: "battlefield:1" });
        reject(g, q, { type: "play", card: card.id, location: `${p}:base` });
        finalize(g, q, card.id, destination === "same" ? "battlefield:0" : `${q}:base`);
        expect(g.state.cards[card.id]).toMatchObject({
          owner: q,
          controller: q,
          zone: "board",
          location: destination === "same" ? "battlefield:0" : `${q}:base`,
        });
      });
    it(`${p}'s stolen unit at the caster's base can only replay to the owner's base`, () => {
      const g = setup(p, { stolen: true }),
        q = other(p),
        card = unitsOf(g, p).find((c) => c.owner === q && c.location === `${p}:base`)!;
      play(g, p, [card.id]);
      resolve(g);
      reject(g, q, { type: "play", card: card.id, location: `${p}:base` });
      finalize(g, q, card.id);
    });
    it(`${p} can pay zero Power and choose no units`, () => {
      const g = setup(p);
      play(g, p, []);
      resolve(g);
      expect(g.state.prompt).toBeUndefined();
      expect(unitsOf(g, p)).toHaveLength(2);
      expect(
        g.state.events.filter((e) => e.type === "banished" || e.type === "playPending"),
      ).toEqual([]);
    });
    it(`${p} cannot choose a unit without paying the mandatory Power and invalid targets are atomic`, () => {
      const q = other(p),
        g = setup(p, { enemyUnits: [{ cardId: unit }] }),
        own = unitsOf(g, p)[0].id,
        enemy = unitsOf(g, q)[0].id,
        card = g.id(p, chrono, "hand");
      g.energy(p, 2);
      reject(g, p, { type: "play", card, targets: [[own]], additionalPower: 1 });
      g.power(p, runes[1], 2);
      for (const ids of [[enemy], [own, own], [g.id(p, runes[0], "board")]])
        reject(g, p, { type: "play", card, targets: [ids], additionalPower: ids.length });
      expect(g.state.players[p].energy).toBe(2);
      expect(g.state.players[p].power.calm).toBe(2);
      g.act(p, { type: "play", card, targets: [[own]], additionalPower: 1 });
      expect(g.state.players[p].power.calm).toBe(1);
    });
    it(`${p}'s countered Chronobreak does not banish units or refund Power`, () => {
      const g = setup(p, { enemyHand: ["ogn-064-298"] }),
        q = other(p),
        ids = unitsOf(g, p).map((c) => c.id),
        card = g.id(p, chrono, "hand");
      play(g, p, ids);
      g.pass();
      fund(g, q, "ogn-064-298");
      g.act(q, { type: "play", card: g.id(q, "ogn-064-298", "hand"), targets: [[card]] });
      resolve(g);
      expect(g.state.cards[card].zone).toBe("trash");
      expect(ids.every((id) => g.state.cards[id].zone === "board")).toBe(true);
      expect(g.state.players[p].power.calm ?? 0).toBe(0);
      expect(g.state.events.filter((e) => e.type === "playPending")).toEqual([]);
    });
    it(`${p}'s banished and replayed unit is a new incarnation without old damage or buffs`, () => {
      const g = setup(p, { units: [{ cardId: unit, buff: 2, damage: 1, ready: true }] }),
        card = unitsOf(g, p)[0],
        oldVersion = card.version;
      play(g, p, [card.id]);
      resolve(g);
      finalize(g, p, card.id);
      expect(g.state.cards[card.id]).toMatchObject({ buff: 0, damage: 0, ready: false });
      expect(g.state.cards[card.id].version).toBeGreaterThan(oldVersion);
      expect(might(g.state, g.state.cards[card.id])).toBe(getGameplayCard(unit).might);
    });
  }
  for (const p of ["p1", "p2"] as const) {
    it(`${p}'s stolen spell retains its paid target count and orders replays by turn player, not spell controller`, () => {
      const q = other(p),
        reversal = "ogn-080-298",
        g = setup(p, {
          enemyHand: [reversal],
          enemyUnits: [{ cardId: unit, owner: p }, { cardId: otherUnit }, { cardId: unit }],
        }),
        old = unitsOf(g, p).map((c) => c.id),
        fresh = unitsOf(g, q).map((c) => c.id);
      play(g, p, old);
      g.pass();
      fund(g, q, reversal);
      g.act(q, {
        type: "play",
        card: g.id(q, reversal, "hand"),
        targets: [[g.id(p, chrono, "chain")]],
      });
      resolve(g);
      expect(g.state.prompt).toMatchObject({ type: "spellChoices", player: q });
      reject(g, q, { type: "remakeChoices", targets: [[fresh[0]]] });
      reject(g, q, { type: "remakeChoices", targets: [fresh] });
      const powerBefore = g.state.players[q].power;
      g.act(q, { type: "remakeChoices", targets: [[fresh[1], fresh[0]]] });
      expect(g.state.players[q].power).toEqual(powerBefore);
      resolve(g);
      expect(g.state.pendingPlays?.map((play) => play.controller)).toEqual([p, q]);
      expect(g.state.events.filter((e) => e.type === "playPending").map((e) => e.card)).toEqual([
        fresh[0],
        fresh[1],
      ]);
      finalize(g, p, fresh[0]);
      finalize(g, q, fresh[1]);
      expect(old.every((id) => g.state.cards[id].zone === "board")).toBe(true);
    });
    it(`${p}'s spell follows a target's current location after a reaction move`, () => {
      const flash = "ogs-011-024",
        g = setup(p, { hand: [flash] }),
        card = unitsOf(g, p).find((c) => c.location === "battlefield:0")!;
      play(g, p, [card.id]);
      fund(g, p, flash);
      g.act(p, { type: "play", card: g.id(p, flash, "hand"), targets: [[card.id]] });
      resolve(g);
      expect(g.state.prompt).toMatchObject({ type: "finalizePlay", player: p });
      reject(g, p, { type: "play", card: card.id, location: "battlefield:0" });
      finalize(g, p, card.id);
      expect(g.state.cards[card.id].location).toBe(`${p}:base`);
    });
    it(`${p}'s target lost to a reaction produces no replay and no Power refund`, () => {
      const g = setup(p, { hand: ["ogn-104-298"] });
      // Retreat's return changes the target's non-board incarnation before Chronobreak executes.
      const target = unitsOf(g, p)[0].id,
        returning = "ogn-104-298";
      play(g, p, [target]);
      fund(g, p, returning);
      g.act(p, { type: "play", card: g.id(p, returning, "hand"), targets: [[target]] });
      resolve(g);
      expect(g.state.cards[target].zone).toBe("hand");
      expect(g.state.pendingPlays ?? []).toEqual([]);
      expect(g.state.events.filter((e) => e.type === "banished")).toEqual([]);
    });
    it(`${p}'s target-count cost can be discounted without reducing the chosen number`, () => {
      const g = setup(p, { units: [{ cardId: "sfd-141-221" }] }),
        target = unitsOf(g, p)[0].id;
      g.energy(p, 2);
      g.act(p, {
        type: "play",
        card: g.id(p, chrono, "hand"),
        additionalPower: 1,
        targets: [[target]],
        discountPower: 1,
      });
      resolve(g);
      finalize(g, p, target);
      expect(g.state.cards[target].zone).toBe("board");
    });
    it(`${p}'s ignored base cost does not waive a replayed unit's mandatory gear-return cost`, () => {
      const g = setup(p, { units: [{ cardId: "sfd-044-221" }] }),
        target = unitsOf(g, p)[0].id;
      play(g, p, [target]);
      resolve(g);
      reject(g, p, { type: "play", card: target });
      g.act(p, { type: "cancelPlay" });
      expect(g.state.cards[target].zone).toBe("banished");
      expect(g.state.players[p].power.calm ?? 0).toBe(0);
    });
    it(`${p}'s Repeat uses the same paid value, banishes both groups before any replay, and preserves its one play`, () => {
      const portal = "sfd-078-221",
        g = setup(p, { units: [{ cardId: unit }, { cardId: otherUnit }, { cardId: portal }] }),
        ids = unitsOf(g, p).map((c) => c.id);
      g.power(p, runes[2]);
      g.act(p, { type: "activate", card: g.id(p, portal, "board"), ability: 0 });
      resolve(g);
      g.energy(p, 4);
      g.power(p, runes[1]);
      const card = g.id(p, chrono, "hand");
      reject(g, p, {
        type: "play",
        card,
        repeat: [0],
        additionalPower: 1,
        targets: [[ids[0]], []],
      });
      g.act(p, {
        type: "play",
        card,
        repeat: [0],
        additionalPower: 1,
        targets: [[ids[0]], [ids[1]]],
      });
      expect(g.state.chain).toHaveLength(1);
      resolve(g);
      expect(ids.every((id) => g.state.cards[id].zone === "chain")).toBe(true);
      expect(g.state.pendingPlays?.map((p) => p.card)).toEqual(ids);
      finalize(g, p, ids[0]);
      finalize(g, p, ids[1]);
      expect(g.state.players[p].power.calm ?? 0).toBe(0);
      expect(g.state.players[p].finalizedCards?.filter((id) => id === card)).toHaveLength(1);
      expect(g.state.players[p].played).toBe(3);
    });
  }
  for (const p of ["p1", "p2"] as const)
    it(`${p}'s banished token ceases to exist and cannot be replayed`, () => {
      const g = setup(p, { units: [{ cardId: "ogn-271-298" }] }),
        target = unitsOf(g, p)[0].id;
      play(g, p, [target]);
      resolve(g);
      expect(g.state.cards[target].zone).toBe("removed");
      expect(g.state.pendingPlays ?? []).toEqual([]);
      expect(g.state.prompt).toBeUndefined();
      expect(g.state.events.filter((e) => e.type === "playPending")).toEqual([]);
      expect(g.state.players[p].power.calm ?? 0).toBe(0);
    });
});
