import type { RiftboundTestEngine, TestCardRef } from "./test-engine.ts";
import { findSuggestedAction } from "./test-actions.ts";
import type {
  AbilityId,
  Action,
  CardInstance,
  Location,
  PlayerId,
  PlayerState,
  Zone,
} from "./types.ts";

type Command<T extends Action["type"]> = Extract<Action, { type: T }>;
type Payload<T> = T extends Action ? Omit<T, "type"> : never;
export type PlayOptions = Omit<Command<"play">, "type" | "card">;
export type ActivateOptions = Omit<Command<"activate">, "type" | "card" | "ability">;
export type MoveOptions = Omit<Command<"move">, "type" | "cards" | "destination">;
export type HideOptions = Omit<Command<"hide">, "type" | "card" | "location">;
export type ChooseTargetsOptions = Omit<Command<"chooseTargets">, "type" | "targets">;

/** Player-scoped commands. No automatic funding, priority changes, or effect choices. */
export class RiftboundTestPlayer {
  constructor(
    private readonly game: RiftboundTestEngine,
    readonly player: PlayerId,
  ) {}

  get state(): PlayerState {
    return this.game.playerState(this.player);
  }
  id(ref: TestCardRef, zone?: Zone): string {
    return this.game.resolveCard(this.player, ref, zone ? [zone] : undefined);
  }
  card(ref: TestCardRef, zone?: Zone): CardInstance {
    return this.game.card(this.id(ref, zone));
  }
  might(ref: TestCardRef, zone: Zone = "board"): number {
    return this.game.might(this.id(ref, zone));
  }
  act(action: Action): this {
    this.game.act(this.player, action);
    return this;
  }
  expectFailure(action: Action, expectedError?: string | RegExp) {
    return this.game.expectFailure(this.player, action, expectedError);
  }
  findSuggestedAction<T extends Action>(predicate: (action: Action) => action is T): T | undefined;
  findSuggestedAction(predicate: (action: Action) => unknown): Action | undefined;
  findSuggestedAction(predicate: (action: Action) => unknown): Action | undefined {
    return findSuggestedAction(this.game.state, this.player, predicate);
  }
  hasSuggestedAction(predicate: (action: Action) => unknown): boolean {
    return this.findSuggestedAction(predicate) !== undefined;
  }
  play(card: TestCardRef, options: PlayOptions = {}): this {
    return this.act({
      ...options,
      type: "play",
      card: this.game.resolveCard(this.player, card, [
        "hand",
        "champion",
        "hidden",
        "trash",
        "banished",
        "chain",
      ]),
    });
  }
  activate(card: TestCardRef, ability: AbilityId, options: ActivateOptions = {}): this {
    const id = typeof card === "string" ? card : card.id;
    return this.act({
      ...options,
      type: "activate",
      card: id.startsWith("battlefield:")
        ? id
        : this.game.resolveCard(this.player, card, ["board", "legend"]),
      ability,
    });
  }
  move(cards: readonly TestCardRef[], destination: Location, options: MoveOptions = {}): this {
    return this.act({
      ...options,
      type: "move",
      cards: cards.map((card) => this.id(card, "board")),
      destination,
    });
  }
  hide(card: TestCardRef, location: Location, options: HideOptions = {}): this {
    return this.act({ ...options, type: "hide", card: this.id(card, "hand"), location });
  }
  rune(card: TestCardRef, mode: "energy" | "power"): this {
    return this.act({ type: "rune", card: this.id(card, "board"), mode });
  }
  energy(count: number): this {
    this.game.energy(this.player, count);
    return this;
  }
  power(card: string, count = 1): this {
    this.game.power(this.player, card, count);
    return this;
  }
  chooseTargets(targets: string[][], options: ChooseTargetsOptions = {}): this {
    return this.act({ ...options, type: "chooseTargets", targets });
  }
  chooseCards(cards: string[], options: Omit<Command<"chooseCards">, "type" | "cards"> = {}): this {
    return this.act({ ...options, type: "chooseCards", cards });
  }
  orderTriggers(ids: string[]): this {
    return this.act({ type: "orderTriggers", ids });
  }
  assignDamage(order: string[]): this {
    return this.act({ type: "assignDamage", order });
  }
  assignSplitDamage(allocations: Record<string, number>): this {
    return this.act({ type: "assignSplitDamage", allocations });
  }
  chooseLocation(location: Location): this {
    return this.act({ type: "chooseLocation", location });
  }
  chooseOption(option: number): this {
    return this.act({ type: "chooseOption", option });
  }
  payPower(amount: number, options: Omit<Command<"payPower">, "type" | "amount"> = {}): this {
    return this.act({ ...options, type: "payPower", amount });
  }
  payEnergy(amount: number, options: Omit<Command<"payEnergy">, "type" | "amount"> = {}): this {
    return this.act({ ...options, type: "payEnergy", amount });
  }
  payEffect(pay: boolean, options: Omit<Command<"payEffect">, "type" | "pay"> = {}): this {
    return this.act({ ...options, type: "payEffect", pay });
  }
  payEquip(payment: Payload<Command<"payEquip">>): this {
    return this.act({ ...payment, type: "payEquip" });
  }
  payDeathReplacement(
    pay: boolean,
    options: Omit<Command<"payDeathReplacement">, "type" | "pay"> = {},
  ): this {
    return this.act({ ...options, type: "payDeathReplacement", pay });
  }
  chooseDamageReplacement(replacement: string): this {
    return this.act({ type: "chooseDamageReplacement", replacement });
  }
  chooseDeathReplacement(unit: string, replacement: string): this {
    return this.act({ type: "chooseDeathReplacement", unit, replacement });
  }
  keepChoices(): this {
    return this.act({ type: "keepChoices" });
  }
  remakeChoices(
    targets: string[][],
    options: Omit<Command<"remakeChoices">, "type" | "targets"> = {},
  ): this {
    return this.act({ ...options, type: "remakeChoices", targets });
  }
  inspectReplacement(card: string, decision: Command<"inspectReplacement">["decision"]): this {
    return this.act({ type: "inspectReplacement", card, decision });
  }
  chooseTargetSubset(targets: string[][]): this {
    return this.act({ type: "chooseTargetSubset", targets });
  }
  pass(): this {
    return this.act({ type: "pass" });
  }
  endTurn(): this {
    return this.act({ type: "endTurn" });
  }
  cancelPlay(): this {
    return this.act({ type: "cancelPlay" });
  }
  concede(): this {
    return this.act({ type: "concede" });
  }
}
