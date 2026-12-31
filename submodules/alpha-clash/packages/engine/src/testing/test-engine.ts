import { titan, warden } from "@tcg/alpha-clash-cards";
import type { AcAttachOption, AcCardDefinition, AcColor } from "@tcg/alpha-clash-types";
import {
  applyCommand,
  createInitialState,
  effectiveAttack,
  effectiveDefense,
  type AcCommand,
  type MatchState,
  type PlayerId,
  type RuntimeCard,
} from "../index.ts";
import { opponentOf } from "../types.ts";
import { definitionIdOf, isRuntimeCard, type CardRef } from "./card-ref.ts";
import { HUNTERS_DECK, STORM_DECK } from "./decks.ts";
import {
  createFixtureState,
  P1,
  P2,
  stackHand,
  type AcTestFixture,
  type SpecMatchOptions,
} from "./test-fixtures.ts";

export { P1, P2 };

function describeCommand(command: AcCommand): string {
  return `${command.type}${"cardId" in command ? `(${command.cardId})` : ""}`;
}

function idsOf(deck: readonly AcCardDefinition[]): string[] {
  return deck.map((definition) => definition.id);
}

function zoneOfInstances(found: readonly RuntimeCard[], label: string): RuntimeCard["zone"] {
  if (found.length === 0) throw new Error(`No ${label}`);
  const zones = new Set(found.map((card) => card.zone));
  if (zones.size !== 1) {
    throw new Error(
      `${label} exists in multiple zones (${[...zones].join(", ")}); pass a runtime instance or use at()`,
    );
  }
  return found[0].zone;
}

/**
 * Create an unstarted match from real official-card decks. Both decks are
 * validated as legal constructed decks unless `validateDeck` is false.
 */
export function specState(options: SpecMatchOptions = {}): MatchState {
  const state = createInitialState({
    id: options.id ?? "spec-match",
    seed: options.seed ?? 11,
    validateDeck: options.validateDeck,
    players: {
      "player-one": {
        name: "Alice",
        deck: {
          contenderId: (options.p1?.contender ?? titan).id,
          deckIds: idsOf(options.p1?.deck ?? HUNTERS_DECK),
        },
      },
      "player-two": {
        name: "Bob",
        deck: {
          contenderId: (options.p2?.contender ?? warden).id,
          deckIds: idsOf(options.p2?.deck ?? STORM_DECK),
        },
      },
    },
  });
  if (options.p1?.hand) stackHand(state, P1, options.p1.hand);
  if (options.p2?.hand) stackHand(state, P2, options.p2.hand);
  return state;
}

/**
 * The specification harness. Every method is either a real player command
 * (via `run`) or a read-only observation; nothing mutates state directly.
 */
export class Spec {
  private currentState: MatchState;
  get state(): MatchState {
    return this.currentState;
  }
  readonly playerOne: AcPlayerDriver;
  readonly playerTwo: AcPlayerDriver;
  /** Deck-list instances this harness already deployed, played, or set. */
  private readonly consumed = new Set<string>();

  constructor(state: MatchState) {
    this.currentState = state;
    this.playerOne = new AcPlayerDriver(this, P1);
    this.playerTwo = new AcPlayerDriver(this, P2);
  }

  static fromFixture(fixture: AcTestFixture = {}): Spec {
    return new Spec(createFixtureState(fixture));
  }

  static fromState(state: MatchState): Spec {
    return new Spec(state);
  }

  asPlayer(playerId: PlayerId): AcPlayerDriver {
    return playerId === P1 ? this.playerOne : this.playerTwo;
  }

  /** Apply a command, failing the test when the engine rejects it. */
  run(command: AcCommand): void {
    const result = applyCommand(this.state, command);
    if (!result.success) {
      throw new Error(`${describeCommand(command)} failed: ${result.error ?? "unknown error"}`);
    }
    this.currentState = result.state;
  }

  /** Explicit deterministic test policy: choose the last collected trigger first. */
  resolveTriggerOrder(): void {
    let guard = 0;
    while (true) {
      const choice = this.state.pendingChoices[0];
      if (choice?.kind !== "modal" || !choice.triggerOrder) return;
      if (++guard > 200) throw new Error("Trigger order exceeded 200 choices");
      const option = choice.options.at(-1);
      if (!option) throw new Error("Trigger order has no option");
      this.run({
        type: "resolveChoice",
        playerId: choice.playerId,
        choiceId: choice.id,
        optionId: option.id,
      });
    }
  }

