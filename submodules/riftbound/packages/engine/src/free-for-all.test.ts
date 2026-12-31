import { garenTestDeck } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import {
  createFreeForAll,
  tournamentRoundCycle,
  remedyRoundCycleCompleted,
  playFreeForAllSpiderling,
  playFreeForAllUnit,
  contestFreeForAllField,
  assignFreeForAllCombatDamage,
  chooseFreeForAllCombatRecall,
  playFreeForAllShowdownSpell,
  playFreeForAllSpell,
  passFreeForAllChainPriority,
  startFreeForAllNoncombatShowdown,
  passFreeForAllShowdownFocus,
  endFreeForAllTurn,
  mulliganFreeForAllHand,
  resolveFreeForAllControl,
  chooseFreeForAllBurnoutOpponent,
} from "./index.ts";
import type { DeckList, FreeForAllState } from "./index.ts";

const fields = ["ogn-278-298", "ogn-280-298", "ogn-297-298"];
function decks(count: number): DeckList[] {
  return Array.from({ length: count }, () => ({
    legend: "ogn-251-298",
    champion: "ogn-030-298",
    main: [...Array<string>(36).fill("ven-097-166"), ...Array<string>(3).fill("ogn-005-298")],
    runes: Array<string>(12).fill("ogn-166-298"),
    battlefields: [...fields],
  }));
}
function active(state: FreeForAllState) {
  if (state.phase !== "playing") throw new Error("Expected open play");
  return state;
}
function keepAll(state: FreeForAllState) {
  while (state.phase === "mulligan") state = mulliganFreeForAllHand(state, state.seat, []);
  return active(state);
}
function pass(state: FreeForAllState) {
  return endFreeForAllTurn(state, active(state).seat);
}

