import {
  projectGame,
  type GameState,
  type Move,
  type Seat,
  type CardView,
} from "@tcg/hubworld-aidalon-engine";
import type { SimulatorAudioCueId } from "@tcg/protocol";
import type { ActionMotion, CardPath } from "../../simulator/action-motion";
import { cardFaceUrl } from "./card-art";
import { paths, slotName } from "./card-actions";

const actions: Record<string, [string, SimulatorAudioCueId]> = {
  mulliganToggle: ["Choose opening card", "choice.confirm"],
  mulliganConfirm: ["Keep Council", "choice.confirm"],
  gain: ["Gain shard", "resource.gain"],
  draw: ["Draw", "card.draw"],
  stage: ["Stage", "card.play"],
  rush: ["Rush", "card.play"],
  shift: ["Shift", "card.move"],
  delve: ["Delve", "combat.start"],
  pass: ["Pass priority", "phase.change"],
  passReaction: ["Pass reaction", "phase.change"],
  forge: ["Forge", "card.reveal"],
  collect: ["Collect", "resource.gain"],
  avoid: ["Avoid", "combat.block"],
  confront: ["Confront", "combat.hit"],
  discover: ["Discover", "card.reveal"],
  continue: ["Advance", "card.move"],
  retreat: ["Retreat", "phase.change"],
  heat: ["Generate heat", "resource.spend"],
  skipHeat: ["Breach", "combat.start"],
  trigger: ["Trigger ability", "effect.trigger"],
  skipTrigger: ["Skip ability", "choice.confirm"],
  payBarrier: ["Pay barrier", "resource.spend"],
  take: ["Take", "card.destroy"],
  leave: ["Leave", "choice.confirm"],
  ability: ["Use ability", "effect.trigger"],
  effect: ["Resolve ability", "effect.trigger"],
  archive: ["Archive", "card.discard"],
};
type Position = {
  anchor: string;
  zone: string;
  image?: string;
  seat?: Seat;
  slot?: number;
  tokens?: number;
  exhausted?: boolean;
  forged?: boolean;
};

// Physical IDs only pair departures and arrivals inside local practice. All
// artwork comes from the viewer projection. Never expose an anonymous hand index.
function positions(state: GameState, viewer: Seat | null) {
  const result = new Map<string, Position>();
  const view = projectGame(state, viewer ?? 0);
  for (const seat of [0, 1] as const) {
    const player = state.players[seat],
      projected = view.players[seat];
    for (const zone of ["council", "network", "grid", "archives", "score", "scrap"] as const) {
      player[zone].forEach((card, index) => {
        if (!card) return;
        const face = zone === "network" ? null : projected[zone][index];
        const visible =
          seat === viewer ||
          zone === "score" ||
          zone === "scrap" ||
          (zone === "grid" && card.forged);
        const indexed = zone === "grid" || (zone === "council" && seat === viewer);
        result.set(card.id, {
          seat,
          zone,
          anchor: seat + ":" + zone + (indexed ? ":" + index : ""),
          slot: zone === "grid" ? index : undefined,
          image: visible ? cardFaceUrl(face?.definition) : undefined,
          tokens: card.tokens,
          exhausted: card.exhausted,
          forged: card.forged,
        });
      });
    }
    result.set(player.seeker.id, {
      seat,
      anchor: seat + ":seeker",
      zone: "seeker",
      exhausted: player.seeker.exhausted,
      tokens: player.seeker.tokens,
    });
  }
  function aside(card: CardView) {
    result.set(card.id, { anchor: "aside", zone: "aside", image: cardFaceUrl(card.definition) });
  }
  view.setAside.forEach(aside);
  if (view.engaged) {
    // A discovery is public only during the engagement. Flip it back when
    // the player leaves it in its original slot.
    const position = result.get(view.engaged.id);
    if (!position) aside(view.engaged);
    else if (position.zone === "grid") position.image = cardFaceUrl(view.engaged.definition);
  }
  return result;
}
function place(p: Position) {
  return p.slot !== undefined
    ? slotName(p.slot)
    : p.zone === "aside"
      ? "Set aside"
      : p.zone[0].toUpperCase() + p.zone.slice(1);
}
function transferCue(from: Position, to: Position): SimulatorAudioCueId {
  if (to.zone === "archives") return "card.discard";
  if (to.zone === "scrap") return "card.destroy";
  if (to.zone === "score") return "resource.gain";
  if (to.zone === "grid" && from.zone !== "grid") return "card.play";
  if (to.zone === "aside") return "card.reveal";
  if (to.zone === "council" && from.zone === "network") return "card.draw";
  return "card.move";
}

