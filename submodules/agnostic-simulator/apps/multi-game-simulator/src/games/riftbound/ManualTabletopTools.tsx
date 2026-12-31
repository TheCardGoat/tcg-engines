import { ManualCardChoices } from "./RiftboundChoiceCard";
import { RiftboundPrimaryButton } from "./RiftboundPrimaryButton";
import { m } from "../../i18n/messages";
import { useRiftboundPresentation } from "./card-localization";
import { LegendChoiceEditor } from "./LegendChoiceEditor";
import { RiftboundCardTarget } from "./RiftboundCardTarget";
import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Group,
  NativeSelect,
  MultiSelect,
  NumberInput,
  Stack,
  Tabs,
  Text,
  TextInput,
} from "@mantine/core";
import {
  cardController,
  cardLocation,
  MANUAL_TOKEN_DEFINITIONS,
  planManualPayment,
  RIFTBOUND_POWER_TYPES,
  TABLE_ZONES,
  type ManualOperation,
  type RiftboundClientMatchStateV1,
  type RiftboundRunePool,
  type RiftboundTableZone,
} from "@tcg/riftbound-tabletop";
import type { ManualInteractions } from "./manual-interactions";
import { RiftboundCardFace as CardFace } from "./RiftboundCardFace";
import { TabletopActionButton, TabletopDie } from "@tcg/simulator-ui";
import { createPortal } from "react-dom";
import { RiftboundManualDecisionPanel } from "./RiftboundManualDecisionPanel";
import { IconArrowRight, IconCards, IconDice, IconFlag } from "@tabler/icons-react";