  /** Explicit test policy: keep the offered top-first order for simultaneous Oblivion moves. */
  resolveOblivionOrder(): void {
    for (let guard = 0; guard < 200; guard++) {
      const choice = this.state.pendingChoices[0];
      if (choice?.kind !== "ordering" || choice.purpose !== "oblivion") return;
      this.run({
        type: "resolveChoice",
        playerId: choice.playerId,
        choiceId: choice.id,
        orderedIds: choice.candidates.map((candidate) => candidate.id),
      });
    }
    throw new Error("Oblivion order exceeded 200 choices");
  }

  /** Explicit test policy: reuse the source's intended target when legal, otherwise choose first. */
  resolveTriggerTargets(): void {
    for (let guard = 0; guard < 200; guard++) {
      const choice = this.state.pendingChoices[0];
      if (choice?.kind !== "target" || !choice.triggerTarget) return;
      const source = this.state.cards[choice.sourceId];
      const preferred =
        choice.triggerTarget.slot === 0 ? source?.boundTargetId : source?.boundHostTargetId;
      const id =
        preferred && choice.candidates.includes(preferred) ? preferred : choice.candidates[0];
      if (!id) throw new Error("Trigger declaration has no target");
      this.run({
        type: "resolveChoice",
        playerId: choice.playerId,
        choiceId: choice.id,
        optionId: id,
      });
    }
    throw new Error("Trigger targets exceeded 200 choices");
  }

  /** Apply a command expected to fail; returns the engine's error message. */
  fail(command: AcCommand): string {
    const result = applyCommand(this.state, command);
    if (result.success) {
      throw new Error(`${describeCommand(command)} unexpectedly succeeded`);
    }
    return result.error ?? "";
  }

  startGame(): void {
    for (const playerId of [this.state.activePlayer, opponentOf(this.state.activePlayer)]) {
      if (this.state.mulliganDeclarations[playerId] === undefined)
        this.run({ type: "declareMulligan", playerId, take: false });
    }
    this.run({ type: "startGame" });
  }

  /**
   * Drive an already-declared clash to the damage step with pass-only moves.
   * Uses the current clash's attacker/defender seats.
   */
  clashToDamage(): void {
    const clash = this.state.clash;
    if (!clash) throw new Error("No clash is in progress");
    const attacker = this.state.cards[clash.attackerId]?.controller;
    const target = this.state.cards[clash.targetId]?.controller;
    if (!attacker || !target) throw new Error("Clash participants are missing");
    // Read current priority instead of alternating seats: Counter and Obstruct
    // both belong to the defender, and callers may start partway through a clash.
    for (let i = 0; i < 8 && this.state.clash; i += 1) {
      if (this.state.pendingChoices.length || this.state.clash.step === "damage") break;
      const current = this.state.clash;
      const seat =
        this.state.responseWindow?.openFor ??
        (current.step === "attackerBuff" ||
        (current.step === "beforeDamage" && !current.attackerPassedBeforeDamage)
          ? attacker
          : target);
      this.asPlayer(seat).pass();
    }
  }

  resolveDivision(division: Record<string, number>): void {
    const choice = this.state.pendingChoices[0];
    if (!choice || choice.kind !== "division") throw new Error("No pending division choice");
    this.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, division });
  }

  resolveDivisionFail(division: Record<string, number>): string {
    const choice = this.state.pendingChoices[0];
    if (!choice || choice.kind !== "division") throw new Error("No pending division choice");
    return this.fail({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      division,
    });
  }

  markConsumed(instanceId: string): void {
    this.consumed.add(instanceId);
  }

  isConsumed(instanceId: string): boolean {
    return this.consumed.has(instanceId);
  }

  instances(ref: CardRef, playerId?: PlayerId): RuntimeCard[] {
    const defId = definitionIdOf(ref);
    return Object.values(this.state.cards).filter(
      (instance) =>
        instance.definitionId === defId &&
        (playerId === undefined || instance.controller === playerId),
    );
  }

  inst(ref: CardRef, playerId?: PlayerId): RuntimeCard {
    const found = this.instances(ref, playerId);
    if (found.length !== 1) {
      throw new Error(
        `Expected exactly one ${definitionIdOf(ref)}${playerId ? ` for ${playerId}` : ""}, found ${found.length}`,
      );
    }
    return found[0];
  }

  zone(ref: CardRef): RuntimeCard["zone"] {
    if (isRuntimeCard(ref)) return this.state.cards[ref.instanceId]?.zone;
    return zoneOfInstances(this.instances(ref), definitionIdOf(ref));
  }

  ready(ref: CardRef): boolean {
    if (isRuntimeCard(ref)) return this.state.cards[ref.instanceId].ready;
    return this.inst(ref).ready;
  }

  atk(ref: CardRef): number {
    const card = isRuntimeCard(ref) ? ref : this.inst(ref);
    return effectiveAttack(this.state, card.instanceId);
  }

  dfn(ref: CardRef): number {
    const card = isRuntimeCard(ref) ? ref : this.inst(ref);
    return effectiveDefense(this.state, card.instanceId);
  }

  faceDown(ref: CardRef): boolean {
    if (isRuntimeCard(ref)) return this.state.cards[ref.instanceId].faceDown;
    return this.inst(ref).faceDown;
  }

  window(): { openFor: PlayerId; kind: string } | null {
    return this.state.responseWindow;
  }
}