export function planMove(
  before: GameState,
  after: GameState,
  move: Move,
  viewer: Seat | null,
  dragged = false,
): ActionMotion {
  const seat = before.actor;
  const prior = positions(before, viewer),
    next = positions(after, viewer);
  const [verb, sound] = actions[move.kind] ?? ["Confirm", "choice.confirm"];
  const highlights: ActionMotion["highlights"] = [];
  const flights: CardPath[] = [];
  const routes = new Set<string>();
  const changes: string[] = [];
  let cue: SimulatorAudioCueId | undefined = sound;
  const opening = before.phase === "mulligan";
  const replacement = move.kind === "mulliganConfirm" && before.selected.length > 0;
  const hiddenOpening = opening && viewer !== seat;
  const source = move.cardId ? prior.get(move.cardId) : undefined;
  // Only pulse a source that is still there after the hand or grid reflows.
  if (source && !hiddenOpening && move.cardId && next.get(move.cardId)?.anchor === source.anchor)
    highlights.push({ anchor: source.anchor });
  for (const [id, to] of next) {
    const from = prior.get(id);
    if (!from || hiddenOpening) continue;
    const moved = from.zone !== to.zone || from.slot !== to.slot || from.seat !== to.seat;
    const flip =
      !moved && to.zone === "grid" && (from.forged !== to.forged || from.image !== to.image);
    if (moved || flip) {
      const contact = flip ? (to.image ? "card.reveal" : "card.move") : transferCue(from, to);
      routes.add(flip ? place(to) : place(from) + " → " + place(to));
      // A drag reaches its target on release. Keep the action cue even if
      // the next decision interrupts the short settling animation.
      if (dragged && id === move.cardId) continue;
      if (contact === cue || (move.kind === "take" && (to.zone === "score" || to.zone === "scrap")))
        cue = undefined;
      flights.push({
        from: from.anchor,
        to: to.anchor,
        sourceImage: from.image,
        destinationImage: to.image,
        mask: to.zone === "grid" || to.zone === "council",
        cue: contact,
        flip,
      });
    } else if (from.exhausted !== to.exhausted || from.tokens !== to.tokens) {
      highlights.push({ anchor: to.anchor, delta: (to.tokens ?? 0) - (from.tokens ?? 0) });
      if (to.zone === "grid" && (to.tokens ?? 0) > (from.tokens ?? 0)) cue = "counter.land";
      if (from.exhausted !== to.exhausted) changes.push(to.exhausted ? "Exhaust" : "Ready");
    }
  }
  if (!opening)
    for (const player of [0, 1] as const) {
      for (const stat of ["shards", "heat", "actions"] as const) {
        const delta = after.players[player][stat] - before.players[player][stat];
        if (delta) highlights.push({ anchor: player + ":" + stat, delta });
      }
    }
  const delve = after.delve ?? before.delve;
  if (delve) {
    const target = 1 - delve.attacker;
    highlights.push({
      anchor:
        target +
        ":" +
        (delve.row < 3
          ? "grid:" + (delve.row * 3 + paths.indexOf(delve.district))
          : delve.district),
    });
  }
  if (move.slot !== undefined)
    highlights.push({ anchor: (move.targetSeat ?? seat) + ":grid:" + move.slot });
  if (!highlights.length) highlights.push({ anchor: seat + ":hud" });
  let title = hiddenOpening ? "Opening Council" : replacement ? "Replace cards" : verb;
  if (move.kind === "take" && after.ability?.resume === "cipher") cue = "choice.confirm";
  if (move.kind === "take")
    title =
      after.ability?.resume === "cipher"
        ? (before.delve?.engaged && projectGame(before, seat).engaged?.definition?.type === "agent"
            ? "Secure pending"
            : "Scrap pending") + " · Pay cipher"
        : flights.some((f) => f.to.endsWith(":score"))
          ? "Secure"
          : "Scrap";
  if ((move.kind === "delve" || move.kind === "continue") && delve) title += " · " + delve.district;
  if (move.kind === "mulliganToggle" && !hiddenOpening)
    title = move.selected ? "Keep card" : "Select for replacement";
  if (move.kind === "ability" && source?.zone === "seeker") title = "Seeker ability";
  if (move.kind === "effect" && move.targetSeat !== undefined)
    highlights.push({ anchor: move.targetSeat + ":" + (move.district ?? "hud") });
  if (hiddenOpening && move.kind === "mulliganToggle") cue = undefined;
  if (replacement && !hiddenOpening) cue = "deck.shuffle";
  if (after.round !== before.round) {
    changes.push("Round " + after.round);
    cue = "turn.change";
  }
  if (after.winner !== null)
    cue =
      after.winner === "draw"
        ? "phase.change"
        : viewer !== null && viewer !== after.winner
          ? "game.loss"
          : "game.win";
  const actor = viewer === seat ? "You" : "P" + (seat + 1);
  return {
    paths: flights,
    highlights,
    cue,
    label: [actor, title, ...routes, ...new Set(changes)].join(" · "),
  };
}

// A forced pass should not cut short the previous card's flight or play a second cue.
export function planAutomaticMove(before: GameState, after: GameState, move: Move) {
  if (move.kind === "mulliganToggle") return null;
  if (
    (move.kind === "pass" || move.kind === "passReaction") &&
    after.winner === null &&
    before.round === after.round &&
    before.delve?.engaged?.id === after.delve?.engaged?.id
  )
    return null;
  return planMove(before, after, move, 0);
}
