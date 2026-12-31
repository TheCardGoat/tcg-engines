import { transferRenderer } from "./transfer-contacts";
import { publicStateCues, enteringSpell } from "./public-state-cues";
import type { GameEvent } from "@tcg/riftbound-engine";
import type { RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import { manualState } from "@tcg/riftbound-tabletop";
import type { AutomatedFlightHints } from "./ManualCardFlights";
import type { PlayerId } from "@tcg/riftbound-engine";
import type { SimulatorAudioCueId } from "@tcg/protocol";
import { riftboundActionPresentations } from "./action-presentation";
import { botPresentationStart, presentedBotFrame, type BotMatch } from "./bot-match";
import { projectRiftboundPractice } from "./practice-projection";

/** Native action revisions drive presentation; no tabletop command is submitted. */
export function botPresentationBoard(match: BotMatch, cursor: number, viewer: PlayerId) {
  const frame = match.frames[cursor]!;
  const board = projectRiftboundPractice(frame.state, viewer);
  if (cursor > 0)
    board.activity = [
      { id: `bot:${cursor}`, actorId: frame.actor!, at: cursor, summary: frame.label },
    ];
  manualState(board).arrows = frame.state.chain.flatMap((item) =>
    item.targets.flatMap((group) =>
      group.flatMap((target) =>
        board.cards[item.source.id]?.face === "up" && board.cards[target.id]?.face === "up"
          ? [
              {
                id: `${item.id}:${target.id}`,
                actorId: item.controller,
                source: item.source.id,
                target: target.id,
              },
            ]
          : [],
      ),
    ),
  );
  return board;
}

/** Native events retain feedback even when atomic cleanup removes the intermediate board. */
export function botPresentationCues(
  match: BotMatch,
  cursor: number,
  viewer: PlayerId,
  publicBoard = botPresentationBoard(match, cursor, viewer),
) {
  if (cursor === 0) return [];
  const frame = presentedBotFrame(match, cursor);
  const cues = new Set<SimulatorAudioCueId>(
    riftboundActionPresentations(frame.events)
      .filter(
        (entry) =>
          entry.action !== "reveal" || (entry.card && publicBoard.cards[entry.card]?.face === "up"),
      )
      .map((entry) => entry.cue),
  );
  const action = match.session.actions[cursor - 1]?.action;
  if (action?.type === "mulligan" && action.cards.length) cues.add("card.move");
  if (
    frame.events.some(
      (event) => ["damage", "combatDamage"].includes(event.type) && (event.amount ?? 0) > 0,
    )
  )
    cues.add("combat.hit");
  const before = match.frames[botPresentationStart(match, cursor)]!;
  for (const cue of publicStateCues(before.state, frame.state, viewer)) cues.add(cue);
  if (frame.state.chain.length > before.state.chain.length) {
    const spell = enteringSpell(
      botPresentationBoard(match, botPresentationStart(match, cursor), viewer),
      publicBoard,
    );
    cues.add(spell ? "card.play" : "effect.trigger");
  }
  if (
    frame.state.chain.length < before.state.chain.length ||
    frame.events.some((event) => ["showdown", "showdownEnded"].includes(event.type))
  )
    cues.add("phase.change");
  return [...cues];
}

export function botFlightHints(
  match: BotMatch,
  viewer: PlayerId,
  before = botPresentationBoard(match, botPresentationStart(match, match.cursor), viewer),
  after = botPresentationBoard(match, match.cursor, viewer),
): AutomatedFlightHints | undefined {
  if (!match.cursor) return undefined;
  const action = match.session.actions[match.cursor - 1]?.action;
  const hints: AutomatedFlightHints = { departures: [], arrivals: [] };
  if (action?.type === "mulligan" && action.cards.length) {
    hints.replaceHand = true;
    const owner = match.frames[match.cursor]!.actor!;
    const hand = before.zoneOrder[`${owner}:hand`] ?? [];
    const returned = owner === viewer ? action.cards : hand.slice(-action.cards.length);
    hints.arrivals =
      owner === viewer
        ? (after.zoneOrder[`${owner}:hand`] ?? []).filter((id) => !before.cards[id])
        : returned;
    hints.departures = returned.map((id) => ({ id, owner, zone: "deck" }));
  }
  for (const event of presentedBotFrame(match).events) {
    const card = event.card ? before.cards[event.card] : undefined;
    if (event.type === "killed" && card?.token && !after.cards[card.id])
      hints.departures.push({ id: card.id, owner: card.ownerId, zone: "removed" });
  }
  return hints.departures.length || hints.arrivals.length ? hints : undefined;
}

/** Associate draw outcomes with projected hand slots, never private engine IDs. */
export function botTransferContacts(match: BotMatch, viewer: PlayerId) {
  const before = botPresentationBoard(match, botPresentationStart(match, match.cursor), viewer);
  const after = botPresentationBoard(match, match.cursor, viewer);
  const replacement = botFlightHints(match, viewer, before, after);
  return projectedTransferContacts(
    presentedBotFrame(match).events,
    before,
    after,
    match.cursor,
    replacement,
    match.frames[match.cursor]!.actor,
  );
}

/** Match draws to viewer-safe arrivals. Opponent slots carry counts only. */
function projectedDrawTargets(
  events: readonly GameEvent[],
  before: RiftboundClientMatchStateV1,
  after: RiftboundClientMatchStateV1,
  replacement?: AutomatedFlightHints,
  replacementOwner?: string,
) {
  const arrivals = new Map<string, string[]>();
  for (const player of ["p1", "p2"] as const) {
    const previous = new Set(before.zoneOrder[`${player}:hand`] ?? []);
    arrivals.set(
      player,
      (after.zoneOrder[`${player}:hand`] ?? []).filter((id) => !previous.has(id)),
    );
  }
  if (replacement?.replaceHand && replacementOwner)
    arrivals.set(replacementOwner, [...replacement.arrivals]);
  const targets = new Map<number, string>();
  const draws = events.filter((event) => event.type === "draw" && (event.amount ?? 1) > 0);
  // Reserve exact visible matches before pairing any anonymous draws.
  for (const event of draws) {
    if (!event.player || !event.card || targets.has(event.sequence)) continue;
    const slots = arrivals.get(event.player);
    const index = slots?.indexOf(event.card) ?? -1;
    if (slots && index >= 0) {
      slots.splice(index, 1);
      targets.set(event.sequence, event.card);
    }
  }
  for (const event of draws) {
    if (targets.has(event.sequence)) continue;
    const target = arrivals.get(event.player ?? "")?.shift();
    if (target) targets.set(event.sequence, target);
  }
  return targets;
}

export function projectedPublicDraws(
  events: readonly GameEvent[],
  before: RiftboundClientMatchStateV1,
  after: RiftboundClientMatchStateV1,
) {
  const reveals = new Map<string, GameEvent>();
  const targets = projectedDrawTargets(events, before, after);
  const result: NonNullable<AutomatedFlightHints["publicDraws"]> = {};
  for (const event of events) {
    if (!event.card || !event.cardId) continue;
    if (event.type === "revealed") reveals.set(event.card, event);
    if (event.type !== "draw") continue;
    const reveal = reveals.get(event.card);
    const target = targets.get(event.sequence);
    if (reveal?.cardId !== event.cardId || reveal.player !== event.player || !target) continue;
    const arrival = after.cards[target];
    // An unrelated face-up hand arrival must never stand in for the selected card.
    if (arrival.face === "up" && arrival.id !== event.card) continue;
    result[target] = { card: event.card, cardId: event.cardId, sequence: event.sequence };
    reveals.delete(event.card);
  }
  return result;
}

/** The inspection supplies a public count. Recycled cards have no instance IDs or faces. */
export function projectedInspectionRecycles(events: readonly GameEvent[]) {
  return events.flatMap((event) =>
    event.type === "inspectionRecycle" && event.player && event.amount && event.amount > 0
      ? [
          {
            player: event.player,
            count: event.amount,
            sequence: event.sequence,
            drawSequence: event.inspectionDrawSequence,
          },
        ]
      : [],
  );
}

/** Shared by local practice and hosted public snapshots. */
export function projectedTransferContacts(
  events: readonly GameEvent[],
  before: RiftboundClientMatchStateV1,
  after: RiftboundClientMatchStateV1,
  revision: number,
  replacement?: AutomatedFlightHints,
  replacementOwner?: string,
) {
  const drawTargets = projectedDrawTargets(events, before, after, replacement, replacementOwner);
  const contacts = riftboundActionPresentations(events)
    .filter((entry) => ["transfer", "remove", "orient"].includes(entry.recipe))
    .map((entry) => ({
      id: `${revision}:${entry.eventId}`,
      cue: entry.cue,
      renderer: transferRenderer(
        entry.card ? before.cards[entry.card] : undefined,
        entry.card ? after.cards[entry.card] : undefined,
      ),
      target:
        entry.action === "draw"
          ? drawTargets.get(entry.eventId)
          : entry.card && (before.cards[entry.card] || after.cards[entry.card])
            ? replacement?.departures.some((departure) => departure.id === entry.card)
              ? `departure:${entry.card}`
              : entry.card
            : undefined,
    }));
  if (replacement?.replaceHand)
    for (const departure of replacement.departures) {
      contacts.push({
        id: `${revision}:return:${departure.id}`,
        cue: "card.move",
        renderer: "cards",
        target: `departure:${departure.id}`,
      });
    }
  return contacts;
}

/** Unmeasured outcomes still sound once per accepted event, not once per cue name. */
export function botUnownedActionCues(
  match: BotMatch,
  viewer: PlayerId,
  ownedIds: ReadonlySet<string>,
  board = botPresentationBoard(match, match.cursor, viewer),
) {
  if (!match.cursor) return [];
  const entries = riftboundActionPresentations(presentedBotFrame(match).events).filter(
    (entry) => entry.action !== "reveal" || (entry.card && board.cards[entry.card]?.face === "up"),
  );
  const semanticCues = new Set<SimulatorAudioCueId>(entries.map((entry) => entry.cue));
  return [
    ...entries
      .filter((entry) => !ownedIds.has(`${match.cursor}:${entry.eventId}`))
      .map((entry) => entry.cue),
    ...botPresentationCues(match, match.cursor, viewer, board).filter(
      (cue) =>
        !semanticCues.has(cue) &&
        !(
          cue === "card.move" &&
          [...ownedIds].some((id) => id.startsWith(`${match.cursor}:return:`))
        ),
    ),
  ];
}
