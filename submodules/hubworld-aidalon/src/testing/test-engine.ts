import { implementedCard, implementedCards } from "../cards/implemented";
import { cards } from "../catalog";
import { createGame } from "../flow";
import { applyMove, getAutomaticPass } from "../game";
import type { Card, CardDefinition, CardView, District, GameState, Move, Seat } from "../types";
import { projectGame } from "../view";

type CardRef = string | CardDefinition;
type PlayableCard = CardRef | CardView;
type SlotFixture = { card: CardRef; forged?: boolean; exhausted?: boolean; tokens?: number };
interface PlayerFixture {
  seeker?: CardRef;
  council?: readonly CardRef[];
  network?: readonly CardRef[];
  archives?: readonly CardRef[];
  scrap?: readonly CardRef[];
  seekerExhausted?: boolean;
  /** Agents secured from the opposing deck. */
  score?: readonly CardRef[];
  grid?: Record<number, SlotFixture>;
  actions?: number;
  actionsTaken?: number;
  shards?: number;
  heat?: number;
}

function definition(ref: CardRef): CardDefinition {
  const key = typeof ref === "string" ? ref : ref.id;
  const found = implementedCard(key) ?? implementedCards().find((card) => card.name === key);
  if (!found) throw new Error(`Unknown Hubworld card: ${key}`);
  return found;
}

export class HubworldTestEngine {
  readonly playerOne = new HubworldTestPlayer(this, 0);
  readonly playerTwo = new HubworldTestPlayer(this, 1);
  private constructor(private state: GameState) {}

  /** Start a full match, including both opening Council choices. */
  static start(options: Parameters<typeof createGame>[0] = {}) {
    return new HubworldTestEngine(createGame({ seed: 1, firstPlayer: 0, ...options }));
  }

  /** Arrange a position after setup. Listed zones replace the corresponding opening zones. */
  static create(
    one: PlayerFixture = {},
    two: PlayerFixture = {},
    options: { firstPlayer?: Seat; phase?: "instant" | "action"; seed?: number } = {},
  ) {
    const first = options.firstPlayer ?? 0;
    const seekers = [definition(one.seeker ?? "PRC-001"), definition(two.seeker ?? "PRC-003")];
    if (seekers.some((s) => s.type !== "seeker")) throw new Error("Expected a seeker");
    let state = createGame({
      seed: options.seed ?? 1,
      firstPlayer: first,
      decks: [cards[seekers[0].id]?.id ?? "PRC-001", cards[seekers[1].id]?.id ?? "PRC-003"],
    });
    for (let i = 0; i < 2; i++) state = applyMove(state, state.actor, "mulliganConfirm");
    for (const seat of [0, 1] as const) {
      const fixture = seat === 0 ? one : two;
      const player = state.players[seat];
      player.seeker.def = seekers[seat].id;
      player.seeker.exhausted = fixture.seekerExhausted ?? false;
      player.name = seekers[seat].name;
      if (!cards[player.seeker.def]) state.cardPool = "registered";
      const fixtureId = (ref: CardRef) => {
        const { id } = definition(ref);
        if (!cards[id]) state.cardPool = "registered";
        return id;
      };
      let serial = 0;
      const make = (ref: CardRef): Card => ({
        def: fixtureId(ref),
        id: `fixture-${seat}-${serial++}`,
        forged: false,
        exhausted: false,
        tokens: 0,
      });
      for (const zone of ["network", "council", "archives", "scrap", "score"] as const) {
        const entries = fixture[zone];
        if (entries) player[zone] = entries.map(make);
      }
      for (const [key, entry] of Object.entries(fixture.grid ?? {})) {
        const slot = Number(key);
        if (!Number.isInteger(slot) || slot < 0 || slot > 8)
          throw new Error(`Invalid grid slot: ${key}`);
        const { card, ...flags } = entry;
        player.grid[slot] = { ...make(card), ...flags };
      }
      for (const key of ["actions", "actionsTaken", "heat", "shards"] as const) {
        if (fixture[key] !== undefined) player[key] = fixture[key];
      }
    }
    const game = new HubworldTestEngine(state);
    if (options.phase !== "instant") game.passWindow();
    return game;
  }

