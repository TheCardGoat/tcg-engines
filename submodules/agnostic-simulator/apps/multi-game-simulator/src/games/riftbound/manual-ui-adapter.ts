import type { SimulatorCardAction, SimulatorEntity } from "@tcg/simulator-contract";
import {
  cardController,
  type RiftboundClientMatchStateV1,
  type RiftboundClientMatchActionInputV1,
} from "@tcg/riftbound-tabletop";
import type { ManualInteractions } from "./manual-interactions";
import { entityFor } from "./riftbound-entity";

/** Read only the authorized projection. Never enumerate a hidden pile's catalog identities. */
export function inspectedEntities(
  state: RiftboundClientMatchStateV1,
  viewerId: string,
  zone: "deck" | "runeDeck",
): SimulatorEntity[] {
  const inspection = Object.values(state.manual?.inspections ?? {}).find(
    (i) => i.actorId === viewerId && i.zone === zone,
  );
  return (inspection?.cards ?? []).flatMap((id) => {
    const card = state.cards[id];
    return card && card.cardId !== "hidden" ? [entityFor({ ...card, face: "up" }, state)] : [];
  });
}

/** Normalized shared menu data, with command execution retained in the game adapter. */
export function manualCardMenu({
  state,
  id,
  viewerId,
  ui,
  dispatch,
  inspect,
}: {
  state: RiftboundClientMatchStateV1;
  id: string;
  viewerId: string;
  ui: ManualInteractions;
  dispatch: (action: RiftboundClientMatchActionInputV1) => void;
  inspect: (id: string) => void;
}) {
  const commands = new Map<string, () => void>();
  const item = (
    key: string,
    label: string,
    run: () => void,
    disabled?: string,
  ): SimulatorCardAction => {
    commands.set(key, run);
    return {
      id: key,
      commandRef: key,
      sourceEntityId: id,
      label,
      order: commands.size,
      activation: "execute",
      availability: disabled ? { kind: "disabled", reason: disabled } : { kind: "enabled" },
    };
  };
  const group = (
    key: string,
    label: string,
    children: SimulatorCardAction[],
  ): SimulatorCardAction => ({
    id: key,
    sourceEntityId: id,
    label,
    order: commands.size,
    activation: "begin-selection",
    availability: { kind: "enabled" },
    children,
  });
  const c = state.cards[id];
  if (!c || cardController(c) !== viewerId)
    return { actions: [], execute: (_action: SimulatorCardAction) => {} };
  const pile = c.zone === "deck" || c.zone === "runeDeck";
  let actions: SimulatorCardAction[];
  if (pile) {
    const zone = c.zone === "runeDeck" ? "runeDeck" : "deck";
    const look = (edge: "top" | "bottom") => {
      ui.send([{ kind: "inspect", id: crypto.randomUUID(), zone, edge, count: 1 }]);
      ui.open("piles", id);
    };
    actions = [
      item("draw", zone === "deck" ? "Draw" : "Channel exhausted", () =>
        zone === "deck" ? ui.draw(1) : ui.channel(1, true),
      ),
      ...(zone === "runeDeck"
        ? [item("channel-ready", "Channel ready", () => ui.channel(1, false))]
        : []),
      item("look-top", "Look at top", () => look("top")),
      item("look-bottom", "Look at bottom", () => look("bottom")),
      group("shuffle", "Shuffle", [
        item("shuffle-all", "Whole deck", () =>
          ui.send([
            {
              kind: "shuffle_pile",
              zone,
              order: state.zoneOrder[viewerId + ":" + zone] ?? [],
              unrecycledOnly: false,
            },
          ]),
        ),
        item("shuffle-unrecycled", "Unrecycled cards", () =>
          ui.send([
            {
              kind: "shuffle_pile",
              zone,
              order: (state.zoneOrder[viewerId + ":" + zone] ?? []).filter(
                (value) => !state.manual?.recycled[viewerId + ":" + zone]?.includes(value),
              ),
              unrecycledOnly: true,
            },
          ]),
        ),
      ]),
      item("browse", "Resume inspection", () => ui.open("piles", id)),
    ];
  } else {
    const chain = state.manual?.chain.find((e) => e.physicalCardId === id);
    const source = chain?.id ?? id;
    const arrows =
      state.manual?.arrows.filter((a) => a.actorId === viewerId && a.source === source) ?? [];
    actions = [
      item("play", "Play to base", () => ui.move(id, "base", true)),
      item("rotate", c.rotation % 180 === 90 ? "Ready" : "Exhaust", () =>
        dispatch({ type: "rotate", cardId: id, rotation: c.rotation % 180 === 90 ? 0 : 90 }),
      ),
      group("move", "Move", [
        item("hand", "To hand", () => ui.move(id, "hand", true)),
        item("trash", "Trash", () => ui.move(id, "discard", true, true)),
        item("banish", "Banish", () => ui.move(id, "banished", true, true)),
      ]),
      item("chain", "Add to chain", () => ui.effect(id)),
      item("target", "Target", () => ui.targetFrom(id)),
      group("annotations", "Counters & labels", [
        item("counters", "Counters", () => ui.openWheel("c", id)),
        item("labels", "Labels", () => ui.openWheel("l", id)),
        ...(c.mightOverride !== undefined
          ? [
              item("clear-might", "Clear white override", () =>
                ui.send([
                  {
                    kind: "annotate",
                    cardId: id,
                    might: null,
                    buff: c.buff ?? 0,
                    damage: c.counters.damage ?? 0,
                    labels: c.labels ?? [],
                  },
                ]),
              ),
            ]
          : []),
      ]),
      group("visibility", "Visibility", [
        item("face", c.face === "up" ? "Hide face" : "Reveal face", () =>
          dispatch({ type: "set_face", cardId: id, face: c.face === "up" ? "down" : "up" }),
        ),
        item("reveal", c.revealedTo?.length ? "Revoke reveal" : "Reveal to table", () =>
          ui.send([
            { kind: "reveal", cardIds: [id], audience: c.revealedTo?.length ? [] : state.players },
          ]),
        ),
        ...(c.zone === "hand"
          ? [
              item("reveal-hand", "Reveal whole hand", () =>
                ui.send([
                  {
                    kind: "reveal",
                    cardIds: state.zoneOrder[viewerId + ":hand"] ?? [],
                    audience: state.players,
                  },
                ]),
              ),
              item("revoke-hand", "Revoke whole hand", () =>
                ui.send([
                  {
                    kind: "reveal",
                    cardIds: state.zoneOrder[viewerId + ":hand"] ?? [],
                    audience: [],
                  },
                ]),
              ),
            ]
          : []),
      ]),
      group(
        "control",
        "Give control",
        state.players.map((player) =>
          item(
            "control-" + player,
            player === viewerId ? "You" : player,
            () => ui.send([{ kind: "control", cardId: id, controllerId: player }]),
            ["hand", "deck", "runeDeck"].includes(c.zone) ? "Move to the table first" : undefined,
          ),
        ),
      ),
      ...(arrows.length
        ? [
            group("arrows", "Target arrows", [
              item("clear-arrows", "Clear all from source", () =>
                ui.send([{ kind: "arrow", id: crypto.randomUUID(), clearSource: source }]),
              ),
              ...arrows.map((a) =>
                item(
                  "arrow-" + a.id,
                  "Remove → " +
                    (state.cardDefinitions[state.cards[a.target]?.cardId ?? ""]?.name ?? a.target),
                  () => ui.send([{ kind: "arrow", id: a.id }]),
                ),
              ),
            ]),
          ]
        : []),
      group("more", "More", [
        item("inspect", "Inspect", () => inspect(id)),
        item("payment", "Pay resources", () => ui.open("payment", id)),
        ...(c.attachedTo
          ? [item("detach", "Detach", () => ui.send([{ kind: "attach", cardId: id }]))]
          : []),
        ...(chain
          ? [
              item("edit-chain", "Edit chain entry", () => ui.open("chain", id)),
              item("extra-turn", "Toggle source extra turn", () =>
                ui.send([
                  {
                    kind: "extra_turn",
                    playerId: viewerId,
                    sourceId: chain.id,
                    enabled: !state.manual?.extraTurns.includes(viewerId),
                  },
                ]),
              ),
            ]
          : []),
        ...(c.zone === "discard"
          ? [
              item("recycle-trash", "Recycle all Trash", () =>
                ui.send([
                  { kind: "recycle_trash", order: state.zoneOrder[viewerId + ":discard"] ?? [] },
                ]),
              ),
            ]
          : []),
        item("tools", "Advanced tools", () => ui.open("card", id)),
      ]),
    ];
  }
  return {
    actions,
    execute: (action: SimulatorCardAction) => {
      if (action.availability.kind === "enabled") commands.get(action.commandRef ?? "")?.();
    },
  };
}