describe("Skirmish and War", () => {
  it("recalling the only attacker in response to Volibear cancels the staged showdown but still draws", () => {
    const board = keepAll(createFreeForAll(decks(3), 417, 0));
    board.battlefields[0] = { owner: 2, controller: 1, cardId: "sfd-215-221" };
    board.units = [
      { id: 1, cardId: "ogn-131-298", controller: 0, field: null, ready: true },
      { id: 2, cardId: "ven-097-166", controller: 1, field: 0, ready: false },
      { id: 3, cardId: "ogn-158-298", controller: 2, field: null, ready: false },
    ];
    board.players[0].cards.hand = ["ogs-011-024"];
    board.players[0].energy = 2;
    const hand = board.players[2].cards.hand.length;
    let state = contestFreeForAllField(board, 0, [1], 0);
    state = passFreeForAllChainPriority(state, 2);
    state = playFreeForAllSpell(state, 0, 0, [1], []);
    for (const seat of [0, 1, 2, 2, 0, 1]) state = passFreeForAllChainPriority(state, seat);
    expect(state.phase).toBe("playing");
    expect(state.players[2].cards.hand).toHaveLength(hand + 1);
    expect(state.units?.find((u) => u.id === 1)).toMatchObject({ field: null, ready: false });
    expect(state.battlefields[0].controller).toBe(1);
    expect(state.lastReveal).toBeUndefined();
  });
  for (const timing of ["before", "after"] as const) {
    it(`recalling the last defender ${timing} combat opens determines whether Ravenbloom triggers`, () => {
      const board = keepAll(createFreeForAll(decks(3), 417, 0));
      const flash = "ogs-011-024";
      board.battlefields[0] = { owner: 2, controller: 1, cardId: "sfd-215-221" };
      board.units = [
        { id: 1, cardId: "ogn-131-298", controller: 0, field: null, ready: true },
        { id: 2, cardId: "ven-097-166", controller: 1, field: 0, ready: true },
        { id: 3, cardId: "ogn-158-298", controller: 2, field: null, ready: false },
      ];
      board.players[1].cards.hand = [flash];
      board.players[1].cards.deck = [flash];
      board.players[1].energy = 2;
      let state = contestFreeForAllField(board, 0, [1], 0);
      const passSeats = (...seats: number[]) => {
        for (const seat of seats) state = passFreeForAllChainPriority(state, seat);
      };
      if (timing === "after") {
        passSeats(2, 0, 1);
        expect(state).toMatchObject({ phase: "showdown", defender: 1, chain: { priority: 1 } });
      } else {
        passSeats(2, 0);
        expect(state.phase).toBe("neutralChain");
      }
      state = playFreeForAllSpell(state, 1, 0, [2], []);
      passSeats(1, 2, 0);
      expect(state.units?.find((unit) => unit.id === 2)?.field).toBeNull();
      if (timing === "after") {
        passSeats(1, 2, 0, 0, 1, 2);
        expect(state.battlefields[0].controller).toBe(1);
        expect(state.lastReveal).toEqual({ player: 1, cardId: flash });
      } else {
        passSeats(2, 0, 1);
        expect(state.battlefields[0].controller).toBeNull();
        expect(state.lastReveal).toBeUndefined();
      }
      expect(state).toMatchObject({ phase: "showdown", focus: 0 });
      expect(state.players[1].cards.hand).toEqual(timing === "after" ? [flash] : []);
      for (const seat of [0, 1, 2]) state = passFreeForAllShowdownFocus(state, seat);
      expect(state.phase).toBe("playing");
      expect(state.battlefields[0].controller).toBe(0);
      expect(state.players[0].points).toBe(board.players[0].points + 1);
      expect(state.lastCombat?.winner).toBe(timing === "after" ? 0 : undefined);
    });
  }
  it("two bystanders stack movement triggers and spend a burnout draw before combat begins", () => {
    const board = keepAll(createFreeForAll(decks(4), 417, 0));
    const defender = 1,
      firstWatcher = 2,
      lastWatcher = 3;
    const flash = "ogs-011-024",
      spider = "ven-097-166";
    board.battlefields[0] = { owner: firstWatcher, controller: defender, cardId: "sfd-215-221" };
    board.units = [
      { id: 1, cardId: "ogn-131-298", controller: 0, field: null, ready: true },
      { id: 2, cardId: spider, controller: defender, field: 0, ready: true },
      { id: 3, cardId: "ogn-158-298", controller: firstWatcher, field: null, ready: false },
      { id: 4, cardId: "ogn-158a-298", controller: lastWatcher, field: 1, ready: false },
    ];
    board.players[firstWatcher].cards.deck = [spider];
    board.players[lastWatcher].cards.hand = [];
    board.players[lastWatcher].cards.deck = [];
    board.players[lastWatcher].cards.trash = [flash];
    board.battlefields[1].controller = lastWatcher;
    board.players[lastWatcher].energy = 2;
    let next = contestFreeForAllField(board, 0, [1], 0);
    const passInOrder = (seats: number[]) => {
      for (const seat of seats) next = passFreeForAllChainPriority(next, seat);
    };
    passInOrder([3, 0, 1, 2]);
    expect(next).toMatchObject({ phase: "burnout", drawingPlayer: lastWatcher });
    expect(next.players[firstWatcher].cards.deck).toEqual([spider]);
    next = chooseFreeForAllBurnoutOpponent(next, lastWatcher, defender);
    expect(next).toMatchObject({ phase: "neutralChain", chain: { priority: firstWatcher } });
    expect(next.players[defender].points).toBe(board.players[defender].points + 1);
    expect(next.players[lastWatcher].cards.hand).toEqual([flash]);
    next = passFreeForAllChainPriority(next, firstWatcher);
    next = playFreeForAllSpell(next, lastWatcher, 0, [4], []);
    passInOrder([3, 0, 1, 2]);
    expect(next.units?.find((u) => u.id === 4)?.field).toBeNull();
    expect(next.players[firstWatcher].cards.deck).toEqual([spider]);
    passInOrder([2, 3, 0, 1]);
    expect(next.players[firstWatcher].cards.hand).toEqual([
      ...board.players[firstWatcher].cards.hand,
      spider,
    ]);
    expect(next.players[lastWatcher].cards.trash).toEqual([flash]);
    expect(next.battlefields[1].controller).toBeNull();
    expect(next).toMatchObject({
      phase: "showdown",
      focus: 0,
      chain: {
        priority: defender,
        items: [
          { kind: "duneDrakeAttack", controller: 0 },
          { kind: "ravenbloomDefend", controller: defender },
        ],
      },
    });
    expect(next.battlefields[0].controller).toBe(defender);
    expect(next.lastReveal).toBeUndefined();
  });
  it("Volibear resumes the contested move after choosing a burnout opponent", () => {
    const board = keepAll(createFreeForAll(decks(3), 417, 0));
    board.units = [
      { id: 1, cardId: "ven-097-166", controller: 0, field: null, ready: true },
      { id: 2, cardId: "ogn-158-298", controller: 2, field: 1, ready: false },
    ];
    board.players[2].cards.deck = [];
    board.players[2].cards.trash = ["ogs-011-024"];
    let result = contestFreeForAllField(board, 0, [1], 0);
    for (const seat of [2, 0, 1]) result = passFreeForAllChainPriority(result, seat);
    expect(result).toMatchObject({ phase: "burnout", drawingPlayer: 2 });
    const resumed = chooseFreeForAllBurnoutOpponent(JSON.parse(JSON.stringify(result)), 2, 1);
    expect(resumed).toMatchObject({ phase: "showdown", focus: 0, field: 0 });
    expect(resumed.players[1].points).toBe(1);
    expect(resumed.players[2].cards.hand.at(-1)).toBe("ogs-011-024");
  });
  it("Altar of Blood asks each combatant about lethal damage before awarding control", () => {
    const lists = decks(3);
    const seed = 417;
    const selected = createFreeForAll(lists, seed, 0).battlefields[0].cardId;
    for (const list of lists)
      list.battlefields = list.battlefields.map((f) => (f === selected ? "unl-206-219" : f));
    let board = keepAll(createFreeForAll(lists, seed, 0));
    for (let i = 0; i < 3; i++) board = active(pass(board));
    for (const seat of [0, 1]) {
      board = active(
        playFreeForAllSpiderling(
          board,
          seat,
          board.players[seat].cards.hand.indexOf("ven-097-166"),
          [0, 1, 2],
        ),
      );
      board = active(pass(board));
    }
    board = active(pass(board));
    let battle = contestFreeForAllField(board, 0, [1], 0);
    for (const seat of [0, 1, 2]) battle = passFreeForAllShowdownFocus(battle, seat);
    battle = contestFreeForAllField(pass(battle), 1, [2], 0);
    for (const seat of [1, 2, 0]) battle = passFreeForAllShowdownFocus(battle, seat);
    battle = assignFreeForAllCombatDamage(battle, 1, [1]);
    battle = assignFreeForAllCombatDamage(battle, 0, [2]);
    expect(battle.phase).toBe("combatRecall");
    expect(() => chooseFreeForAllCombatRecall(battle, 0, 1)).toThrow("turn order");
    expect(() => chooseFreeForAllCombatRecall(battle, 1, 1)).toThrow("own pending");
    expect(() => chooseFreeForAllCombatRecall(battle, 1, 2, [{ zone: "ready", slot: 0 }])).toThrow(
      "separate runes",
    );
    const before = battle.players[1].runes;
    battle = chooseFreeForAllCombatRecall(
      battle,
      1,
      2,
      [0, 1, 2].map((slot) => ({ zone: "ready", slot })),
    );
    expect(battle.players[1].runes.deck).toEqual([...before.deck, ...before.ready.slice(0, 3)]);
    expect(battle.units?.find((u) => u.id === 2)).toMatchObject({ field: null, ready: false });
    expect(battle.battlefields[0].controller).toBe(0);
    battle = chooseFreeForAllCombatRecall(JSON.parse(JSON.stringify(battle)), 0, 1);
    expect(battle.phase).toBe("playing");
    expect(battle.lastCombat?.winner).toBeNull();
    expect(battle.battlefields[0].controller).toBeNull();
    expect(battle.players[0].cards.trash).toContain("ven-097-166");
    expect(battle.players[1].cards.trash).toEqual([]);
  });
  for (const count of [3, 4]) {
    it(`a ${count}-seat round cycle includes the last seat before the starting seat repeats`, () => {
      const opening = createFreeForAll(decks(count), 417, count - 1);
      expect(tournamentRoundCycle(opening)).toBe(0);
      let state = keepAll(opening);
      for (let index = 0; index < 2 * count; index++) {
        expect(state.seat).toBe((count - 1 + index) % count);
        expect(tournamentRoundCycle(state)).toBe(1 + Math.floor(index / count));
        expect(remedyRoundCycleCompleted(state, 1)).toBe(index >= count);
        state = active(pass(state));
      }
    });
    it(`Garen plays from the champion zone and uses Assault or Shield in ${count}-seat combat`, () => {
      const garen = "ogs-007-024",
        body = "ogn-126-298",
        order = "ogn-214-298";
      const lists = decks(count);
      const list = garenTestDeck([...fields]);
      lists[0] = { ...list, main: [garen, ...list.main.slice(1)] };
      let opening = keepAll(createFreeForAll(lists, 417, 0));
      while (opening.players[0].runes.ready.length < 6)
        for (let n = 0; n < count; n++) opening = active(pass(opening));
      const player = opening.players[0];
      const energy = [0, 1, 2, 3, 4, 5];
      const power = [{ zone: "exhausted" as const, slot: player.runes.ready.indexOf(body) }];
      const wrong = [{ zone: "exhausted" as const, slot: player.runes.ready.indexOf(order) }];
      const pay = (field?: number) =>
        playFreeForAllUnit(opening, 0, "champion", energy, { field, power });
      expect(() => playFreeForAllUnit(opening, 0, "champion", energy, { power: wrong })).toThrow(
        "matching",
      );
      expect(() => pay(0)).toThrow("control");
      expect(player.championPlayed).toBeUndefined();
      const rockfall = active(resolveFreeForAllControl(opening, 0, 0));
      rockfall.battlefields[0] = { ...rockfall.battlefields[0], cardId: "sfd-216-221" };
      expect(() =>
        playFreeForAllUnit(rockfall, 0, "champion", energy, { power, field: 0 }),
      ).toThrow("cannot be played");
      const copyGame = structuredClone(opening);
      const cards = copyGame.players[0].cards;
      const inDeck = cards.deck.indexOf(garen);
      if (inDeck >= 0) [cards.deck[inDeck], cards.hand[0]] = [cards.hand[0], cards.deck[inDeck]];
      const fromHand = playFreeForAllUnit(copyGame, 0, cards.hand.indexOf(garen), energy, {
        power,
      });
      expect(fromHand.players[0].championPlayed).toBeUndefined();
      expect(fromHand.players[0].cards.hand).not.toContain(garen);
      for (const defends of [false, true]) {
        const field = 0;
        const origin = defends ? active(resolveFreeForAllControl(opening, field, 0)) : opening;
        let board = active(
          playFreeForAllUnit(origin, 0, "champion", energy, {
            field: defends ? field : undefined,
            power,
          }),
        );
        expect(board.players[0].cards).toEqual(player.cards);
        expect(board.players[0].runes.deck.at(-1)).toBe(body);
        expect(board.players[0].runes.exhausted).toHaveLength(5);
        expect(board.units![0]).toMatchObject({
          id: 1,
          cardId: garen,
          ready: false,
          field: defends ? field : null,
        });
        expect(() =>
          playFreeForAllUnit(JSON.parse(JSON.stringify(board)), 0, "champion", []),
        ).toThrow("empty");
        const enemy = "ogn-125-298"; // Bilgewater Bully has 6 Might.
        board.units = [
          ...board.units!,
          { id: 2, controller: 1, cardId: enemy, ready: true, field: defends ? null : field },
        ];
        if (!defends) board = active(resolveFreeForAllControl(board, field, 1));
        for (let n = 0; n < (defends ? 1 : count); n++) board = active(pass(board));
        const attacker = defends ? 1 : 0,
          defender = defends ? 0 : 1;
        let fight = contestFreeForAllField(board, attacker, [defends ? 2 : 1], field);
        for (let n = 0; n < count; n++)
          fight = passFreeForAllShowdownFocus(fight, (attacker + n) % count);
        fight = assignFreeForAllCombatDamage(fight, attacker, [defends ? 1 : 2]);
        const after = assignFreeForAllCombatDamage(fight, defender, [defends ? 2 : 1]);
        expect(after.units?.map((u) => u.id)).toEqual([1]);
        expect(after.battlefields[field].controller).toBe(0);
        expect(after.players[1].cards.trash).toContain(enemy);
      }
    });
    it(`a contested final point at a ${count}-seat table waits for both damage assignments and every field scored`, () => {
      for (const allFields of [false, true]) {
        let board = keepAll(createFreeForAll(decks(count), 417, 0));
        const last = board.battlefields.length - 1;
        if (allFields)
          for (let field = 0; field < last; field++)
            board = active(resolveFreeForAllControl(board, field, 0));
        board.players[0].points = 7;
        board = active(resolveFreeForAllControl(board, last, 1));
        board.units = [
          { id: 1, cardId: "ogn-219-298", controller: 0, field: null, ready: true },
          { id: 2, cardId: "ven-097-166", controller: 1, field: last, ready: true },
        ];
        let fight = contestFreeForAllField(board, 0, [1], last);
        for (const seat of board.turnOrder) fight = passFreeForAllShowdownFocus(fight, seat);
        fight = assignFreeForAllCombatDamage(fight, 0, [2]);
        expect(fight.players[0].points).toBe(7);
        expect(fight.battlefields[last].controller).toBe(1);
        const result = assignFreeForAllCombatDamage(fight, 1, [1]);
        expect(result.battlefields[last].controller).toBe(0);
        expect(result.lastCombat?.winner).toBe(0);
        expect(result.players[1].cards.trash).toContain("ven-097-166");
        if (allFields) {
          expect(result).toMatchObject({ phase: "finished", winner: 0 });
          expect(result.players[0].points).toBe(8);
        } else {
          expect(result.phase).toBe("playing");
          expect(result.players[0].points).toBe(7);
          expect(result.players[0].cards.hand).toEqual([
            ...board.players[0].cards.hand,
            board.players[0].cards.deck[0],
          ]);
        }
      }
    });
    it(`Volibear observes an opposing group move once before the combat chain at a ${count}-seat table`, () => {
      const board = keepAll(createFreeForAll(decks(count), 417, 0));
      const defender = 1,
        watcher = count - 1;
      board.battlefields[0] = { owner: watcher, controller: defender, cardId: "sfd-215-221" };
      board.units = [
        { id: 1, cardId: "ogn-131-298", controller: 0, field: null, ready: true },
        { id: 2, cardId: "ven-097-166", controller: 0, field: null, ready: true },
        { id: 3, cardId: "ogn-158-298", controller: defender, field: 0, ready: true },
        { id: 4, cardId: "ogn-158a-298", controller: watcher, field: null, ready: false },
      ];
      board.players[watcher].cards.deck = ["ogs-011-024"];
      const hand = board.players[watcher].cards.hand;
      const staged = contestFreeForAllField(board, 0, [1, 2], 0);
      expect(staged).toMatchObject({
        phase: "neutralChain",
        chain: { priority: watcher, items: [{ kind: "volibearMove", controller: watcher }] },
      });
      expect(staged.players[watcher].cards.hand).toEqual(hand);
      expect(() => passFreeForAllShowdownFocus(staged, 0)).toThrow("focus");
      let resolved: FreeForAllState = staged;
      for (let n = 0; n < count; n++)
        resolved = passFreeForAllChainPriority(resolved, (watcher + n) % count);
      expect(resolved.players[watcher].cards.hand).toEqual([...hand, "ogs-011-024"]);
      expect(resolved).toMatchObject({
        phase: "showdown",
        focus: 0,
        chain: {
          priority: defender,
          items: [
            { kind: "duneDrakeAttack", controller: 0 },
            { kind: "ravenbloomDefend", controller: defender },
          ],
        },
      });
    });
    it(`Dune Drake attacks Ravenbloom at a ${count}-seat table and checks ready enemies after responses`, () => {
      const drake = "ogn-131-298",
        spider = "ven-097-166",
        flash = "ogs-011-024";
      const defender = count - 1;
      let board = keepAll(createFreeForAll(decks(count), 417, 0));
      board.players[0].cards.hand = [drake];
      board.players[0].energy = 5;
      board = active(playFreeForAllUnit(board, 0, 0, []));
      expect(board.units![0]).toMatchObject({ cardId: drake, ready: false });
      for (let i = 0; i < count; i++) board = active(pass(board));
      board.battlefields[0] = { owner: 1, controller: defender, cardId: "sfd-215-221" };
      board.units!.push(
        { id: 2, controller: defender, field: 0, ready: true, cardId: drake },
        { id: 3, controller: defender, field: 0, ready: false, cardId: spider },
      );
      board.players[defender].cards.deck = [flash];
      board.players[defender].energy = 2;
      const passes = (state: FreeForAllState, first: number) => {
        for (let n = 0; n < count; n++)
          state = passFreeForAllChainPriority(state, (first + n) % count);
        return state;
      };
      const initial = contestFreeForAllField(board, 0, [1], 0);
      expect(initial).toMatchObject({
        phase: "showdown",
        focus: 0,
        chain: {
          priority: defender,
          items: [
            { kind: "duneDrakeAttack", controller: 0 },
            { kind: "ravenbloomDefend", controller: defender },
          ],
        },
      });
      const reveal = passes(initial, defender);
      expect(reveal.lastReveal).toEqual({ player: defender, cardId: flash });
      expect(reveal.units![0].mightThisTurn).toBeUndefined();
      for (const recall of [true, false]) {
        let next: FreeForAllState = JSON.parse(JSON.stringify(reveal));
        if (recall) {
          for (let seat = 0; seat < defender; seat++)
            next = passFreeForAllChainPriority(next, seat);
          next = playFreeForAllSpell(
            next,
            defender,
            next.players[defender].cards.hand.lastIndexOf(flash),
            [2],
            [],
          );
          next = passes(next, defender);
        }
        next = passes(next, 0);
        expect(next).toMatchObject({ phase: "showdown", focus: 0 });
        expect(next.units![0].mightThisTurn ?? 0).toBe(recall ? 0 : 2);
        for (let seat = 0; seat < count; seat++) next = passFreeForAllShowdownFocus(next, seat);
        next = assignFreeForAllCombatDamage(next, 0, recall ? [3] : [2, 3]);
        next = assignFreeForAllCombatDamage(next, defender, [1]);
        expect(next.lastCombat?.winner).toBe(0);
        expect(next.units!.filter((unit) => unit.field === 0).map((unit) => unit.id)).toEqual([1]);
        expect(pass(next).units![0].mightThisTurn).toBeUndefined();
      }
    });
    it(`Ravenbloom gives the defender chain priority and preserves attacker focus after a bystander reacts at a ${count}-seat table`, () => {
      const board = keepAll(createFreeForAll(decks(count), 417, 0));
      const defender = 1;
      const bystander = 2;
      const flash = "ogs-011-024";
      const unit = "ven-097-166";
      board.battlefields[0] = { owner: bystander, controller: defender, cardId: "sfd-215-221" };
      board.units = [0, 1, 1, 2].map((controller, id) => ({
        controller,
        id,
        cardId: unit,
        ready: true,
        field: [null, 0, 0, 1][id],
      }));
      board.players[bystander].cards.hand = [flash];
      board.players[bystander].energy = 2;
      for (const top of [flash, unit, undefined]) {
        const waiting = board.players[defender];
        waiting.cards.deck = top ? [top, unit, flash] : [];
        const battle = contestFreeForAllField(board, 0, [0], 0);
        expect(battle).toMatchObject({
          phase: "showdown",
          focus: 0,
          chain: { priority: defender },
        });
        expect(() => passFreeForAllShowdownFocus(battle, 0)).toThrow("focus");
        let next = passFreeForAllChainPriority(battle, defender);
        next = playFreeForAllSpell(next, bystander, 0, [3], []);
        for (let n = 0; n < count; n++)
          next = passFreeForAllChainPriority(next, (bystander + n) % count);
        expect(next.units?.find((u) => u.id === 3)?.field).toBeNull();
        expect(next.players[defender].cards).toEqual(waiting.cards);
        expect(next.lastReveal).toBeUndefined();
        next = JSON.parse(JSON.stringify(next));
        for (let n = 0; n < count; n++)
          next = passFreeForAllChainPriority(next, (defender + n) % count);
        expect(next).toMatchObject({ phase: "showdown", focus: 0 });
        expect(next.lastReveal).toEqual(top ? { player: defender, cardId: top } : undefined);
        expect(next.players[defender].cards).toEqual({
          hand: top === flash ? [...waiting.cards.hand, flash] : waiting.cards.hand,
          deck: top === flash ? [unit, flash] : top ? [unit, flash, unit] : [],
          trash: waiting.cards.trash,
        });
        expect(passFreeForAllShowdownFocus(next, 0)).toMatchObject({ focus: 1 });
      }
    });
    it(`Threshold of the Gray grants spendable Energy only to the two combatants at a ${count}-seat table`, () => {
      const flash = "ogs-011-024",
        spider = "ven-097-166";
      const board = keepAll(createFreeForAll(decks(count), 417, 0));
      const defender = count - 1;
      board.units = [0, defender].map((controller, id) => ({
        id,
        controller,
        cardId: spider,
        field: id === 0 ? null : 0,
        ready: true,
      }));
      board.battlefields[0] = { owner: 1, controller: defender, cardId: "ven-166-166" };
      for (const player of board.players) {
        player.cards.hand = [flash];
        player.runes.ready = ["ogn-166-298"];
      }
      const vacant = structuredClone(board);
      vacant.battlefields[0].controller = null;
      vacant.units = vacant.units?.slice(0, 1);
      expect(contestFreeForAllField(vacant, 0, [0], 0).players.every((p) => !p.energy)).toBe(true);
      let battle = contestFreeForAllField(board, 0, [0], 0);
      expect(battle).toMatchObject({ phase: "showdown", focus: 0 });
      expect(battle.players.map((p) => p.energy)).toEqual(
        board.players.map((_, i) => Number(i === 0 || i === defender)),
      );
      const save = JSON.stringify(battle);
      battle = playFreeForAllSpell(battle, 0, 0, [0], [0]);
      expect(battle.players[0].energy).toBe(0);
      battle = passFreeForAllChainPriority(battle, 0);
      expect(() => playFreeForAllSpell(battle, 1, 0, [], [0])).toThrow("Energy cost");
      for (let i = 1; i < defender; i++) battle = passFreeForAllChainPriority(battle, i);
      battle = playFreeForAllSpell(battle, defender, 0, [1], [0]);
      expect(battle.players[defender].energy).toBe(0);
      battle = JSON.parse(save);
      for (let i = 0; i < count; i++) battle = passFreeForAllShowdownFocus(battle, i);
      battle = assignFreeForAllCombatDamage(battle, 0, [1]);
      battle = assignFreeForAllCombatDamage(battle, defender, [0]);
      expect(battle.players[defender].energy).toBe(1);
      expect(pass(battle).players.every((p) => p.energy === 0)).toBe(true);
    });
    it(`${count} seats receive priority on a neutral chain without an invitation or showdown`, () => {
      const flight = "ogn-168-298",
        flash = "ogs-011-024",
        spider = "ven-097-166";
      const lists = decks(count);
      for (const list of lists)
        list.main = [
          ...Array<string>(3).fill(flight),
          ...Array<string>(3).fill(flash),
          ...Array<string>(33).fill(spider),
        ];
      const targetSeat = count - 1;
      let board = keepAll(createFreeForAll(lists, 417, 0));
      for (let round = 0; round < 36; round++) {
        if (
          board.players[0].cards.hand.includes(flight) &&
          board.players[1].cards.hand.includes(flash) &&
          board.players[targetSeat].cards.hand.includes(flash) &&
          board.players[targetSeat].cards.hand.includes(flight) &&
          board.players[targetSeat].runes.ready.length >= 3
        )
          break;
        for (let i = 0; i < count; i++) board = active(pass(board));
      }
      while (board.seat !== targetSeat) board = active(pass(board));
      board = active(
        playFreeForAllSpiderling(
          board,
          targetSeat,
          board.players[targetSeat].cards.hand.indexOf(spider),
          [0, 1, 2],
        ),
      );
      for (let i = 0; i < count; i++) board = active(pass(board));
      const unit = board.units!.at(-1)!;
      let state = contestFreeForAllField(board, targetSeat, [unit.id], 0);
      for (let i = 0; i < count; i++)
        state = passFreeForAllShowdownFocus(state, (targetSeat + i) % count);
      board = active(pass(state));
      expect(board.seat).toBe(0);
      const cast = (s: FreeForAllState, seat: number, card: string, targets: number[]) =>
        playFreeForAllSpell(s, seat, s.players[seat].cards.hand.indexOf(card), targets, [0, 1]);
      expect(() => cast(board, 1, flash, [])).toThrow("priority");
      state = cast(board, 0, flight, [unit.id]);
      expect(() => endFreeForAllTurn(state, 0)).toThrow();
      expect(() => passFreeForAllShowdownFocus(state, 0)).toThrow("focus");
      state = passFreeForAllChainPriority(state, 0);
      state = cast(state, 1, flash, []); // A seat with no units may intervene.
      for (let i = 1; i < targetSeat; i++) state = passFreeForAllChainPriority(state, i);
      expect(() => cast(state, targetSeat, flight, [unit.id])).toThrow("Reaction");
      state = cast(state, targetSeat, flash, [unit.id]);
      for (const [controller, remaining] of [
        [targetSeat, 2],
        [1, 1],
        [0, 0],
      ]) {
        for (let i = 0; i < count; i++) {
          const seat = (controller + i) % count;
          expect(state).toMatchObject({
            phase: "neutralChain",
            chain: { priority: seat, passes: i },
          });
          state = passFreeForAllChainPriority(JSON.parse(JSON.stringify(state)), seat);
        }
        expect(state.units?.[0].field).toBeNull();
        expect(state.battlefields[0].controller).toBe(remaining ? targetSeat : null);
      }
      expect(state).toMatchObject({ phase: "playing", seat: 0 });
      expect(state.players[0].cards.trash).toContain(flight);
      expect(state.players[1].cards.trash).toContain(flash);
      expect(state.players[targetSeat].cards.trash).toContain(flash);
      expect(endFreeForAllTurn(state, 0)).toMatchObject({ phase: "playing", seat: 1 });
    });
    it(`${count} seats can intervene in combat while only the two combatants assign simultaneous damage`, () => {
      const lists = decks(count),
        spider = "ven-097-166",
        flight = "ogn-168-298",
        flash = "ogs-011-024",
        outsider = count - 1;
      for (const list of lists)
        list.main = [
          ...Array<string>(3).fill(flight),
          ...Array<string>(3).fill(flash),
          ...Array<string>(33).fill(spider),
        ];
      let board = keepAll(createFreeForAll(lists, 417, 0));
      for (let round = 0; round < 36; round++) {
        if (
          board.players[0].runes.ready.length >= 6 &&
          board.players[1].runes.ready.length >= 6 &&
          board.players[outsider].cards.hand.includes(flash) &&
          board.players[1].cards.hand.includes(flight) &&
          board.players[0].cards.hand.includes(flash) &&
          board.players[outsider].cards.hand.includes(flight)
        )
          break;
        for (let step = 0; step < count; step++) board = active(pass(board));
      }
      for (const seat of [0, 1]) {
        for (let copy = 0; copy < 2; copy++)
          board = active(
            playFreeForAllSpiderling(
              board,
              seat,
              board.players[seat].cards.hand.indexOf(spider),
              [0, 1, 2],
            ),
          );
        board = active(pass(board));
      }
      while (board.seat !== outsider) board = active(pass(board));
      board = active(
        playFreeForAllSpiderling(
          board,
          outsider,
          board.players[outsider].cards.hand.indexOf(spider),
          [0, 1, 2],
        ),
      );
      for (let step = 0; step < count; step++) board = active(pass(board));
      const passFocus = (s: FreeForAllState, first: number) => {
        for (let i = 0; i < count; i++) s = passFreeForAllShowdownFocus(s, (first + i) % count);
        return s;
      };
      const passChain = (s: FreeForAllState, first: number) => {
        for (let i = 0; i < count; i++) s = passFreeForAllChainPriority(s, (first + i) % count);
        return s;
      };
      board = active(passFocus(contestFreeForAllField(board, outsider, [5], 1), outsider));
      while (board.seat !== 0) board = active(pass(board));
      board = active(pass(passFocus(contestFreeForAllField(board, 0, [1, 2], 0), 0)));
      expect(board.battlefields[0].controller).toBe(0);
      const attack = contestFreeForAllField(board, 1, [3, 4], 0);
      expect(attack).toMatchObject({ phase: "showdown", contender: 1, defender: 0, focus: 1 });
      let response = playFreeForAllShowdownSpell(
        attack,
        1,
        attack.players[1].cards.hand.indexOf(flight),
        [1],
        [0, 1],
      );
      for (let seat = 1; seat < outsider; seat++)
        response = passFreeForAllChainPriority(response, seat);
      response = playFreeForAllShowdownSpell(
        response,
        outsider,
        response.players[outsider].cards.hand.indexOf(flash),
        [5],
        [0, 1],
      );
      response = passChain(response, outsider);
      expect(response.units?.find((u) => u.id === 5)?.field).toBeNull();
      expect(response.battlefields[1].controller).toBe(outsider);
      response = passChain(response, 1);
      expect(response.battlefields[1].controller).toBeNull();
      response = passFocus(response, 2);
      response = assignFreeForAllCombatDamage(response, 1, [2]);
      response = assignFreeForAllCombatDamage(response, 0, [3, 4]);
      expect(response.lastCombat?.winner).toBe(1);
      expect(response.battlefields[0].controller).toBe(1);
      let state = attack;
      for (let seat = 1; seat < outsider; seat++) state = passFreeForAllShowdownFocus(state, seat);
      const action = playFreeForAllShowdownSpell(
        state,
        outsider,
        state.players[outsider].cards.hand.indexOf(flight),
        [4],
        [0, 1],
      );
      for (const reacts of [false, true]) {
        let fight = action;
        if (reacts) {
          fight = passFreeForAllChainPriority(fight, outsider);
          fight = playFreeForAllShowdownSpell(
            fight,
            0,
            fight.players[0].cards.hand.indexOf(flash),
            [2],
            [0, 1],
          );
          fight = passChain(fight, 0);
        }
        fight = passChain(fight, outsider);
        fight = passFocus(fight, 0);
        expect(fight.phase).toBe("combatDamage");
        expect(() => assignFreeForAllCombatDamage(fight, outsider, [1])).toThrow("assignment");
        expect(() => assignFreeForAllCombatDamage(fight, 1, [4])).toThrow("opposing unit");
        fight = assignFreeForAllCombatDamage(fight, 1, reacts ? [1] : [2, 1]);
        expect(fight.units).toHaveLength(5);
        fight = assignFreeForAllCombatDamage(JSON.parse(JSON.stringify(fight)), 0, [3]);
        expect(fight.players[1].cards.trash).toEqual([spider]);
        expect(fight.players[0].cards.trash).toEqual(reacts ? [flash, spider] : []);
        expect(fight.battlefields[0].controller).toBe(reacts ? null : 0);
        expect(fight.lastCombat).toEqual({
          field: 0,
          attacker: 1,
          defender: 0,
          winner: reacts ? null : 0,
        });
        expect(fight.players.map((p) => p.points)).toEqual(board.players.map((p) => p.points));
      }
      let escape = attack;
      for (let seat = 1; seat < count; seat++) escape = passFreeForAllShowdownFocus(escape, seat);
      escape = playFreeForAllShowdownSpell(
        escape,
        0,
        escape.players[0].cards.hand.indexOf(flash),
        [1, 2],
        [0, 1],
      );
      escape = passFocus(passChain(escape, 0), 1);
      expect(escape).toMatchObject({ phase: "playing", lastCombat: { winner: 1 } });
      expect(escape.battlefields[0].controller).toBe(1);
      expect(escape.players[1].points).toBe(board.players[1].points + 1);
    });
    it(`${count} seats reset showdown focus after an outside player's spell and a contender's reaction`, () => {
      const lists = decks(count),
        flight = "ogn-168-298",
        flash = "ogs-011-024",
        spider = "ven-097-166";
      for (const list of lists)
        list.main = [
          ...Array<string>(3).fill(flight),
          ...Array<string>(3).fill(flash),
          ...Array<string>(33).fill(spider),
        ];
      let board = keepAll(createFreeForAll(lists, 417, 0));
      const outsider = count - 1;
      for (let round = 0; round < 36; round++) {
        if (
          board.players[0].runes.ready.length >= 6 &&
          board.players[0].cards.hand.includes(flash) &&
          board.players[outsider].cards.hand.includes(flight)
        )
          break;
        for (let step = 0; step < count; step++) board = active(pass(board));
      }
      for (let i = 0; i < 2; i++)
        board = active(
          playFreeForAllSpiderling(
            board,
            0,
            board.players[0].cards.hand.indexOf(spider),
            [0, 1, 2],
          ),
        );
      expect(() => contestFreeForAllField(board, 0, [1], 0)).toThrow("ready units");
      for (let step = 0; step < count; step++) board = active(pass(board));
      const passChain = (s: FreeForAllState, first: number) => {
        for (let i = 0; i < count; i++) s = passFreeForAllChainPriority(s, (first + i) % count);
        return s;
      };
      let remote = contestFreeForAllField(board, 0, [2], 1);
      for (let seat = 0; seat < count; seat++) remote = passFreeForAllShowdownFocus(remote, seat);
      expect(remote.battlefields[1].controller).toBe(0);
      remote = contestFreeForAllField(remote, 0, [1], 0);
      for (let seat = 0; seat < outsider; seat++)
        remote = passFreeForAllShowdownFocus(remote, seat);
      remote = playFreeForAllShowdownSpell(
        remote,
        outsider,
        remote.players[outsider].cards.hand.indexOf(flight),
        [1],
        [0, 1],
      );
      remote = passFreeForAllChainPriority(remote, outsider);
      remote = playFreeForAllShowdownSpell(
        remote,
        0,
        remote.players[0].cards.hand.indexOf(flash),
        [2],
        [0, 1],
      );
      remote = passChain(remote, 0);
      expect(remote.battlefields[1].controller).toBe(0);
      expect(remote.units?.find((u) => u.id === 2)?.field).toBeNull();
      remote = passChain(remote, outsider);
      expect(remote.battlefields[1].controller).toBeNull();
      expect(remote.units?.every((u) => u.field === null)).toBe(true);
      for (const ids of [[1], [1, 2]]) {
        let state = contestFreeForAllField(board, 0, ids, 0);
        for (let s = 0; s < outsider; s++) state = passFreeForAllShowdownFocus(state, s);
        const slot = state.players[outsider].cards.hand.indexOf(flight);
        expect(() => playFreeForAllShowdownSpell(state, outsider, slot, [1], [0, 0])).toThrow(
          "ready runes",
        );
        state = playFreeForAllShowdownSpell(state, outsider, slot, [1], [0, 1]);
        expect(state.players[outsider].runes.exhausted).toHaveLength(2);
        expect(() => passFreeForAllShowdownFocus(state, outsider)).toThrow("focus");
        expect(() => passFreeForAllChainPriority(state, 0)).toThrow("priority");
        state = passFreeForAllChainPriority(state, outsider);
        const reaction = state.players[0].cards.hand.indexOf(flash);
        state = playFreeForAllShowdownSpell(state, 0, reaction, [1], [0, 1]);
        state = passChain(JSON.parse(JSON.stringify(state)), 0);
        expect(state.units?.find((u) => u.id === 1)?.field).toBeNull();
        expect(state.players[0].cards.trash).toContain(flash);
        expect(state.players[outsider].cards.trash).not.toContain(flight);
        expect(state).toMatchObject({
          phase: "showdown",
          focus: outsider,
          chain: { priority: outsider, passes: 0 },
        });
        state = passChain(state, outsider);
        expect(state.players[outsider].cards.trash).toContain(flight);
        for (let s = 0; s < count; s++) {
          expect(state).toMatchObject({ phase: "showdown", focus: s });
          expect(state.battlefields[0].controller).toBeNull();
          state = passFreeForAllShowdownFocus(state, s);
        }
        expect(state.phase).toBe("playing");
        expect(state.battlefields[0].controller).toBe(ids.length === 1 ? null : 0);
        expect(state.players[0].points).toBe(ids.length === 1 ? 0 : 1);
      }
    });
  }

  it.each([3, 4])(
    "%i seats all receive showdown focus before a sole contender conquers",
    (count) => {
      const initial = keepAll(createFreeForAll(decks(count), 417, 1));
      const contender = count - 1;
      let state: FreeForAllState = startFreeForAllNoncombatShowdown(initial, 0, contender);
      for (let step = 0; step < count; step++) {
        const focus = (contender + step) % count;
        expect(state).toMatchObject({ phase: "showdown", focus, seat: 1 });
        expect(state.battlefields[0].controller).toBeNull();
        expect(state.players.every((p) => p.points === 0)).toBe(true);
        expect(() => passFreeForAllShowdownFocus(state, (focus + 1) % count)).toThrow("focus");
        expect(() => endFreeForAllTurn(state, 1)).toThrow();
        expect(() => resolveFreeForAllControl(state, 0, contender)).toThrow();
        state = passFreeForAllShowdownFocus(state, focus);
      }
      expect(state).toMatchObject({ phase: "playing", seat: 1 });
      expect(state.battlefields[0].controller).toBe(contender);
      expect(state.players.map((p) => p.points)).toEqual(
        initial.players.map((_, i) => Number(i === contender)),
      );
      expect(() => startFreeForAllNoncombatShowdown(state, 0, 1)).toThrow("uncontrolled");
    },
  );

  it.each([
    [3, 0],
    [3, 1],
    [3, 2],
    [4, 0],
    [4, 1],
    [4, 2],
    [4, 3],
  ])(
    "%i seats with seat %i first use the official battlefield, mulligan, channel and draw order",
    (count, first) => {
      const lists = decks(count);
      const opening = createFreeForAll(lists, 417, first);
      const order = Array.from({ length: count }, (_, i) => (first + i) % count);
      expect(opening.turnOrder).toEqual(order);
      expect(opening.battlefields.map((field) => field.owner)).toEqual(
        count === 3 ? order : order.slice(1),
      );
      for (const field of opening.battlefields)
        expect(lists[field.owner].battlefields).toContain(field.cardId);
      let state = opening;
      for (const seat of order) {
        expect(state).toMatchObject({ phase: "mulligan", seat });
        expect(state.players.every((p) => p.cards.hand.length === 4 && !p.runes.ready.length)).toBe(
          true,
        );
        expect(() => mulliganFreeForAllHand(state, (seat + 1) % count, [])).toThrow(
          "Not this seat",
        );
        expect(() => endFreeForAllTurn(state, seat)).toThrow("active seat");
        state = mulliganFreeForAllHand(state, seat, []);
      }
      for (let i = 0; i < count * 2; i++) {
        const seat = order[i % count];
        expect(active(state).seat).toBe(seat);
        const player = state.players[seat];
        expect(player.cards.hand.length).toBe(4 + Number(seat !== first) + Math.floor(i / count));
        expect(player.runes.ready.length).toBe(
          (seat === order[count - 1] ? 3 : 2) + 2 * Math.floor(i / count),
        );
        expect([...player.cards.hand, ...player.cards.deck].sort()).toEqual(
          [...lists[seat].main].sort(),
        );
        expect([...player.runes.ready, ...player.runes.deck].sort()).toEqual(
          [...lists[seat].runes].sort(),
        );
        expect(() => endFreeForAllTurn(state, (seat + 1) % count)).toThrow("active seat");
        state = endFreeForAllTurn(state, seat);
      }
    },
  );

  it("each free-for-all seat contributes its own registered field and keeps its own main and rune decks", () => {
    const lists = decks(4);
    lists[1] = {
      ...lists[1],
      battlefields: ["ogn-281-298", "ogn-282-298", "ogn-283-298"],
      runes: Array<string>(12).fill("ogn-007-298"),
    };
    lists[2] = {
      ...lists[2],
      battlefields: ["ogn-286-298", "ogn-287-298", "ogn-288-298"],
      main: Array<string>(39).fill("ven-097-166"),
    };
    const before = structuredClone(lists);
    const game = keepAll(createFreeForAll(lists, 42, 3));
    expect(game.battlefields.map((field) => field.owner)).toEqual([0, 1, 2]);
    for (const field of game.battlefields)
      expect(lists[field.owner].battlefields).toContain(field.cardId);
    for (const [index, p] of game.players.entries()) {
      expect(p.legend).toBe(lists[index].legend);
      expect(p.champion).toBe(lists[index].champion);
      expect([...p.cards.hand, ...p.cards.deck].sort()).toEqual([...lists[index].main].sort());
      expect([...p.runes.ready, ...p.runes.deck].sort()).toEqual([...lists[index].runes].sort());
    }
    expect(lists).toEqual(before);
  });

  it("a Skirmish hold can win at eight without restricting the other seats' separate scores", () => {
    let state: FreeForAllState = keepAll(createFreeForAll(decks(3), 7, 0));
    for (let n = 0; n < 7; n++) {
      if (n && n % 3 === 0) state = pass(state);
      state = resolveFreeForAllControl(state, n % 3, 0);
      if (n !== 6) state = resolveFreeForAllControl(state, n % 3, null);
    }
    expect(state.players.map((p) => p.points)).toEqual([7, 0, 0]);
    state = resolveFreeForAllControl(state, 1, 2);
    expect(state.players.map((p) => p.points)).toEqual([7, 0, 1]);
    const final = pass(state);
    expect(final).toMatchObject({ phase: "finished", winner: 0 });
    expect(final.players.map((p) => p.points)).toEqual([8, 0, 1]);
    expect(() => resolveFreeForAllControl(final, 0, null)).toThrow("not open");
  });

  it("each registered field can be selected and opposing seats may contribute the same printing", () => {
    const lists = decks(4);
    const seen = new Set<string>(),
      firstSeats = new Set<number>();
    let mirror = false;
    for (let seed = 1; seed <= 40; seed++) {
      const state = createFreeForAll(lists, seed * 7919);
      expect(state).toEqual(createFreeForAll(lists, seed * 7919));
      firstSeats.add(state.firstPlayer);
      const ids = state.battlefields.map((field) => field.cardId);
      ids.forEach((id) => seen.add(id));
      if (new Set(ids).size !== 3) mirror = true;
    }
    expect(firstSeats.size).toBe(4);
    expect(seen).toEqual(new Set(fields));
    expect(mirror).toBe(true);
    expect(() => createFreeForAll(decks(2), 7)).toThrow("three seats");
    expect(() => createFreeForAll(decks(3), 7, 3)).toThrow("first seat");
    lists[2].battlefields = [fields[0], fields[0], fields[1]];
    expect(() => createFreeForAll(lists, 1)).toThrow(
      "Seat 2: Battlefields must have different names",
    );
  });

  it("each free-for-all seat replaces zero to two physical copies before recycling them", () => {
    let state = createFreeForAll(decks(4), 177, 2);
    for (const [i, seat] of state.turnOrder.entries()) {
      const old = state.players[seat].cards;
      expect(() => mulliganFreeForAllHand(state, seat, [1, 1])).toThrow("two distinct");
      expect(() => mulliganFreeForAllHand(state, seat, [0, 1, 2])).toThrow("two distinct");
      const slots = i === 0 ? [1, 3] : i === 1 ? [2] : [];
      const after = mulliganFreeForAllHand(state, seat, slots);
      expect(after.players[seat].cards.hand).toEqual([
        ...old.hand.filter((_, index) => !slots.includes(index)),
        ...old.deck.slice(0, slots.length),
      ]);
      if (slots.length)
        expect(after.players[seat].cards.deck.slice(-slots.length).sort()).toEqual(
          slots.map((index) => old.hand[index]).sort(),
        );
      expect(mulliganFreeForAllHand(JSON.parse(JSON.stringify(state)), seat, slots)).toEqual(after);
      state = after;
    }
  });

  function warAt(points: number, hold: boolean) {
    let state: FreeForAllState = keepAll(createFreeForAll(decks(4), 61, 0));
    for (let n = 0; n < points; n++) {
      if (n === 3) state = pass(state);
      const field = n % 3;
      state = resolveFreeForAllControl(state, field, 0);
      if (!(hold && n === 3)) state = resolveFreeForAllControl(state, field, null);
    }
    expect(state.players[0].points).toBe(points);
    while (active(state).seat !== 0) state = pass(state);
    return active(state);
  }

  it.each([5, 6])(
    "the FAQ's War conquest from %i points wins on the third battlefield",
    (start) => {
      let state: FreeForAllState = warAt(start, false);
      const hand = state.players[0].cards.hand;
      const deck = state.players[0].cards.deck;
      state = resolveFreeForAllControl(state, 0, 0);
      expect(state.players[0].points).toBe(start + 1);
      state = resolveFreeForAllControl(state, 1, 0);
      expect(state.players[0].points).toBe(7);
      expect(state.players[0].cards.hand).toEqual(start === 5 ? hand : [...hand, deck[0]]);
      state = resolveFreeForAllControl(state, 2, 0);
      expect(state).toMatchObject({ phase: "finished", winner: 0 });
      expect(state.players.map((p) => p.points)).toEqual([8, 0, 0, 0]);
    },
  );
  it("the FAQ's War hold from five followed by two conquests wins at eight", () => {
    const held = warAt(5, true);
    expect(held.players[0]).toMatchObject({ points: 6, scored: [0] });
    const seven = resolveFreeForAllControl(held, 1, 0);
    expect(seven.players[0].points).toBe(7);
    expect(resolveFreeForAllControl(seven, 2, 0)).toMatchObject({ phase: "finished", winner: 0 });
  });

  it("burnout awards only the selected opponent a point and resumes a single turn draw", () => {
    const state = keepAll(createFreeForAll(decks(4), 1, 0));
    const player = state.players[1];
    const depleted = {
      ...state,
      players: state.players.map((p, i) =>
        i === 1 ? { ...p, cards: { ...p.cards, trash: p.cards.deck, deck: [] } } : p,
      ),
    };
    const waiting = endFreeForAllTurn(depleted, 0);
    expect(waiting.phase).toBe("burnout");
    expect(() => chooseFreeForAllBurnoutOpponent(waiting, 2, 3)).toThrow("No burnout");
    expect(() => chooseFreeForAllBurnoutOpponent(waiting, 1, 1)).toThrow("opponent");
    const next = chooseFreeForAllBurnoutOpponent(waiting, 1, 3);
    expect(active(next).seat).toBe(1);
    expect(next.players.map((p) => p.points)).toEqual([0, 0, 0, 1]);
    expect(next.players[1].cards.hand.length).toBe(player.cards.hand.length + 1);
    expect(next.players[1].runes.ready.length).toBe(2);
  });
});