export class AcPlayerDriver {
  constructor(
    private readonly engine: Spec,
    readonly playerId: PlayerId,
  ) {}

  instances(ref: CardRef): RuntimeCard[] {
    return this.engine.instances(ref, this.playerId);
  }

  inst(ref: CardRef): RuntimeCard {
    return this.engine.inst(ref, this.playerId);
  }

  at(ref: CardRef, zone: RuntimeCard["zone"]): RuntimeCard {
    const found = this.instances(ref).filter((instance) => instance.zone === zone);
    if (found.length === 0) {
      throw new Error(`No ${definitionIdOf(ref)} for ${this.playerId} in zone ${zone}`);
    }
    return found[0];
  }

  /**
   * First hand copy of the card not yet consumed by a harness deploy/play/set.
   */
  hand(ref: CardRef): RuntimeCard {
    if (isRuntimeCard(ref) && ref.zone === "hand") return this.engine.state.cards[ref.instanceId];
    const found = this.instances(ref).filter(
      (instance) => instance.zone === "hand" && !this.engine.isConsumed(instance.instanceId),
    );
    if (found.length === 0) {
      throw new Error(`No ${definitionIdOf(ref)} left in ${this.playerId}'s hand`);
    }
    return found[0];
  }

  contender(): RuntimeCard {
    return this.engine.state.cards[this.engine.state.players[this.playerId].contenderId];
  }

  health(): number {
    return this.engine.state.players[this.playerId].health;
  }

  handCount(): number {
    return Object.values(this.engine.state.cards).filter(
      (instance) => instance.controller === this.playerId && instance.zone === "hand",
    ).length;
  }

  zone(ref: CardRef): RuntimeCard["zone"] {
    if (isRuntimeCard(ref)) return this.engine.state.cards[ref.instanceId]?.zone;
    return zoneOfInstances(this.instances(ref), `${definitionIdOf(ref)} for ${this.playerId}`);
  }

  ready(ref: CardRef): boolean {
    return this.engine.ready(isRuntimeCard(ref) ? ref : this.inst(ref));
  }

  atk(ref: CardRef): number {
    return this.engine.atk(isRuntimeCard(ref) ? ref : this.inst(ref));
  }

  dfn(ref: CardRef): number {
    return this.engine.dfn(isRuntimeCard(ref) ? ref : this.inst(ref));
  }

  faceDown(ref: CardRef): boolean {
    return this.engine.faceDown(isRuntimeCard(ref) ? ref : this.inst(ref));
  }

  declareMulligan(take: boolean): void {
    this.engine.run({ type: "declareMulligan", playerId: this.playerId, take });
  }

  mulligan(cards?: readonly CardRef[]): void {
    const cardIds = cards
      ? cards.map((ref) => this.hand(ref).instanceId)
      : Object.values(this.engine.state.cards)
          .filter((card) => card.controller === this.playerId && card.zone === "hand")
          .map((card) => card.instanceId);
    this.engine.run({ type: "mulligan", playerId: this.playerId, cardIds });
  }

  mulliganFail(cards: readonly CardRef[] = []): string {
    return this.engine.fail({
      type: "mulligan",
      playerId: this.playerId,
      cardIds: cards.map((ref) => this.hand(ref).instanceId),
    });
  }

  deploy(ref: CardRef): RuntimeCard {
    const instance = this.hand(ref);
    this.engine.run({
      type: "deployResource",
      playerId: this.playerId,
      cardId: instance.instanceId,
    });
    this.engine.markConsumed(instance.instanceId);
    return instance;
  }

