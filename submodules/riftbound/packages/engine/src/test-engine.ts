import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type {
  Action,
  ActionResult,
  Battlefield,
  CardInstance,
  GameState,
  Location,
  PlayerId,
  PlayerState,
  Prompt,
  Zone,
} from "./types.ts";
import { activatedAbilities } from "./abilities.ts";
import { applyAction } from "./reducer.ts";
import { createInstance } from "./setup.ts";
import { base, might } from "./queries.ts";
import { relocate } from "./runtime.ts";
import { RiftboundTestPlayer } from "./test-player.ts";

export type TestCardRef = string | { readonly id: string };
export interface SettleOptions {
  /** Explicit test policy: finalize simultaneous triggers in their listed order. */
  triggerOrder?: "listed";
  /** Also pass through showdown windows, stopping before any player choice. */
  showdown?: boolean;
  maxActions?: number;
}
export type SettleResult =
  | { reason: "idle" }
  | { reason: "prompt"; prompt: Prompt }
  | { reason: "winner"; winner: PlayerId };
export interface FixtureCard {
  owner?: PlayerId;
  cardId: TestCardRef;
  ready?: boolean;
  damage?: number;
  buff?: number;
  location?: Location;
}
export interface PlayerFixture {
  turns?: number;
  sideboard?: readonly string[];
  collection?: readonly string[];
  additionalLegends?: readonly TestCardRef[];
  hand?: readonly TestCardRef[];
  deck?: readonly TestCardRef[];
  runeDeck?: readonly TestCardRef[];
  board?: readonly FixtureCard[];
  trash?: readonly TestCardRef[];
  legend?: TestCardRef;
  champion?: TestCardRef;
  points?: number;
  xp?: number;
}
/** Arrange state only here; all test behavior runs through the public command reducer. */
export class RiftboundTestEngine {
  private current: GameState;
  readonly playerOne = new RiftboundTestPlayer(this, "p1");
  readonly playerTwo = new RiftboundTestPlayer(this, "p2");
  constructor(
    players: Partial<Record<PlayerId, PlayerFixture>> = {},
    fields: readonly TestCardRef[] = ["ogn-294-298", "ogn-297-298"],
  ) {
    this.current = {
      schemaVersion: 1,
      rulesVersion: "2026-10-09",
      rng: 42,
      nextId: 1,
      cards: {},
      players: { p1: this.empty(), p2: this.empty() },
      battlefields: fields.map<Battlefield>((card, i) => ({
        id: `battlefield:${i}`,
        cardId: typeof card === "string" ? card : card.id,
        owner: i === 0 ? "p1" : "p2",
      })),
      firstPlayer: "p1",
      turnPlayer: "p1",
      turn: 1,
      phase: "main",
      mulligans: ["p1", "p2"],
      priority: "p1",
      chain: [],
      passes: 0,
      triggers: [],
      orderedTriggers: [],
      tasks: [],
      events: [],
      moveLog: [],
    };
    for (const player of ["p1", "p2"] as const) {
      const fixture = players[player] ?? {};
      this.current.players[player].additionalLegends = (fixture.additionalLegends ?? []).map(
        (card) => (typeof card === "string" ? card : card.id),
      );
      this.current.players[player].turns = fixture.turns ?? 1;
      if (fixture.collection) this.current.players[player].collection = [...fixture.collection];
      this.current.players[player].sideboard = [...(fixture.sideboard ?? [])];
      this.current.players[player].points = fixture.points ?? 0;
      this.current.players[player].xp = fixture.xp ?? 0;
      for (const zone of ["hand", "deck", "runeDeck", "trash"] as const) {
        const ids = fixture[zone] ?? (zone === "deck" ? Array<string>(20).fill("ogn-219-298") : []);
        for (const cardId of ids) this.add(cardId, player, zone);
      }
      for (const card of fixture.board ?? []) {
        const instance = this.add(card.cardId, player, "board", card.location ?? base(player));
        instance.owner = card.owner ?? player;
        instance.ready = card.ready ?? true;
        instance.damage = card.damage ?? 0;
        instance.buff = card.buff ?? 0;
      }
      if (fixture.legend) this.add(fixture.legend, player, "legend");
      if (fixture.champion)
        this.current.players[player].chosenChampion = this.add(
          fixture.champion,
          player,
          "champion",
        ).id;
    }
    for (const field of this.current.battlefields) {
      const present = Object.values(this.current.cards).filter(
        (card) => card.location === field.id && getGameplayCard(card.cardId).kind === "unit",
      );
      if (present.length) {
        if (present.some((card) => card.controller !== present[0].controller))
          throw new Error("Fixture may not start with an unresolved combat");
        field.controller = present[0].controller;
      }
    }
  }
  private empty(): GameState["players"]["p1"] {
    return {
      deck: [],
      runeDeck: [],
      hand: [],
      trash: [],
      points: 0,
      turns: 1,
      played: 0,
      finalized: 0,
      scored: [],
      energy: 0,
      spellEnergy: 0,
      power: {},
      enterReady: false,
    };
  }
  private add(ref: TestCardRef, player: PlayerId, zone: Zone, location?: Location): CardInstance {
    const cardId = typeof ref === "string" ? ref : ref.id;
    if (!getGameplayCard(cardId).behavior) throw new Error(`Unsupported fixture card ${cardId}`);
    const card = createInstance(this.current, cardId, player, "banished");
    relocate(this.current, card, zone, location);
    return card;
  }
  get state(): GameState {
    return structuredClone(this.current);
  }
  asPlayer(player: PlayerId): RiftboundTestPlayer {
    return player === "p1" ? this.playerOne : this.playerTwo;
  }
  playerState(player: PlayerId): PlayerState {
    return structuredClone(this.current.players[player]);
  }
  card(id: string): CardInstance {
    const card = this.current.cards[id];
    if (!card) throw new Error(`Missing card instance ${id}`);
    return structuredClone(card);
  }
  might(id: string): number {
    const card = this.current.cards[id];
    if (!card) throw new Error(`Missing card instance ${id}`);
    return might(this.current, card);
  }
  /** Resolve definitions only when unambiguous; instance IDs retain their exact identity. */
  resolveCard(player: PlayerId, ref: TestCardRef, zones?: readonly Zone[]): string {
    const id = typeof ref === "string" ? ref : ref.id;
    if (this.current.cards[id]) return id;
    const matches = this.ids(player, id).filter(
      (candidate) => !zones || zones.includes(this.current.cards[candidate].zone),
    );
    if (matches.length === 1) return matches[0];
    const context = `${player}${zones ? ` in ${zones.join("/")}` : ""}`;
    if (!matches.length) throw new Error(`Missing ${id} for ${context}`);
    throw new Error(`Ambiguous ${id} for ${context}: ${matches.join(", ")}. Use an instance ID.`);
  }
  ids(player: PlayerId, cardId: string, zone?: Zone): string[] {
    return Object.values(this.current.cards)
      .filter(
        (card) =>
          card.controller === player && card.cardId === cardId && (!zone || card.zone === zone),
      )
      .map((card) => card.id);
  }
  id(player: PlayerId, cardId: string, zone?: Zone): string {
    const ids = this.ids(player, cardId, zone);
    const id = zone
      ? ids[0]
      : (ids.find((id) => !["deck", "runeDeck"].includes(this.current.cards[id].zone)) ?? ids[0]);
    if (!id) throw new Error(`Missing ${cardId}`);
    return id;
  }
  abilityId(card: string, keyword: "empower" | "equip") {
    const ability = activatedAbilities(this.current, this.current.cards[card]).find(
      (option) => option.ability.keyword === keyword,
    );
    if (!ability) throw new Error(`Missing ${keyword} ability on ${card}`);
    return ability.id;
  }
  act(player: PlayerId, action: Action): void {
    const result = applyAction(this.current, player, action);
    if (!result.ok)
      throw new Error(
        `${player} ${JSON.stringify(action)} failed: ${result.error}; ${this.context()}`,
      );
    this.current = result.state;
  }
  /** Probe the reducer without committing, including when the action succeeds. */
  attempt(player: PlayerId, action: Action): ActionResult {
    const result = applyAction(this.current, player, action);
    return { ...result, state: structuredClone(result.state) };
  }
  /** Check both rejection and atomicity, including the reducer's returned state. */
  expectFailure(
    player: PlayerId,
    action: Action,
    expectedError?: string | RegExp,
  ): Extract<ActionResult, { ok: false }> {
    const before = JSON.stringify(this.current);
    const result = this.attempt(player, action);
    if (result.ok)
      throw new Error(`Expected ${player} ${JSON.stringify(action)} to fail, but it succeeded`);
    if (JSON.stringify(result.state) !== before || JSON.stringify(this.current) !== before)
      throw new Error(`Rejected ${player} ${action.type} changed the game state`);
    if (
      expectedError !== undefined &&
      (typeof expectedError === "string"
        ? result.error !== expectedError
        : !new RegExp(expectedError).test(result.error))
    )
      throw new Error(`Expected error ${expectedError}, received: ${result.error}`);
    return result;
  }
  pass(): void {
    this.act(this.current.priority, { type: "pass" });
  }
  resolveChain(): void {
    this.settle();
  }
  /** Pass until a choice. Listed trigger order is opt-in; other choices always stop. */
  settle(options: SettleOptions = {}): SettleResult {
    const limit = options.maxActions ?? 1000;
    if (!Number.isSafeInteger(limit) || limit < 0)
      throw new Error("maxActions must be a nonnegative safe integer");
    for (let actions = 0; ; actions++) {
      if (this.current.winner) return { reason: "winner", winner: this.current.winner };
      const prompt = this.current.prompt;
      const orderListed = prompt?.type === "orderTriggers" && options.triggerOrder === "listed";
      if (prompt && !orderListed) return { reason: "prompt", prompt: structuredClone(prompt) };
      if (!prompt && !this.current.chain.length && !(options.showdown && this.current.showdown))
        return { reason: "idle" };
      if (actions >= limit)
        throw new Error(`Game did not settle after ${limit} actions; ${this.context()}`);
      if (prompt?.type === "orderTriggers" && orderListed)
        this.act(prompt.player, { type: "orderTriggers", ids: prompt.ids });
      else this.pass();
    }
  }
  private context(): string {
    return `turn=${this.current.turn} phase=${this.current.phase} priority=${this.current.priority} chain=${this.current.chain.length} prompt=${this.current.prompt?.type ?? "none"} showdown=${this.current.showdown ? "yes" : "no"}`;
  }
  energy(player: PlayerId, count: number): void {
    this.validateResourceCount(count);
    const runes = Object.values(this.current.cards).filter(
      (card) =>
        card.controller === player &&
        card.zone === "board" &&
        card.ready &&
        getGameplayCard(card.cardId).kind === "rune",
    );
    if (runes.length < count) throw new Error("Fixture needs more ready runes");
    for (const card of runes.slice(0, count))
      this.act(player, { type: "rune", card: card.id, mode: "energy" });
  }
  power(player: PlayerId, cardId: string, count = 1): void {
    this.validateResourceCount(count);
    if (this.ids(player, cardId, "board").length < count)
      throw new Error(`Fixture needs ${count} ${cardId} runes on the board for ${player}`);
    for (let i = 0; i < count; i++)
      this.act(player, { type: "rune", card: this.id(player, cardId, "board"), mode: "power" });
  }
  private validateResourceCount(count: number): void {
    if (!Number.isSafeInteger(count) || count < 0)
      throw new Error("Resource count must be a nonnegative safe integer");
  }
}