import "./manual-tabletop.css";
const LABELS = [
  "Buff",
  "Disarm",
  "Deflect",
  "Deathknell",
  "Shield",
  "Stunned",
  "Tank",
  "Empowered",
  "Ganking",
  "Assault",
  "Temporary",
  "Custom",
];
const number = (v: string | number) => (typeof v === "number" ? v : Number(v) || 0);
export function ManualTabletopTools({
  state,
  viewerId,
  selected,
  setSelected,
  interactions: ui,
  inspect,
  disabled,
  recover,
  sidebarActionsHost,
  closeMatchMenu,
  phone = false,
  consentPending = false,
}: {
  sidebarActionsHost?: HTMLElement | null;
  closeMatchMenu?: () => void;
  phone?: boolean;
  consentPending?: boolean;
  state: RiftboundClientMatchStateV1;
  viewerId: string;
  selected: string | null;
  setSelected: (id: string | null) => void;
  interactions: ManualInteractions;
  inspect: (id: string) => void;
  disabled: boolean;
  recover?: (direction: "rewind" | "forward") => void;
}) {
  const { entityFor, cardName } = useRiftboundPresentation();
  const own = Object.values(state.cards).filter(
    (c) => cardController(c) === viewerId && c.cardId !== "hidden",
  );
  const visible = Object.values(state.cards).filter(
    (card) => card.cardId !== "hidden" && card.id !== selected,
  );
  const c = selected ? state.cards[selected] : undefined;
  const name = (id: string) =>
    cardName(state.cards[id]?.cardId ?? "", state) ??
    state.manual?.chain.find((entry) => entry.id === id)?.text ??
    "Hidden card";
  const send = (...ops: ManualOperation[]) => ui.send(ops);
  const [zone, setZone] = useState<RiftboundTableZone>("base"),
    [top, setTop] = useState(false),
    [ready, setReady] = useState(false),
    [keep, setKeep] = useState(false);
  const [field, setField] = useState("play"),
    [text, setText] = useState(""),
    [count, setCount] = useState(1),
    [label, setLabel] = useState("Stunned");
  const [energy, setEnergy] = useState(0),
    [power, setPower] = useState<RiftboundRunePool["power"]>({}),
    [paymentError, setPaymentError] = useState<string | null>(null);
  const [die, setDie] = useState("6"),
    [source, setSource] = useState("");
  const [bulk, setBulk] = useState<string[]>([]);
  const [token, setToken] = useState(Object.keys(MANUAL_TOKEN_DEFINITIONS)[0]!);
  const [payment, setPayment] = useState<Extract<ManualOperation, { kind: "payment" }> | null>(
    null,
  );
  useEffect(() => {
    setPayment(null);
    setPaymentError(null);
  }, [state.manual?.revision, state.manual?.branchId, viewerId, ui.toolsOpen]);
  const [destinationSeat, setDestinationSeat] = useState(viewerId);
  useEffect(() => setDestinationSeat(viewerId), [viewerId]);
  const [audience, setAudience] = useState<string[]>(state.players);
  const seatsKey = state.players.join("\u0000");
  useEffect(() => setAudience(seatsKey.split("\u0000")), [seatsKey]);
  const [labelSlot, setLabelSlot] = useState(0);
  const [legendEditor, setLegendEditor] = useState(false);
  const [helperSource, setHelperSource] = useState("");
  const [declared, setDeclared] = useState(0);
  const [drawCount, setDrawCount] = useState(1),
    [carry, setCarry] = useState(true);
  const entries = state.manual?.chain ?? [],
    focus = state.manual?.focus;
  const phoneFocus = phone && !entries.length ? focus : undefined;
  const phoneEntry = phone ? entries.at(-1) : undefined;
  const approved = phoneEntry?.approvals.includes(viewerId);
  const canResolve =
    phoneEntry?.actorId === viewerId &&
    state.players.every((player) => phoneEntry.approvals.includes(player));
  const focusCommand = (command: "pass" | "optional" | "dismiss") => {
    if (focus)
      send({ kind: "focus", id: focus.id, field: focus.field, command, score: 0, draw: 0 });
  };
  const prefs = state.manual?.preferences[viewerId] ?? {
    stopAtBeginning: false,
    skipDraw: false,
    confirmHold: true,
    showXp: false,
  };
  const choose = (v: string) => {
    const next = TABLE_ZONES.find((z) => z === v);
    if (next) setZone(next);
  };
  const editAnnotation = (values: Partial<Extract<ManualOperation, { kind: "annotate" }>>) =>
    c &&
    send({
      kind: "annotate",
      cardId: c.id,
      might: c.mightOverride ?? null,
      buff: c.buff ?? 0,
      damage: c.counters.damage ?? 0,
      labels: c.labels ?? [],
      ...values,
    });
  const turnDetails = (
    <>
      {state.manual?.lastRoll && (
        <TabletopActionButton
          onClick={() => ui.open("table")}
          aria-label={`Last roll: ${state.manual.lastRoll.value} on d${state.manual.lastRoll.sides}`}
          title={`d${state.manual.lastRoll.sides}: ${state.manual.lastRoll.value}`}
        >
          <TabletopDie
            appearance="bare"
            className="riftbound-turn-secondary"
            label={`d${state.manual.lastRoll.sides}`}
            value={state.manual.lastRoll.value}
          >
            <IconDice size={16} aria-hidden="true" />
            {state.manual.lastRoll.value}
          </TabletopDie>
        </TabletopActionButton>
      )}
      {entries.length > 0 && (
        <TabletopActionButton
          onClick={() => ui.open("chain")}
          aria-label={`Chain, ${entries.length} entries`}
          title="Chain"
        >
          <span className="riftbound-turn-secondary">
            <IconCards size={16} aria-hidden="true" />
            {entries.length}
          </span>
        </TabletopActionButton>
      )}
      {focus && (
        <TabletopActionButton
          onClick={() => ui.open("table")}
          aria-label={`Focus: ${focus.holderId}`}
          title={`Focus: ${focus.holderId}`}
          icon={<IconFlag size={20} aria-hidden="true" />}
        />
      )}
    </>
  );
  return (
    <>
      <RiftboundManualDecisionPanel
        opened={!!ui.turnProposal}
        onClose={ui.dismissTurnProposal}
        title="Review turn helper"
      >
        {ui.turnProposal && (
          <Stack gap="sm">
            {ui.turnProposal.details.map((line, index) => (
              <Text size="sm" key={index}>
                {line}
              </Text>
            ))}
            {!ui.turnProposalCurrent && (
              <Alert color="yellow">The table changed. Review the turn again.</Alert>
            )}
            <Group>
              <Button
                disabled={disabled || !ui.turnProposalCurrent}
                onClick={ui.confirmTurnProposal}
              >
                Apply turn helper
              </Button>
              <Button
                variant="light"
                onClick={() => {
                  ui.dismissTurnProposal();
                  ui.open("table");
                }}
              >
                Edit steps
              </Button>
              <Button variant="subtle" onClick={ui.dismissTurnProposal}>
                Dismiss
              </Button>
            </Group>
          </Stack>
        )}
      </RiftboundManualDecisionPanel>
      {sidebarActionsHost &&
        createPortal(
          <Button
            variant="subtle"
            fullWidth
            onClick={() => {
              closeMatchMenu?.();
              ui.open("card");
            }}
          >
            Table actions
          </Button>,
          sidebarActionsHost,
        )}
      {consentPending ? (
        sidebarActionsHost &&
        createPortal(<Group gap="xs">{turnDetails}</Group>, sidebarActionsHost)
      ) : (
        <div className="riftbound-turn-controls" aria-label="Turn controls">
          {phoneEntry && (
            <RiftboundPrimaryButton
              className="riftbound-turn-action"
              data-revoke={(approved && !canResolve) || undefined}
              disabled={disabled}
              onClick={() =>
                canResolve
                  ? send({ kind: "chain_resolve", id: phoneEntry.id })
                  : send({ kind: "chain_approve", id: phoneEntry.id, approved: !approved })
              }
            >
              {canResolve ? m.resolve_effect() : approved ? m.revoke() : m.approve_effect()}
            </RiftboundPrimaryButton>
          )}
          {phoneFocus && (
            <RiftboundPrimaryButton
              className="riftbound-turn-action"
              disabled={disabled || phoneFocus.holderId !== viewerId}
              onClick={() => focusCommand("pass")}
              aria-keyshortcuts="W"
            >
              {phoneFocus.holderId === viewerId ? m.pass_focus() : m.open_opponent_focus()}
            </RiftboundPrimaryButton>
          )}
          <RiftboundPrimaryButton
            className={
              phoneFocus || phoneEntry ? "riftbound-turn-shortcut" : "riftbound-turn-action"
            }
            disabled={disabled || ui.turnWaiting}
            onClick={ui.advanceTurn}
            aria-label={ui.turnLabel}
            aria-keyshortcuts="Space"
            title={`${ui.turnLabel} · Space`}
          >
            <span className="riftbound-turn-action-content">
              <IconArrowRight size={24} aria-hidden="true" />
              <span>
                {ui.turnWaiting
                  ? "Waiting"
                  : ui.turnLabel === "Start your turn"
                    ? "Begin"
                    : ui.turnLabel === "End turn"
                      ? "End turn"
                      : "Continue"}
              </span>
            </span>
          </RiftboundPrimaryButton>
          {turnDetails}
        </div>
      )}
      {(ui.entryPreset !== "default" || ui.mode || ui.targeting) && (
        <div className="riftbound-gesture-hint" role="status">
          {ui.targeting
            ? `Choose ${ui.targetSource ? "target" : "source"} · Esc cancel`
            : ui.mode
              ? `${ui.mode.toUpperCase()} mode`
              : `${ui.entryPreset} entry`}
        </div>
      )}
      <div className="riftbound-chain-strip" aria-label="Declared chain">
        {entries.map((entry) =>
          entry.physicalCardId && state.cards[entry.physicalCardId] ? (
            <div
              key={entry.id}
              className="riftbound-physical-chain-entry"
              data-riftbound-source={entry.id}
            >
              <RiftboundCardTarget
                id={"card:" + entry.physicalCardId}
                inspectable={state.cards[entry.physicalCardId]!.cardId !== "hidden"}
                disabled={disabled || entry.actorId !== viewerId}
                transformBehavior="overlay-only"
                aria-label={entry.text + " · chain"}
                onMouseEnter={() => ui.observeHover(entry.physicalCardId!)}
                onClick={(event) =>
                  event.altKey ? ui.gesture(entry.physicalCardId!, event) : ui.open("chain")
                }
                onContextMenu={(event) => {
                  event.preventDefault();
                  ui.gesture(entry.physicalCardId!, event, true);
                }}
              >
                <CardFace
                  entity={entityFor(
                    state.cards[entry.physicalCardId]!,
                    state,
                    state.cards[entry.physicalCardId]!.cardId !== "hidden",
                  )}
                  as="div"
                  fill
                  fullImageChrome="edge-to-edge"
                />
              </RiftboundCardTarget>
              <span>
                {entry.approvals.length}/{state.players.length} ·{" "}
                {entry.repeat > 1 ? "×" + entry.repeat : ""}
                {entry.flow ? "Flow" : ""}
              </span>
            </div>
          ) : (
            <Button
              key={entry.id}
              size="compact-xs"
              data-riftbound-source={entry.id}
              onClick={() => ui.open("chain")}
              onContextMenu={(e) => {
                e.preventDefault();
                if (entry.physicalCardId) ui.gesture(entry.physicalCardId, e, true);
              }}
            >
              {entry.text}
            </Button>
          ),
        )}
      </div>
      <RiftboundManualDecisionPanel
        opened={ui.toolsOpen && !ui.turnProposal}
        onClose={() => ui.setToolsOpen(false)}
        title="Tabletop tools"
        className="riftbound-manual-tools"
      >
        <fieldset disabled={disabled} className="riftbound-manual-fieldset">
          <NativeSelect
            label="Play / drop entry preset"
            value={ui.entryPreset}
            onChange={(e) => {
              const value = e.currentTarget.value;
              if (
                value === "default" ||
                value === "ready" ||
                value === "exhausted" ||
                value === "hidden"
              )
                ui.setEntryPreset(value);
            }}
            data={[
              { value: "default", label: "Default: unit exhausted, gear ready; keep board state" },
              { value: "ready", label: "Ready" },
              { value: "exhausted", label: "Exhausted" },
              { value: "hidden", label: "Hidden (ready)" },
            ]}
            mb="sm"
          />
          <MultiSelect
            label="Reveal audience"
            data={state.players}
            value={audience}
            onChange={setAudience}
            mb="sm"
          />
          <Tabs value={ui.tab} onChange={ui.setTab} keepMounted={false}>
            <Tabs.List>
              <Tabs.Tab value="card">Card</Tabs.Tab>
              <Tabs.Tab value="piles">Piles</Tabs.Tab>
              <Tabs.Tab value="chain">Chain</Tabs.Tab>
              <Tabs.Tab value="payment">Pay</Tabs.Tab>
              <Tabs.Tab value="table">Table</Tabs.Tab>
            </Tabs.List>
            <Tabs.Panel value="card" pt="sm">
              <Stack gap="sm">
                <ManualCardChoices
                  label="Select a card"
                  state={state}
                  cards={own}
                  value={selected ?? ""}
                  onChange={(id) => setSelected(id || null)}
                />
                {c && (
                  <>
                    <Group>
                      <Button variant="light" onClick={() => inspect(c.id)}>
                        Inspect
                      </Button>
                      <Button onClick={() => ui.effect(c.id)}>Add effect</Button>
                    </Group>
                    <NativeSelect
                      label="Destination"
                      value={zone}
                      onChange={(e) => choose(e.currentTarget.value)}
                      data={TABLE_ZONES.map((z) => ({
                        value: z,
                        label: z === "discard" ? "Trash" : z,
                      }))}
                    />
                    <NativeSelect
                      label="Destination seat"
                      value={destinationSeat}
                      data={state.players}
                      disabled={["hand", "deck", "runeDeck", "discard", "banished"].includes(zone)}
                      onChange={(e) => setDestinationSeat(e.currentTarget.value)}
                    />
                    <Group>
                      <Checkbox
                        label="Deck top"
                        checked={top}
                        onChange={(e) => setTop(e.currentTarget.checked)}
                      />
                      <Checkbox
                        label="Enter ready"
                        checked={ready}
                        onChange={(e) => setReady(e.currentTarget.checked)}
                      />
                      <Checkbox
                        label="Keep annotations"
                        checked={keep}
                        onChange={(e) => setKeep(e.currentTarget.checked)}
                      />
                    </Group>
                    <Checkbox
                      label="Carry attached cards"
                      checked={carry}
                      onChange={(e) => setCarry(e.currentTarget.checked)}
                    />
                    <Button
                      disabled={disabled}
                      onClick={() =>
                        send({
                          kind: "move",
                          sources: [{ id: c.id, zone: c.zone, locationId: cardLocation(c) }],
                          zone,
                          locationId: destinationSeat,
                          placement: top ? "top" : "bottom",
                          ready,
                          hidden: false,
                          keepAnnotations: keep,
                          attachments: carry ? "carry" : "detach",
                        })
                      }
                    >
                      Move selected
                    </Button>
                    <Group grow>
                      <Button
                        color="red"
                        variant="light"
                        onClick={() => ui.move(c.id, "discard", true, true)}
                      >
                        Trash
                      </Button>
                      <Button variant="light" onClick={() => ui.move(c.id, "banished", true, true)}>
                        Banish
                      </Button>
                      <Button
                        variant="light"
                        onClick={() =>
                          send({ kind: "duplicate", cardId: c.id, id: crypto.randomUUID() })
                        }
                      >
                        Duplicate
                      </Button>
                    </Group>
                    {(prefs.showXp ||
                      state.cardDefinitions[c.cardId]?.cardType
                        .toLowerCase()
                        .includes("legend")) && (
                      <NumberInput
                        label="Legend XP"
                        min={0}
                        max={999}
                        value={c.counters.xp ?? 0}
                        onChange={(v) => ui.counter(c.id, "xp", number(v))}
                      />
                    )}
                    <NumberInput
                      label="Might override (blank = printed)"
                      value={c.mightOverride ?? ""}
                      min={0}
                      max={999}
                      onChange={(v) => editAnnotation({ might: v === "" ? null : number(v) })}
                    />
                    <Group grow>
                      <NumberInput
                        label="Temporary buff"
                        value={c.buff ?? 0}
                        min={-999}
                        max={999}
                        onChange={(v) => editAnnotation({ buff: number(v) })}
                      />
                      <NumberInput
                        label="Red counter"
                        value={c.counters.damage ?? 0}
                        min={0}
                        max={999}
                        onChange={(v) => editAnnotation({ damage: number(v) })}
                      />
                    </Group>
                    <NativeSelect
                      label="Label wheel"
                      value={label}
                      onChange={(e) => setLabel(e.currentTarget.value)}
                      data={LABELS}
                    />
                    {label === "Custom" && (
                      <TextInput
                        label="Custom label"
                        maxLength={24}
                        value={text}
                        onChange={(e) => setText(e.currentTarget.value)}
                      />
                    )}
                    {(c.labels?.length ?? 0) >= 3 && (
                      <NativeSelect
                        label="Label to replace"
                        value={String(labelSlot)}
                        data={(c.labels ?? []).map((l, index) => ({
                          value: String(index),
                          label: l.text,
                        }))}
                        onChange={(e) => setLabelSlot(Number(e.currentTarget.value))}
                      />
                    )}
                    <NumberInput
                      label="Label count"
                      value={count}
                      min={1}
                      max={99}
                      onChange={(v) => setCount(number(v))}
                    />
                    <Group>
                      <Button
                        onClick={() =>
                          editAnnotation({
                            labels:
                              (c.labels?.length ?? 0) < 3
                                ? [
                                    ...(c.labels ?? []),
                                    { text: label === "Custom" ? text : label, count },
                                  ]
                                : (c.labels ?? []).map((entry, i) =>
                                    i === labelSlot
                                      ? { text: label === "Custom" ? text : label, count }
                                      : entry,
                                  ),
                          })
                        }
                      >
                        {(c.labels?.length ?? 0) >= 3 ? "Replace chosen label" : "Add label"}
                      </Button>
                      {c.labels?.map((l, i) => (
                        <Button
                          key={i}
                          variant="subtle"
                          onClick={() =>
                            editAnnotation({ labels: c.labels?.filter((_, j) => j !== i) })
                          }
                        >
                          {l.text} {l.count ?? ""} ×
                        </Button>
                      ))}
                    </Group>
                    <NativeSelect
                      label="Give control"
                      value={cardController(c)}
                      onChange={(e) =>
                        send({ kind: "control", cardId: c.id, controllerId: e.currentTarget.value })
                      }
                      data={state.players}
                    />
                    <ManualCardChoices
                      label="Equip / attach to"
                      state={state}
                      cards={own.filter((a) => a.id !== c.id)}
                      value={c.attachedTo ?? ""}
                      onChange={(id) =>
                        send({ kind: "attach", cardId: c.id, targetId: id || undefined })
                      }
                    />
                    <Group>
                      <Button
                        variant="light"
                        onClick={() => send({ kind: "reveal", cardIds: [c.id], audience })}
                      >
                        Reveal to table
                      </Button>
                      <Button
                        variant="light"
                        onClick={() => send({ kind: "reveal", cardIds: [c.id], audience: [] })}
                      >
                        Revoke reveal
                      </Button>
                    </Group>
                    {c.zone === "runes" && (
                      <Button
                        variant="light"
                        onClick={() =>
                          ui.send(
                            [
                              {
                                kind: "move",
                                sources: [{ id: c.id, zone: c.zone, locationId: cardLocation(c) }],
                                zone: "runeDeck",
                                locationId: c.ownerId,
                                placement: "bottom",
                                ready: true,
                                hidden: true,
                                keepAnnotations: false,
                              },
                              {
                                kind: "payment",
                                energy: 0,
                                power: {},
                                exhaust: [],
                                recycle: [],
                                declaredEnergy: 1,
                                declaredPower: {},
                                note: "Human-declared recycle for 1 Energy",
                              },
                            ],
                            "recycled rune for declared floating Energy",
                          )
                        }
                      >
                        Recycle for 1 declared Energy
                      </Button>
                    )}
                    <details>
                      <summary>Source helpers and agreed corrections</summary>
                      <Button variant="light" onClick={() => setLegendEditor(!legendEditor)}>
                        Choose legend · Neeko
                      </Button>
                      {legendEditor && (
                        <LegendChoiceEditor
                          key={c.id}
                          value={c.legendChoice ?? ""}
                          onChoose={(name) => send({ kind: "choose_legend", cardId: c.id, name })}
                        />
                      )}
                      <Stack gap="xs">
                        <ManualCardChoices
                          label="Helper source"
                          state={state}
                          cards={visible}
                          value={helperSource}
                          onChange={setHelperSource}
                        />
                        <Button
                          disabled={!helperSource}
                          onClick={() =>
                            send({
                              kind: "move",
                              sources: [{ id: c.id, zone: c.zone, locationId: cardLocation(c) }],
                              zone: "banished",
                              locationId: c.ownerId,
                              placement: "top",
                              ready: true,
                              hidden: false,
                              keepAnnotations: false,
                              linkSourceId: helperSource,
                            })
                          }
                        >
                          Banish linked to source · Dockside
                        </Button>
                        <Button
                          disabled={!["banished", "discard"].includes(c.zone)}
                          onClick={() =>
                            send({
                              kind: "move",
                              sources: [{ id: c.id, zone: c.zone, locationId: cardLocation(c) }],
                              zone: "base",
                              locationId: viewerId,
                              placement: "top",
                              ready,
                              hidden: false,
                              keepAnnotations: false,
                            })
                          }
                        >
                          Play from Banished / Trash · Dockside / Kharox
                        </Button>
                        <Button
                          onClick={() => {
                            const labels = [...(c.labels ?? [])];
                            if (labels.length >= 3) return;
                            const annotation: ManualOperation = {
                              kind: "annotate",
                              cardId: c.id,
                              might: c.mightOverride ?? null,
                              buff: c.buff ?? 0,
                              damage: c.counters.damage ?? 0,
                              labels: [...labels, { text: "Empowered" }],
                            };
                            ui.send(
                              payment ? [payment, annotation] : [annotation],
                              "declared Empower",
                            );
                            setPayment(null);
                          }}
                        >
                          Empower · pay prepared cost if present
                        </Button>
                        <Button
                          disabled={!own.some((a) => a.sourceId === c.id)}
                          onClick={() => {
                            const linked = own.filter((a) => a.sourceId === c.id);
                            ui.send(
                              [
                                {
                                  kind: "move",
                                  sources: linked.map((a) => ({
                                    id: a.id,
                                    zone: a.zone,
                                    locationId: cardLocation(a),
                                  })),
                                  zone,
                                  locationId: viewerId,
                                  placement: top ? "top" : "bottom",
                                  ready,
                                  hidden: false,
                                  keepAnnotations: false,
                                },
                              ],
                              "declared linked-card cleanup",
                            );
                          }}
                        >
                          Return linked group to {zone}
                        </Button>
                        <Text size="xs">
                          These apply only the selected movement, link, annotation and optional
                          prepared payment. No printed ability is executed.
                        </Text>
                      </Stack>
                    </details>
                    <Text size="xs">
                      Source helpers: choose a source for linked banish/return, or declare a unit
                      override for animated gear. Movement and payment remain explicit.
                    </Text>
                    <ManualCardChoices
                      label="Linked source / chosen legend"
                      state={state}
                      cards={visible}
                      value={c.sourceId ?? ""}
                      onChange={(id) =>
                        send({ kind: "source_link", cardId: c.id, sourceId: id || undefined })
                      }
                    />
                    <Button
                      variant="light"
                      onClick={() =>
                        send({
                          kind: "source_link",
                          cardId: c.id,
                          sourceId: c.sourceId,
                          unitMight: count,
                        })
                      }
                    >
                      Animate as unit · {count} might
                    </Button>
                    {c.animationOverride && (
                      <Button
                        variant="light"
                        onClick={() =>
                          send({
                            kind: "source_link",
                            cardId: c.id,
                            sourceId: c.sourceId,
                            unitMight: null,
                          })
                        }
                      >
                        Restore printed type / might
                      </Button>
                    )}
                  </>
                )}
                <NativeSelect
                  label="Token"
                  value={token}
                  onChange={(e) => setToken(e.currentTarget.value)}
                  data={Object.entries(MANUAL_TOKEN_DEFINITIONS).map(([value, d]) => ({
                    value,
                    label: d.name,
                  }))}
                />
                <Button
                  onClick={() =>
                    send({
                      kind: "token",
                      id: crypto.randomUUID(),
                      cardId: token,
                      zone: "base",
                      locationId: viewerId,
                      sourceId: c?.id,
                    })
                  }
                >
                  Create token in base
                </Button>
                <details>
                  <summary>Group move</summary>
                  <Stack gap="xs">
                    <ManualCardChoices
                      multiple
                      label="Group move"
                      state={state}
                      cards={own}
                      value={bulk}
                      onChange={setBulk}
                    />
                    <Button
                      disabled={!bulk.length}
                      onClick={() => {
                        send({
                          kind: "move",
                          sources: bulk.flatMap((id) => {
                            const c = state.cards[id];
                            return c ? [{ id, zone: c.zone, locationId: cardLocation(c) }] : [];
                          }),
                          zone,
                          locationId: destinationSeat,
                          placement: top ? "top" : "bottom",
                          ready,
                          hidden: false,
                          keepAnnotations: keep,
                          attachments: carry ? "carry" : "detach",
                        });
                        setBulk([]);
                      }}
                    >
                      Move group to {zone}
                    </Button>
                  </Stack>
                </details>
              </Stack>
            </Tabs.Panel>
            <Tabs.Panel value="piles" pt="sm">
              <Stack gap="sm">
                <Group>
                  <Button
                    onClick={() =>
                      ui.gesture(state.zoneOrder[`${viewerId}:deck`]?.at(-1) ?? "", {
                        shiftKey: false,
                        ctrlKey: false,
                        altKey: false,
                        metaKey: false,
                      })
                    }
                  >
                    Draw
                  </Button>
                  <Button
                    variant="light"
                    onClick={() =>
                      send({
                        kind: "reveal",
                        cardIds: own.filter((c) => c.zone === "hand").map((c) => c.id),
                        audience,
                      })
                    }
                  >
                    Reveal hand
                  </Button>
                  <Button
                    variant="light"
                    onClick={() =>
                      send({
                        kind: "reveal",
                        cardIds: own.filter((c) => c.zone === "hand").map((c) => c.id),
                        audience: [],
                      })
                    }
                  >
                    Hide hand
                  </Button>
                </Group>
                <NumberInput
                  label="Draw / channel count"
                  value={drawCount}
                  min={1}
                  max={100}
                  onChange={(v) => setDrawCount(number(v))}
                />
                <Group>
                  <Button onClick={() => ui.draw(drawCount)}>Draw {drawCount}</Button>
                  <Button onClick={() => ui.channel(drawCount, true)}>Channel exhausted</Button>
                  <Button onClick={() => ui.channel(drawCount, false)}>Channel ready</Button>
                </Group>
                <Button
                  variant="light"
                  onClick={() => {
                    ui.setToolsOpen(false);
                    ui.open("piles");
                  }}
                >
                  Browse deck
                </Button>
              </Stack>
            </Tabs.Panel>
            <Tabs.Panel value="chain" pt="sm">
              <Stack gap="sm">
                <TextInput
                  label="Declared effect"
                  value={text}
                  maxLength={200}
                  onChange={(e) => setText(e.currentTarget.value)}
                />
                <Button
                  disabled={!text.trim()}
                  onClick={() =>
                    send({
                      kind: "chain_add",
                      id: crypto.randomUUID(),
                      sourceId: selected ?? undefined,
                      text,
                    })
                  }
                >
                  Add effect
                </Button>
                {[...entries].reverse().map((entry, index) => (
                  <section className="riftbound-chain-entry" key={entry.id}>
                    <Text fw={600}>{entry.text}</Text>
                    <Text size="xs">
                      {entry.actorId === viewerId ? "You" : "Opponent"} · {entry.repeat} repeats ·{" "}
                      {entry.approvals.length}/{state.players.length} approved
                    </Text>
                    <Group>
                      <Button
                        size="compact-xs"
                        onClick={() =>
                          send({
                            kind: "chain_approve",
                            id: entry.id,
                            approved: !entry.approvals.includes(viewerId),
                          })
                        }
                      >
                        Approve / revoke · A
                      </Button>
                      {index === 0 && (
                        <Button
                          size="compact-xs"
                          disabled={
                            disabled ||
                            entry.actorId !== viewerId ||
                            !state.players.every((id) => entry.approvals.includes(id))
                          }
                          title={
                            entry.actorId !== viewerId
                              ? "The author resolves this entry"
                              : !state.players.every((id) => entry.approvals.includes(id))
                                ? "All players must approve before resolving"
                                : "Resolve approved entry"
                          }
                          onClick={() => send({ kind: "chain_resolve", id: entry.id })}
                        >
                          Resolve · S
                        </Button>
                      )}
                    </Group>
                    {entry.actorId === viewerId && (
                      <>
                        <NumberInput
                          label="Repeat"
                          min={1}
                          max={99}
                          value={entry.repeat}
                          onChange={(v) =>
                            send({
                              kind: "chain_edit",
                              id: entry.id,
                              repeat: number(v),
                              flow: entry.flow,
                              destination: entry.destination,
                              placement: entry.placement,
                            })
                          }
                        />
                        <Checkbox
                          label="Flow declared"
                          checked={entry.flow}
                          onChange={(e) =>
                            send({
                              kind: "chain_edit",
                              id: entry.id,
                              repeat: entry.repeat,
                              flow: e.currentTarget.checked,
                              destination: entry.destination,
                              placement: entry.placement,
                            })
                          }
                        />
                        <NativeSelect
                          label="Physical card destination"
                          value={entry.destination}
                          data={TABLE_ZONES}
                          onChange={(e) => {
                            const dest = TABLE_ZONES.find((z) => z === e.currentTarget.value);
                            if (dest)
                              send({
                                kind: "chain_edit",
                                id: entry.id,
                                repeat: entry.repeat,
                                flow: entry.flow,
                                destination: dest,
                                placement: entry.placement,
                              });
                          }}
                        />
                        {entry.destination === "deck" && (
                          <Checkbox
                            label="Resolve to deck bottom"
                            checked={entry.placement === "bottom"}
                            onChange={(e) =>
                              send({
                                kind: "chain_edit",
                                id: entry.id,
                                repeat: entry.repeat,
                                flow: entry.flow,
                                destination: entry.destination,
                                placement: e.currentTarget.checked ? "bottom" : "top",
                              })
                            }
                          />
                        )}
                      </>
                    )}
                  </section>
                ))}
                <Text size="xs">
                  Resolve removes the entry and moves its physical card. Apply the declared effects
                  yourself.
                </Text>
              </Stack>
            </Tabs.Panel>
            <Tabs.Panel value="payment" pt="sm">
              <Stack gap="sm">
                <Text size="sm">
                  Declare a cost. Auto Pay prepares sources; committing pays without playing a card.
                </Text>
                <NumberInput
                  label="Energy cost"
                  value={energy}
                  min={0}
                  max={99}
                  onChange={(v) => {
                    setEnergy(number(v));
                    setPayment(null);
                  }}
                />
                <div className="riftbound-power-inputs">
                  {RIFTBOUND_POWER_TYPES.map((domain) => (
                    <NumberInput
                      key={domain}
                      label={domain}
                      value={power[domain] ?? 0}
                      min={0}
                      max={99}
                      onChange={(v) => {
                        setPower({ ...power, [domain]: number(v) });
                        setPayment(null);
                      }}
                    />
                  ))}
                </div>
                <Button
                  onClick={() => {
                    try {
                      setPayment(planManualPayment(state, viewerId, energy, power));
                      setPaymentError(null);
                    } catch (e) {
                      setPaymentError(e instanceof Error ? e.message : "Cannot prepare payment");
                      setPayment(null);
                    }
                  }}
                >
                  Auto Pay · preview
                </Button>
                {paymentError && <Alert color="red">{paymentError}</Alert>}
                {payment && (
                  <>
                    <ManualCardChoices
                      multiple
                      label="Runes to exhaust"
                      state={state}
                      cards={own.filter((card) => card.zone === "runes")}
                      value={payment.exhaust}
                      onChange={(exhaust) => setPayment({ ...payment, exhaust })}
                    />
                    <ManualCardChoices
                      multiple
                      label="Runes to recycle"
                      state={state}
                      cards={own.filter((card) => card.zone === "runes")}
                      value={payment.recycle}
                      onChange={(recycle) => setPayment({ ...payment, recycle })}
                    />
                    <Text size="sm">
                      Exhaust: {payment.exhaust.map(name).join(", ") || "none"}
                      <br />
                      Recycle: {payment.recycle.map(name).join(", ") || "none"}
                    </Text>
                    <Button
                      onClick={() => {
                        send(payment);
                        setPayment(null);
                      }}
                    >
                      Commit payment
                    </Button>
                  </>
                )}
                <details>
                  <summary>Declare other sources / overrides</summary>
                  <Stack gap="xs">
                    <TextInput
                      label="Source / cost adjustment note"
                      value={text}
                      onChange={(e) => setText(e.currentTarget.value)}
                    />
                    <NumberInput
                      label="Energy from declared source"
                      value={declared}
                      min={0}
                      max={99}
                      onChange={(v) => setDeclared(number(v))}
                    />
                    <Button
                      onClick={() =>
                        send({
                          kind: "payment",
                          energy,
                          power,
                          exhaust: [],
                          recycle: [],
                          declaredEnergy: declared,
                          declaredPower: {},
                          note: text,
                        })
                      }
                    >
                      Pay from floating and declared resources
                    </Button>
                  </Stack>
                </details>
                <Text size="xs">
                  Use the rune widget to edit floating resources. Play remains available even if you
                  choose not to pay here.
                </Text>
              </Stack>
            </Tabs.Panel>
            <Tabs.Panel value="table" pt="sm">
              <Stack gap="sm">
                <NativeSelect
                  label="Battlefield"
                  value={field}
                  data={[
                    { value: "play", label: "Battlefield 1" },
                    { value: "battlefieldTwo", label: "Battlefield 2" },
                    { value: "battlefieldThree", label: "Battlefield 3" },
                  ]}
                  onChange={(e) => setField(e.currentTarget.value)}
                />
                <Group>
                  <Button
                    disabled={!!focus}
                    onClick={() =>
                      send({
                        kind: "focus",
                        id: crypto.randomUUID(),
                        field,
                        command: "open",
                        score: 0,
                        draw: 0,
                      })
                    }
                  >
                    Declare focus · W
                  </Button>
                  <Button
                    variant="light"
                    onClick={() =>
                      send({
                        kind: "field",
                        field,
                        controllerId: viewerId,
                        brush: text || undefined,
                      })
                    }
                  >
                    Set control / brush
                  </Button>
                </Group>
                <NativeSelect
                  label="Field controller"
                  value={state.manual?.fields[field]?.controllerId ?? ""}
                  data={[
                    { value: "", label: "Unclaimed" },
                    ...state.players.map((id) => ({ value: id, label: id })),
                  ]}
                  onChange={(e) =>
                    send({
                      kind: "field",
                      field,
                      controllerId: e.currentTarget.value || undefined,
                      brush: state.manual?.fields[field]?.brush,
                    })
                  }
                />
                <Button
                  variant="light"
                  onClick={() =>
                    send({
                      kind: "field",
                      field,
                      controllerId: state.manual?.fields[field]?.controllerId,
                      brush: state.manual?.fields[field]?.brush ? undefined : "Brush",
                    })
                  }
                >
                  Toggle Brush
                </Button>
                <TextInput
                  label="Brush marker"
                  maxLength={24}
                  value={text}
                  onChange={(e) => setText(e.currentTarget.value)}
                />
                {focus && (
                  <>
                    <Text>
                      Focus: {focus.holderId === viewerId ? "You" : "Opponent"} · {focus.stage}
                    </Text>
                    <Group>
                      {(["pass", "optional", "dismiss"] as const).map((command) => (
                        <Button
                          key={command}
                          variant="light"
                          disabled={
                            disabled ||
                            (command === "pass"
                              ? focus.holderId !== viewerId
                              : command === "dismiss"
                                ? focus.actorId !== viewerId
                                : false)
                          }
                          title={
                            command === "pass" && focus.holderId !== viewerId
                              ? "The focus holder must pass"
                              : command === "dismiss" && focus.actorId !== viewerId
                                ? "Only the initiator can dismiss"
                                : undefined
                          }
                          onClick={() => focusCommand(command)}
                        >
                          {command}
                        </Button>
                      ))}
                    </Group>
                    <Group>
                      {[
                        { label: "Conquer", score: 0, draw: 0 },
                        { label: "Conquer + Score", score: 1, draw: 0 },
                        { label: "Conquer + Draw", score: 0, draw: 1 },
                      ].map((o) => (
                        <Button
                          key={o.label}
                          disabled={disabled || focus.actorId !== viewerId || entries.length > 0}
                          title={
                            focus.actorId !== viewerId
                              ? "Only the initiator can confirm conquest"
                              : entries.length > 0
                                ? "Resolve the chain before confirming conquest"
                                : undefined
                          }
                          onClick={() =>
                            send({
                              kind: "focus",
                              id: focus.id,
                              field: focus.field,
                              command: "conquer",
                              score: o.score,
                              draw: o.draw,
                            })
                          }
                        >
                          {o.label}
                        </Button>
                      ))}
                    </Group>
                  </>
                )}
                <NumberInput
                  label="Your score (manual correction)"
                  value={state.scores?.[viewerId] ?? 0}
                  min={0}
                  max={99}
                  onChange={(v) => send({ kind: "score", playerId: viewerId, value: number(v) })}
                />
                <Group grow>
                  <NumberInput
                    label="Routine draw"
                    min={0}
                    max={100}
                    value={ui.routineOptions.draw}
                    onChange={(v) =>
                      ui.setRoutineOptions({ ...ui.routineOptions, draw: number(v) })
                    }
                  />
                  <NumberInput
                    label="Routine channel"
                    min={0}
                    max={100}
                    value={ui.routineOptions.channel}
                    onChange={(v) =>
                      ui.setRoutineOptions({ ...ui.routineOptions, channel: number(v) })
                    }
                  />
                </Group>
                <Checkbox
                  label="Ready my board cards"
                  checked={ui.routineOptions.readyBoard}
                  onChange={(e) =>
                    ui.setRoutineOptions({
                      ...ui.routineOptions,
                      readyBoard: e.currentTarget.checked,
                    })
                  }
                />
                <Checkbox
                  label="Clear my resource pool"
                  checked={ui.routineOptions.clearPool}
                  onChange={(e) =>
                    ui.setRoutineOptions({
                      ...ui.routineOptions,
                      clearPool: e.currentTarget.checked,
                    })
                  }
                />
                <NumberInput
                  label="Confirmed hold points to add"
                  min={0}
                  max={99}
                  value={ui.routineOptions.holdPoints}
                  onChange={(v) =>
                    ui.setRoutineOptions({ ...ui.routineOptions, holdPoints: number(v) })
                  }
                />
                <Checkbox
                  label="Clear my temporary buff and red counters"
                  checked={ui.routineOptions.clearBuffs}
                  onChange={(e) =>
                    ui.setRoutineOptions({
                      ...ui.routineOptions,
                      clearBuffs: e.currentTarget.checked,
                    })
                  }
                />
                <Group>
                  <Button disabled={ui.turnWaiting} onClick={ui.advanceTurn}>
                    {ui.turnLabel} · Space
                  </Button>
                  <Button
                    variant="light"
                    onClick={() =>
                      send({
                        kind: "extra_turn",
                        playerId: viewerId,
                        sourceId: entries.at(-1)?.id,
                        enabled: !state.manual?.extraTurns.includes(viewerId),
                      })
                    }
                  >
                    Toggle extra turn
                  </Button>
                </Group>
                {(["stopAtBeginning", "skipDraw", "confirmHold", "showXp"] as const).map((key) => (
                  <Checkbox
                    key={key}
                    label={
                      {
                        stopAtBeginning: "Stop at beginning",
                        skipDraw: "Skip draw",
                        confirmHold: "Confirm hold points manually",
                        showXp: "Show legend XP",
                      }[key]
                    }
                    checked={prefs[key]}
                    onChange={(e) =>
                      send({ kind: "preferences", ...prefs, [key]: e.currentTarget.checked })
                    }
                  />
                ))}
                <NativeSelect
                  label="Emote"
                  value={ui.emote}
                  data={["👍", "👋", "🤔", "😅", "👏", "❤️"]}
                  onChange={(e) => ui.setEmote(e.currentTarget.value)}
                />
                <Button
                  variant="light"
                  onClick={() =>
                    send({
                      kind: "signal",
                      id: crypto.randomUUID(),
                      signal: "emote",
                      x: 0.5,
                      y: 0.5,
                      label: ui.emote,
                    })
                  }
                >
                  Show emote · hold E
                </Button>
                <Button
                  variant="light"
                  onClick={() =>
                    send({
                      kind: "signal",
                      id: crypto.randomUUID(),
                      signal: "ping",
                      x: 0.5,
                      y: 0.5,
                      label: "",
                    })
                  }
                >
                  Ping center · hold P to point
                </Button>
                <ManualCardChoices
                  label="Arrow source"
                  state={state}
                  cards={own}
                  value={source}
                  onChange={setSource}
                />
                {entries.map((entry) => (
                  <Button
                    key={entry.id}
                    variant={entry.id === source ? "filled" : "light"}
                    onClick={() => setSource(entry.id === source ? "" : entry.id)}
                  >
                    {entry.text}
                  </Button>
                ))}
                <Group>
                  <Button
                    onClick={() => {
                      ui.setToolsOpen(false);
                      ui.targetFrom(source || null);
                    }}
                  >
                    Add target arrow · T
                  </Button>
                  <Button
                    variant="light"
                    onClick={() => send({ kind: "arrow", id: crypto.randomUUID(), clearAll: true })}
                  >
                    Clear my arrows
                  </Button>
                </Group>
                <Button
                  variant="light"
                  disabled={!source}
                  onClick={() =>
                    send({ kind: "arrow", id: crypto.randomUUID(), clearSource: source })
                  }
                >
                  Clear arrows from selected source
                </Button>
                {state.manual?.arrows.map((a) => (
                  <Button
                    key={a.id}
                    size="compact-xs"
                    variant="subtle"
                    onClick={() => send({ kind: "arrow", id: a.id })}
                  >
                    {name(a.source)} → {name(a.target)} ×
                  </Button>
                ))}
                <Group>
                  <NativeSelect
                    label="Die"
                    value={die}
                    data={["2", "4", "6", "8", "10", "12", "20"]}
                    onChange={(e) => setDie(e.currentTarget.value)}
                  />
                  <Button onClick={() => send({ kind: "roll", sides: Number(die), value: 1 })}>
                    Roll · Shift R
                  </Button>
                  <Text role="status">
                    {state.manual?.lastRoll
                      ? `d${state.manual.lastRoll.sides}: ${state.manual.lastRoll.value}`
                      : ""}
                  </Text>
                </Group>
                <Group>
                  <Button disabled={!recover} onClick={() => recover?.("rewind")}>
                    Rewind · R
                  </Button>
                  <Button disabled={!recover} onClick={() => recover?.("forward")}>
                    Forward
                  </Button>
                </Group>
                <details>
                  <summary>Mouse and keyboard help</summary>
                  <Text size="sm">
                    D draw · hand click play · board click ready/exhaust · right-click Trash · Mod
                    right-click Banish · Shift-click add effect · A approve · S resolve · Space turn
                    routine · Alt-click select · hold C/B/L for annotations · R Rewind · Mod
                    Backspace Forward. Drag to deck bottom; hold Shift for top. Shift-drop Trash
                    banishes. Tools provides explicit controls for touch and keyboard.
                  </Text>
                </details>
              </Stack>
            </Tabs.Panel>
          </Tabs>
        </fieldset>
      </RiftboundManualDecisionPanel>
    </>
  );
}