  deployFail(ref: CardRef): string {
    const card = isRuntimeCard(ref) ? ref : this.hand(ref);
    return this.engine.fail({
      type: "deployResource",
      playerId: this.playerId,
      cardId: card.instanceId,
    });
  }

  play(
    ref: CardRef,
    target?: CardRef,
    xValue?: number,
    extraTargets?: readonly CardRef[],
    alternateCostCards?: readonly CardRef[],
    modeIndex?: number,
  ): RuntimeCard {
    const instance = this.hand(ref);
    const extraIds = extraTargets?.map((ref) => this.resolveId(ref, "target"));
    const sacrificeIds = alternateCostCards?.map((ref) => this.resolveId(ref, "source"));
    this.engine.run({
      type: "playCard",
      playerId: this.playerId,
      cardId: instance.instanceId,
      targetId: target ? this.resolveId(target, "target") : undefined,
      targetIds: extraIds,
      xValue,
      modeIndex,
      ...(sacrificeIds && sacrificeIds.length > 0 ? { alternateCostCardIds: sacrificeIds } : {}),
    });
    this.engine.markConsumed(instance.instanceId);
    return instance;
  }

  /** Play and explicitly pass the response window until a choice needs an answer. */
  playAndResolve(...args: Parameters<AcPlayerDriver["play"]>): RuntimeCard {
    const card = this.play(...args);
    for (
      let n = 0;
      n < 64 && this.engine.state.responseWindow && !this.engine.state.pendingChoices.length;
      n++
    ) {
      this.engine.asPlayer(this.engine.state.responseWindow.openFor).pass();
    }
    if (this.engine.state.responseWindow && !this.engine.state.pendingChoices.length)
      throw new Error("Response window did not finish within 64 passes");
    // A supplied target is the caller's explicit choice, applied after entry.
    if (args[1] !== undefined) this.engine.resolveTriggerTargets();
    return card;
  }

  /**
   * Rule 115.6 - replay a card from its owner's Oblivion ("play this card
   * from your Oblivion as though it were in your hand").
   */
  playFromOblivion(ref: CardRef, target?: CardRef): RuntimeCard {
    const instance = this.at(ref, "oblivion");
    this.engine.run({
      type: "playCard",
      playerId: this.playerId,
      cardId: instance.instanceId,
      targetId: target ? this.resolveId(target, "target") : undefined,
    });
    this.engine.markConsumed(instance.instanceId);
    return instance;
  }

  playFromOblivionFail(ref: CardRef): string {
    const instance = this.at(ref, "oblivion");
    return this.engine.fail({
      type: "playCard",
      playerId: this.playerId,
      cardId: instance.instanceId,
    });
  }

  playFail(
    ref: CardRef,
    target?: CardRef,
    xValue?: number,
    extraTargets?: readonly CardRef[],
    alternateCostCards?: readonly CardRef[],
    modeIndex?: number,
  ): string {
    const instance = this.hand(ref);
    const extraIds = extraTargets?.map((ref) => this.resolveId(ref, "target"));
    const sacrificeIds = alternateCostCards?.map((ref) => this.resolveId(ref, "source"));
    return this.engine.fail({
      type: "playCard",
      playerId: this.playerId,
      cardId: instance.instanceId,
      targetId: target ? this.resolveId(target, "target") : undefined,
      targetIds: extraIds,
      xValue,
      modeIndex,
      ...(sacrificeIds && sacrificeIds.length > 0 ? { alternateCostCardIds: sacrificeIds } : {}),
    });
  }

  set(ref: CardRef): RuntimeCard {
    const instance = this.hand(ref);
    this.engine.run({ type: "setCard", playerId: this.playerId, cardId: instance.instanceId });
    this.engine.markConsumed(instance.instanceId);
    return instance;
  }

  setFail(ref: CardRef): string {
    return this.engine.fail({
      type: "setCard",
      playerId: this.playerId,
      cardId: this.hand(ref).instanceId,
    });
  }

  respond(
    ref: CardRef,
    target?: CardRef,
    extraTargets?: readonly CardRef[],
    modeIndex?: number,
  ): void {
    this.engine.run({
      type: "respond",
      playerId: this.playerId,
      cardId: this.resolveId(ref, "source"),
      targetId: target ? this.resolveId(target, "target") : undefined,
      targetIds: extraTargets?.map((ref) => this.resolveId(ref, "target")),
      modeIndex,
    });
  }

