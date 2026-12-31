import { RiftboundPileReveal } from "./RiftboundPileReveal";
import { m } from "../../i18n/messages";
import { useEffect, useState } from "react";
import { ActionIcon, Button, Checkbox, Group, Menu, Select, Tooltip } from "@mantine/core";
import {
  IconArrowDown,
  IconArrowUp,
  IconDots,
  IconEye,
  IconPlus,
  IconSelectAll,
} from "@tabler/icons-react";
import { CardContextMenu, TargetFilterModal } from "@tcg/simulator-ui";
import type { RiftboundClientMatchStateV1, ManualOperation } from "@tcg/riftbound-tabletop";
import type { ManualInteractions } from "./manual-interactions";
import { RiftboundCardTarget } from "./RiftboundCardTarget";
import type { CardInteractionMode, SimulatorCardAction } from "@tcg/simulator-contract";
import { inspectedEntities } from "./manual-ui-adapter";

/** Private looked-at cards are the main surface; opening/hiding is never a pile mutation. */
export function RiftboundDeckPeek({
  state,
  viewerId,
  ui,
  dragging,
  disabled = false,
  inspect,
}: {
  state: RiftboundClientMatchStateV1;
  viewerId: string;
  ui: ManualInteractions;
  dragging: boolean;
  disabled?: boolean;
  inspect: (id: string) => void;
}) {
  const zone = ui.peekZone;
  const peek = Object.values(state.manual?.inspections ?? {}).find(
    (i) => i.actorId === viewerId && i.zone === zone,
  );
  const cards = (peek?.cards ?? []).flatMap((id) => (state.cards[id] ? [state.cards[id]!] : []));
  const [recycle, setRecycle] = useState(false);
  const [context, setContext] = useState<{ id: string; anchor: HTMLElement } | null>(null);
  const [mode, setMode] = useState<CardInteractionMode>("quick");
  const selected = ui.peekSelection.filter((id) => peek?.cards.includes(id));
  const selectionKey = (peek?.cards ?? []).join("|");
  useEffect(() => {
    ui.setPeekSelection((prior) => prior.filter((id) => selectionKey.split("|").includes(id)));
    setContext(null);
  }, [selectionKey]);
  const look = (edge: "top" | "bottom", count: number) => {
    if (disabled) return;
    ui.send([{ kind: "inspect", id: crypto.randomUUID(), zone, edge, count }]);
  };
  const move = (
    ids: string[],
    destination: Extract<ManualOperation, { kind: "extract" }>["zone"],
    placement: "top" | "bottom" = "top",
  ) => {
    if (disabled || !peek) return;
    if (zone === "runeDeck") {
      // The generic observed-source move also supports rune placement without pretending to draw main-deck cards.
      ui.send([
        {
          kind: "move",
          sources: ids.map((id) => ({ id, zone, locationId: viewerId })),
          zone: destination === "deck" ? "runeDeck" : destination,
          locationId: viewerId,
          placement,
          ready: true,
          hidden: false,
          keepAnnotations: false,
        },
      ]);
    } else
      ui.send([
        {
          kind: "extract",
          inspectionId: peek.id,
          cardIds: ids,
          zone: destination,
          placement,
          ...(ui.entryPreset === "default" ? {} : { ready: ui.entryPreset !== "exhausted" }),
          recycleRemainder: recycle,
          order: recycle ? peek.cards.filter((id) => !ids.includes(id)) : [],
        },
      ]);
    ui.setPeekSelection([]);
    ui.setPeekOpen(false);
  };
  const channel = (ids: string[], ready: boolean) => {
    if (disabled) return;
    ui.send([
      {
        kind: "move",
        sources: ids.map((id) => ({ id, zone: "runeDeck", locationId: viewerId })),
        zone: "runes",
        locationId: viewerId,
        placement: "bottom",
        ready,
        hidden: false,
        keepAnnotations: false,
      },
    ]);
    ui.setPeekSelection([]);
    ui.setPeekOpen(false);
  };
  const recycleAll = () => {
    if (disabled || !peek) return;
    if (zone === "deck")
      ui.send([
        {
          kind: "extract",
          inspectionId: peek.id,
          cardIds: [],
          zone: "deck",
          recycleRemainder: true,
          order: peek.cards,
        },
      ]);
    else
      ui.send([
        {
          kind: "move",
          sources: peek.cards.map((id) => ({ id, zone, locationId: viewerId })),
          zone: "runeDeck",
          locationId: viewerId,
          placement: "bottom",
          ready: true,
          hidden: false,
          keepAnnotations: false,
        },
      ]);
    ui.setPeekSelection([]);
    ui.setPeekOpen(false);
  };
  const reveal = (ids: string[], enabled: boolean) => {
    if (disabled) return;
    ui.send([{ kind: "reveal", cardIds: ids, audience: enabled ? state.players : [] }]);
  };
  const entities = inspectedEntities(state, viewerId, zone);
  const toggle = (id: string) =>
    ui.setPeekSelection((prior) =>
      prior.includes(id) ? prior.filter((value) => value !== id) : [...prior, id],
    );
  const all = peek?.cards ?? [];
  const contextEntity = entities.find((entity) => entity.id === context?.id);
  const contextChoices = contextEntity
    ? [
        ...(zone === "runeDeck"
          ? [
              {
                id: "channel",
                label: m.channel_exhausted(),
                run: () => channel([contextEntity.id], false),
              },
              {
                id: "channel-ready",
                label: m.channel_ready(),
                run: () => channel([contextEntity.id], true),
              },
            ]
          : (["hand", "base", "discard", "banished"] as const).map((destination) => ({
              id: destination,
              label: {
                hand: m.to_hand(),
                base: m.play_to_base(),
                discard: m.to_trash(),
                banished: m.banish(),
              }[destination],
              run: () => move([contextEntity.id], destination),
            }))),
        { id: "top", label: m.on_top(), run: () => move([contextEntity.id], "deck", "top") },
        {
          id: "bottom",
          label: m.recycle_bottom(),
          run: () => move([contextEntity.id], "deck", "bottom"),
        },
        { id: "reveal", label: m.reveal(), run: () => reveal([contextEntity.id], true) },
        { id: "revoke", label: m.revoke(), run: () => reveal([contextEntity.id], false) },
      ]
    : [];
  const contextActions: SimulatorCardAction[] = contextChoices.map((choice, order) => ({
    id: choice.id,
    label: choice.label,
    sourceEntityId: contextEntity?.id ?? "",
    order,
    activation: "execute",
    availability: disabled ? { kind: "disabled", reason: m.saving() } : { kind: "enabled" },
  }));
  return (
    <>
      <TargetFilterModal
        opened
        title={zone === "deck" ? m.main_deck_private() : m.rune_deck_private()}
        presentation="nonmodal"
        filter={{ kind: "entity" }}
        table={{
          status: { activeSeatId: viewerId, phase: "inspection", turn: 0, stateVersion: 0 },
          seats: [],
          zones: [],
        }}
        entities={entities}
        emptyLabel="Choose top or bottom"
        onClose={() => ui.setPeekOpen(false)}
        cardInspection={{ kind: "external" }}
        interactionStateFor={(entity) =>
          selected.includes(entity.id) ? { kind: "selected", actionCount: 1 } : { kind: "idle" }
        }
        classNames={{
          backdrop: "riftbound-inspection-layer",
          sheet: "riftbound-deck-peek" + (dragging ? " riftbound-peek-dragging" : ""),
        }}
        renderCard={(entity, visual) => (
          <RiftboundCardTarget
            id={"peek:" + entity.id}
            inspectable
            transformBehavior="overlay-only"
            aria-label={m.looked_at() + entity.title}
            aria-pressed={selected.includes(entity.id)}
            onClick={() => toggle(entity.id)}
            onDoubleClick={() => inspect(entity.id)}
            onContextMenu={(event) => {
              event.preventDefault();
              setContext({ id: entity.id, anchor: event.currentTarget });
            }}
          >
            <RiftboundPileReveal
              origin={{ player: viewerId, zone, edge: peek?.edge }}
              index={all.indexOf(entity.id)}
              entity={entity}
            >
              {visual}
            </RiftboundPileReveal>
          </RiftboundCardTarget>
        )}
        toolbarNote={
          <>
            <Select
              disabled={disabled}
              aria-label={m.inspected_pile()}
              size="xs"
              w={108}
              allowDeselect={false}
              comboboxProps={{ withinPortal: false }}
              value={zone}
              data={[
                { value: "deck", label: m.main_deck() },
                { value: "runeDeck", label: m.rune_deck() },
              ]}
              onChange={(value) => ui.setPeekZone(value === "runeDeck" ? "runeDeck" : "deck")}
            />
            <Button
              size="compact-sm"
              variant="light"
              leftSection={<IconArrowUp size={15} />}
              disabled={disabled}
              onClick={() => look("top", 1)}
            >
              {m.top()}
            </Button>
            <Button
              size="compact-sm"
              variant="light"
              leftSection={<IconArrowDown size={15} />}
              disabled={disabled}
              onClick={() => look("bottom", 1)}
            >
              {m.bottom()}
            </Button>
            <Tooltip label={m.look_at_one_more()}>
              <ActionIcon
                size="lg"
                variant="light"
                aria-label={m.look_at_more()}
                disabled={
                  disabled ||
                  cards.length >= Math.min(100, state.zoneOrder[`${viewerId}:${zone}`]?.length ?? 0)
                }
                onClick={() => look(peek?.edge ?? "top", Math.min(100, cards.length + 1))}
              >
                <IconPlus size={18} />
              </ActionIcon>
            </Tooltip>
          </>
        }
        inspectionActions={
          cards.length ? (
            <>
              <Tooltip
                label={selected.length === all.length ? m.clear_selection() : m.select_all()}
              >
                <ActionIcon
                  size="lg"
                  variant="subtle"
                  aria-label={m.select_all()}
                  onClick={() => ui.setPeekSelection(selected.length === all.length ? [] : all)}
                >
                  <IconSelectAll size={20} />
                </ActionIcon>
              </Tooltip>
              <span className="riftbound-peek-count" role="status">
                {selected.length} {m.selected()}
              </span>
              <Button
                size="compact-sm"
                disabled={disabled || !selected.length}
                onClick={() =>
                  zone === "runeDeck" ? channel(selected, false) : move(selected, "hand")
                }
              >
                {zone === "runeDeck" ? m.channel() : m.to_hand()}
              </Button>
              <Menu position="top-end" withinPortal={false}>
                <Menu.Target>
                  <ActionIcon
                    disabled={disabled}
                    size="lg"
                    variant="light"
                    aria-label={m.inspection_actions()}
                  >
                    <IconDots size={20} />
                  </ActionIcon>
                </Menu.Target>
                <Menu.Dropdown mah="calc(100dvh - 24px)" style={{ overflowY: "auto" }}>
                  {zone === "runeDeck" ? (
                    <Menu.Item
                      disabled={disabled || !selected.length}
                      onClick={() => channel(selected, true)}
                    >
                      {m.channel_ready()}
                    </Menu.Item>
                  ) : (
                    <>
                      <Menu.Item
                        disabled={disabled || !selected.length}
                        onClick={() => move(selected, "base")}
                      >
                        {m.play_to_base()}
                      </Menu.Item>
                      <Menu.Item
                        disabled={disabled || !selected.length}
                        onClick={() => move(selected, "discard")}
                      >
                        {m.to_trash()}
                      </Menu.Item>
                      <Menu.Item
                        disabled={disabled || !selected.length}
                        onClick={() => move(selected, "banished")}
                      >
                        {m.banish()}
                      </Menu.Item>
                    </>
                  )}
                  <Menu.Item
                    disabled={disabled || !selected.length}
                    leftSection={<IconArrowUp size={16} />}
                    onClick={() => move(selected, "deck", "top")}
                  >
                    {m.on_top()}
                  </Menu.Item>
                  <Menu.Item
                    disabled={disabled || !selected.length}
                    leftSection={<IconArrowDown size={16} />}
                    onClick={() => move(selected, "deck", "bottom")}
                  >
                    {m.recycle_selected()}
                  </Menu.Item>
                  <Menu.Divider />
                  <Menu.Item
                    disabled={disabled}
                    leftSection={<IconEye size={16} />}
                    onClick={() => reveal(selected.length ? selected : all, true)}
                  >
                    {selected.length ? m.reveal_selected() : m.reveal_all()}
                  </Menu.Item>
                  <Menu.Item
                    disabled={disabled}
                    onClick={() => reveal(selected.length ? selected : all, false)}
                  >
                    {selected.length ? m.revoke_selected() : m.revoke_all()}
                  </Menu.Item>
                  <Menu.Item disabled={disabled} onClick={recycleAll}>
                    {m.recycle_all_to_bottom()}
                  </Menu.Item>
                  {peek && (
                    <Menu.Item
                      disabled={disabled}
                      onClick={() => {
                        if (disabled) return;
                        ui.send([{ kind: "close_inspection", id: peek.id }]);
                        ui.setPeekSelection([]);
                        ui.setPeekOpen(false);
                      }}
                    >
                      {m.end_inspection()}
                    </Menu.Item>
                  )}
                  {zone === "deck" && (
                    <Group p="xs">
                      <Checkbox
                        size="xs"
                        disabled={disabled}
                        label={m.recycle_remainder()}
                        checked={recycle}
                        onChange={(event) => setRecycle(event.currentTarget.checked)}
                      />
                    </Group>
                  )}
                </Menu.Dropdown>
              </Menu>
            </>
          ) : undefined
        }
      />
      {context && contextEntity && (
        <CardContextMenu
          entity={contextEntity}
          actions={contextActions}
          mode={mode}
          onModeChange={setMode}
          open
          anchorElement={context.anchor}
          onOpenChange={(open) => {
            if (!open) setContext(null);
          }}
          onAction={(action) => {
            if (!disabled) contextChoices.find((choice) => choice.id === action.id)?.run();
          }}
          visualIdentity={{ hideDisabledActionsInQuickMode: true, actionsFirstOnMobile: true }}
        />
      )}
    </>
  );
}