  /** Only the optional before/after windows around the declared card ability. */
  declineAbilityReactions() {
    while (
      !this.state.ability &&
      this.state.winner === null &&
      (this.state.event?.type === "trigger" || this.state.event?.type === "discovered")
    )
      this.passWindow();
    return this;
  }

  get automaticPass() {
    return getAutomaticPass(this.state);
  }

  view(seat: Seat) {
    return projectGame(this.state, seat);
  }

  play(seat: Seat, id: string) {
    this.state = applyMove(this.state, seat, id);
  }

  /** Both seats decline the current window. Stop even if a second window opens immediately. */
  passWindow() {
    const reaction = this.state.reactions.at(-1);
    if (
      this.state.ability ||
      (!reaction && this.state.phase !== "instant") ||
      this.state.winner !== null
    )
      throw new Error("Expected an instant or reaction window");
    const passes = reaction?.passes ?? this.state.passes;
    for (let i = passes; i < 2; i++)
      this.play(this.state.actor, reaction ? "passReaction" : "pass");
    return this;
  }
}

export class HubworldTestPlayer {
  constructor(
    private game: HubworldTestEngine,
    readonly seat: Seat,
  ) {}
  get view() {
    return this.game.view(this.seat);
  }
  get board() {
    return this.view.players[this.seat];
  }

  /** Send an exact public move, including a card-specific effect option. */
  choose(moveId: string) {
    this.game.play(this.seat, moveId);
    return this;
  }

  private perform(
    kind: string,
    fields: Pick<Move, "from" | "slot" | "district"> = {},
    ref?: PlayableCard,
  ) {
    const view = this.view;
    const player = view.players[this.seat];
    let ids: string[] | undefined;
    if (ref !== undefined) {
      if (typeof ref === "object" && "definition" in ref) ids = [ref.id];
      else {
        const cardId = definition(ref).id;
        ids = [
          player.seeker,
          ...player.grid,
          ...player.council,
          ...player.archives,
          ...player.scrap,
        ].flatMap((card) => (card?.definition?.id === cardId ? [card.id] : []));
      }
    }
    const matches = view.moves.filter(
      (move) =>
        move.kind === kind &&
        (fields.from === undefined || move.from === fields.from) &&
        (fields.slot === undefined || move.slot === fields.slot) &&
        (fields.district === undefined || move.district === fields.district) &&
        (!ids || (move.cardId !== undefined && ids.includes(move.cardId))),
    );
    if (matches.length !== 1) {
      const reason = matches.length ? "Ambiguous" : "Unavailable";
      throw new Error(
        `${reason} ${kind} for player ${this.seat + 1} during ${view.phase}. Choices: ${view.moves.map((m) => m.label).join(", ")}`,
      );
    }
    return this.choose(matches[0].id);
  }

  stage(card: PlayableCard, slot: number) {
    return this.perform("stage", { slot }, card);
  }
  rush(card: PlayableCard, slot: number) {
    return this.perform("rush", { slot }, card);
  }
  shift(from: number, slot: number) {
    return this.perform("shift", { from, slot });
  }
  forge(card: PlayableCard) {
    return this.perform("forge", {}, card);
  }
  collect(card: PlayableCard) {
    return this.perform("collect", {}, card);
  }
  /** Resolve the printed trigger with both players declining cancellation or a repeat.
   * To test responses, use choose("trigger") and pass or react with each seat. */
  triggerUnopposed() {
    this.choose("trigger");
    this.game.declineAbilityReactions();
    return this;
  }
  use(card: PlayableCard) {
    return this.perform("ability", {}, card);
  }
  delve(district: District) {
    return this.perform("delve", { district });
  }
  chooseCard(card: PlayableCard) {
    return this.perform("effect", {}, card);
  }
  chooseSlot(slot: number) {
    return this.perform("effect", { slot });
  }
  keepOpeningHand() {
    return this.perform("mulliganConfirm");
  }
  gainShard() {
    return this.perform("gain");
  }
  draw() {
    return this.perform("draw");
  }
  pass() {
    return this.perform(this.view.phase === "reaction" ? "passReaction" : "pass");
  }
}