  respondFail(
    ref: CardRef,
    target?: CardRef,
    extraTargets?: readonly CardRef[],
    modeIndex?: number,
  ): string {
    return this.engine.fail({
      type: "respond",
      playerId: this.playerId,
      cardId: this.resolveId(ref, "source"),
      targetId: target ? this.resolveId(target, "target") : undefined,
      targetIds: extraTargets?.map((ref) => this.resolveId(ref, "target")),
      modeIndex,
    });
  }

  attach(weapon: CardRef, host: CardRef, costOption?: AcAttachOption, spendTemper?: AcColor): void {
    this.engine.run({
      type: "attachWeapon",
      costOption,
      spendTemper,
      playerId: this.playerId,
      weaponId: isRuntimeCard(weapon) ? weapon.instanceId : this.at(weapon, "accessory").instanceId,
      targetId: this.resolveId(host, "target"),
    });
  }

  attachFail(
    weapon: CardRef,
    host: CardRef,
    costOption?: AcAttachOption,
    spendTemper?: AcColor,
  ): string {
    const weaponId = isRuntimeCard(weapon)
      ? weapon.instanceId
      : this.at(weapon, "accessory").instanceId;
    return this.engine.fail({
      type: "attachWeapon",
      costOption,
      spendTemper,
      playerId: this.playerId,
      weaponId,
      targetId: this.resolveId(host, "target"),
    });
  }

  detach(weapon: CardRef, costOption?: AcAttachOption): void {
    const weaponId = isRuntimeCard(weapon)
      ? weapon.instanceId
      : this.instances(weapon).find((instance) => instance.attachedTo !== undefined)?.instanceId;
    if (!weaponId) throw new Error(`No attached ${definitionIdOf(weapon)} for ${this.playerId}`);
    this.engine.run({ type: "detachWeapon", costOption, playerId: this.playerId, weaponId });
  }

  activatePortal(): void {
    this.engine.run({ type: "activatePortal", playerId: this.playerId });
  }

  portalFail(): string {
    return this.engine.fail({ type: "activatePortal", playerId: this.playerId });
  }

  activate(
    source: CardRef,
    abilityIndex = 0,
    target?: CardRef,
    xValue?: number,
    extraTargets?: readonly CardRef[],
    sendCostCards?: readonly CardRef[],
  ): void {
    const targetIds = extraTargets?.map((ref) => this.resolveId(ref, "target"));
    this.engine.run({
      type: "activateAbility",
      sendCostCardIds: sendCostCards?.map((ref) => this.resolveId(ref, "source")),
      playerId: this.playerId,
      cardId: this.resolveId(source, "source"),
      abilityIndex,
      targetId: target ? this.resolveId(target, "target") : undefined,
      targetIds: targetIds && targetIds.length > 0 ? targetIds : undefined,
      xValue,
    });
  }

  activateFail(source: CardRef, abilityIndex = 0, target?: CardRef): string {
    return this.engine.fail({
      type: "activateAbility",
      playerId: this.playerId,
      cardId: this.resolveId(source, "source"),
      abilityIndex,
      targetId: target ? this.resolveId(target, "target") : undefined,
    });
  }

  /**
   * Initiate a clash; the optional division pre-resolves the attacker's
   * Barrage choice (a number map, or "decline" to keep the attack undivided).
   */
  attack(
    attacker: CardRef,
    target: CardRef,
    division?: Record<string, number> | "decline" | "pending",
  ): void {
    this.engine.run({
      type: "initiateClash",
      playerId: this.playerId,
      attackerId: this.resolveId(attacker, "source"),
      targetId: this.resolveId(target, "target"),
    });
    const choice = this.engine.state.pendingChoices[0];
    if (choice && choice.kind === "division" && division !== "pending") {
      this.engine.resolveDivision(division === undefined || division === "decline" ? {} : division);
    }
  }

  attackFail(attacker: CardRef, target: CardRef): string {
    return this.engine.fail({
      type: "initiateClash",
      playerId: this.playerId,
      attackerId: this.resolveId(attacker, "source"),
      targetId: this.resolveId(target, "target"),
    });
  }

  obstruct(obstructors: readonly CardRef[]): void {
    this.engine.run({
      type: "declareObstructors",
      playerId: this.playerId,
      obstructorIds: obstructors.map((ref) => this.resolveId(ref, "source")),
    });
  }

  obstructFail(obstructors: readonly CardRef[]): string {
    return this.engine.fail({
      type: "declareObstructors",
      playerId: this.playerId,
      obstructorIds: obstructors.map((ref) => this.resolveId(ref, "source")),
    });
  }

  pass(): void {
    this.engine.run({ type: "pass", playerId: this.playerId });
  }

  /** Pass this priority, then the remaining player for this Standby object.
   * Outside a Standby response, advances only the current framework step.
   * Use pass() to assert each individual priority transition.
   */
  passRound(): void {
    const topId = this.engine.state.standby.at(-1)?.id;
    this.pass();
    const window = this.engine.state.responseWindow;
    if (
      topId &&
      window &&
      this.engine.state.standby.at(-1)?.id === topId &&
      !this.engine.state.pendingChoices.length
    ) {
      this.engine.asPlayer(window.openFor).pass();
    }
  }

  passFail(): string {
    return this.engine.fail({ type: "pass", playerId: this.playerId });
  }

  endTurn(): void {
    this.engine.run({ type: "endTurn", playerId: this.playerId });
  }

  endTurnFail(): string {
    return this.engine.fail({ type: "endTurn", playerId: this.playerId });
  }

  concede(): void {
    this.engine.run({ type: "concede", playerId: this.playerId });
  }

  /**
   * Advance play to this player's next turn with real moves, optionally
   * deploying a resource during their Resource Step (skipped with "skip").
   */
  turn(deployRef?: CardRef | "skip"): void {
    while (this.engine.state.activePlayer !== this.playerId) {
      if (this.engine.state.phase.name === "complete") {
        throw new Error("The match completed before the requested turn");
      }
      this.finishActiveTurn();
    }
    if (this.engine.state.phase.name !== "expansion") {
      throw new Error(
        `Expected ${this.playerId}'s Resource Step, got ${JSON.stringify(this.engine.state.phase)}`,
      );
    }
    if (deployRef && deployRef !== "skip") this.deploy(deployRef);
    else this.pass();
  }

  private finishActiveTurn(): void {
    const phase = this.engine.state.phase.name;
    const active = this.engine.asPlayer(this.engine.state.activePlayer);
    if (phase === "expansion") {
      active.pass();
      return;
    }
    if (phase === "primary") {
      active.endTurn();
      return;
    }
    throw new Error(
      `Cannot advance the turn while the phase is ${JSON.stringify(this.engine.state.phase)}`,
    );
  }

  private isInPlay(instance: RuntimeCard): boolean {
    return (
      instance.zone === "clash" ||
      instance.zone === "contender" ||
      instance.zone === "accessory" ||
      instance.zone === "clashground"
    );
  }

  private resolveId(ref: CardRef, role: "source" | "target"): string {
    if (isRuntimeCard(ref)) return ref.instanceId;
    const owned = this.instances(ref);
    const ownedInPlay = owned.filter((instance) => this.isInPlay(instance));
    const ownedHand = owned.filter(
      (instance) => instance.zone === "hand" && !this.engine.isConsumed(instance.instanceId),
    );
    const opponentInPlay = this.engine
      .instances(ref)
      .filter((instance) => instance.controller !== this.playerId && this.isInPlay(instance));

    if (role === "source") {
      if (ownedInPlay.length === 1) return ownedInPlay[0].instanceId;
      if (ownedInPlay.length > 1) {
        throw new Error(
          `Ambiguous in-play ${ref.name} for ${this.playerId}; pass a runtime instance`,
        );
      }
      if (ownedHand.length === 1) return ownedHand[0].instanceId;
      if (ownedHand.length > 1) {
        throw new Error(`Ambiguous hand copy of ${ref.name} for ${this.playerId}`);
      }
      throw new Error(`Could not resolve source ${ref.name} for ${this.playerId}`);
    }

    if (opponentInPlay.length === 1) return opponentInPlay[0].instanceId;
    if (opponentInPlay.length > 1) {
      throw new Error(`Ambiguous opposing ${ref.name}; pass a runtime instance`);
    }
    if (ownedInPlay.length === 1) return ownedInPlay[0].instanceId;
    if (ownedInPlay.length > 1) {
      throw new Error(
        `Ambiguous in-play ${ref.name} for ${this.playerId}; pass a runtime instance`,
      );
    }
    throw new Error(`Could not resolve target ${ref.name} for ${this.playerId}`);
  }
}

/** Convenience: a started spec match (game started, P1 to act in turn 1). */
export function spec(options: SpecMatchOptions = {}): Spec {
  const harness = new Spec(specState(options));
  harness.startGame();
  return harness;
}

export const AcTestEngine = Spec;
