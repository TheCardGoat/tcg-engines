import { useEffect, useRef, useState, type MouseEvent } from "react";
import { m } from "../../i18n/messages";
import {
  basicRuneDomain,
  cardController,
  cardLocation,
  manualBranch,
  manualRevision,
  prepareTabletopHelper,
  helperIsCurrent,
  type TabletopHelperProposal,
  type ManualOperation,
  type RiftboundClientMatchStateV1,
  type RiftboundClientMatchActionInputV1,
  type RiftboundTableZone,
} from "@tcg/riftbound-tabletop";
function tabletopModifier(event: { metaKey: boolean; ctrlKey: boolean }) {
  const apple = typeof navigator !== "undefined" && /Mac|iPhone|iPad|iPod/.test(navigator.platform);
  return apple ? event.metaKey : event.ctrlKey;
}
export type CardGesture = (
  id: string,
  event: Pick<MouseEvent, "shiftKey" | "altKey" | "ctrlKey" | "metaKey">,
  secondary?: boolean,
) => void;
export const MANUAL_LABEL_WHEEL = [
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
] as const;
export const MANUAL_EMOTES = ["👍", "👋", "🤔", "👏", "❤️", "😅"] as const;
export const MANUAL_DICE = [4, 6, 8, 10, 12, 20] as const;
export function useManualInteractions({
  state,
  viewerId,
  disabled,
  pending = false,
  consentPending = false,
  dispatch,
  selected,
  setSelected,
  inspect,
  recover,
}: {
  state: RiftboundClientMatchStateV1;
  viewerId: string;
  disabled: boolean;
  pending?: boolean;
  consentPending?: boolean;
  dispatch: (a: RiftboundClientMatchActionInputV1) => void;
  selected: string | null;
  setSelected: (id: string | null) => void;
  inspect: (id: string) => void;
  recover?: (direction: "rewind" | "forward") => void;
}) {
  const [entryPreset, setEntryPreset] = useState<"default" | "ready" | "exhausted" | "hidden">(
    "default",
  );
  const [toolsOpen, setToolsOpen] = useState(false),
    [tab, setTab] = useState<string | null>("card");
  const [peekOpen, setPeekOpen] = useState(false);
  const [peekZone, setPeekZone] = useState<"deck" | "runeDeck">("deck");
  const [peekSelection, setPeekSelection] = useState<string[]>([]);
  const [targeting, setTargeting] = useState(false),
    [targetSource, setTargetSource] = useState<string | null>(null),
    [emote, setEmote] = useState("👍");
  const [routineOptions, setRoutineOptions] = useState({
    draw: 1,
    channel: 2,
    holdPoints: 0,
    clearBuffs: false,
    readyBoard: true,
    clearPool: true,
  });
  const [turnProposal, setTurnProposal] = useState<TabletopHelperProposal | null>(null);
  const [activeField, setActiveField] = useState("play");
  const [mode, setMode] = useState<string | null>(null);
  const [counterKind, setCounterKind] = useState<"white" | "red">("red");
  const [labelIndex, setLabelIndex] = useState(5);
  const [labelReplacement, setLabelReplacement] = useState<{
    cardId: string;
    label: { text: string; count?: number };
  } | null>(null);
  const [wheelAnchor, setWheelAnchor] = useState({ x: 360, y: 300 });
  const pointerAt = useRef({ x: 360, y: 300 });
  const [wheelCard, setWheelCard] = useState<string | null>(null);
  const pointerType = useRef("mouse");
  const hoveredCard = useRef<string | null>(null);
  const modifiers = useRef({ shift: false, mod: false });
  const branch = manualBranch(state);
  const interactionLocked = disabled && !pending;
  useEffect(() => {
    setMode(null);
    setTargeting(false);
    setTargetSource(null);
    setLabelReplacement(null);
    setWheelCard(null);
    setToolsOpen(false);
    setPeekOpen(false);
    setPeekSelection([]);
    setTurnProposal(null);
  }, [branch, viewerId, interactionLocked]);
  useEffect(() => {
    if (!disabled) return;
    // Saving suspends commands, but must not dismiss multi-step tools or inspections.
    setMode(null);
    setTargeting(false);
    setTargetSource(null);
    setLabelReplacement(null);
    setWheelCard(null);
  }, [disabled]);
  const send = (operations: ManualOperation[], declaration?: string) => {
    if (!disabled)
      dispatch({
        type: "tabletop",
        expectedRevision: manualRevision(state),
        branchId: manualBranch(state),
        operations,
        declaration,
      });
  };
  const open = (nextTab: string, id?: string) => {
    if (id) setSelected(id);
    if (nextTab === "piles") {
      const zone = id ? state.cards[id]?.zone : undefined;
      const latest = Object.values(state.manual?.inspections ?? {})
        .filter((i) => i.actorId === viewerId)
        .at(-1)?.zone;
      setPeekZone(zone === "runeDeck" || zone === "deck" ? zone : (latest ?? "deck"));
      setSelected(null);
      setPeekOpen(true);
      setToolsOpen(false);
      return;
    }
    setPeekOpen(false);
    setTab(nextTab);
    setToolsOpen(true);
  };
  const move = (
    id: string,
    zone: RiftboundTableZone,
    top = modifiers.current.shift,
    ready?: boolean,
    preset = entryPreset,
  ) => {
    const c = state.cards[id];
    if (!c || cardController(c) !== viewerId || disabled) return false;
    const boardEntry = ["base", "play", "battlefieldTwo", "battlefieldThree"].includes(zone);
    const fromPrivate = ["hand", "champion", "deck", "runeDeck"].includes(c.zone);
    const defaultReady = !boardEntry
      ? true
      : fromPrivate
        ? (state.cardDefinitions[c.cardId]?.cardType.toLowerCase().includes("gear") ?? false)
        : c.rotation % 180 === 0;
    const chosenReady =
      ready ??
      (boardEntry && preset !== "default"
        ? preset === "ready" || preset === "hidden"
        : defaultReady);
    const sources = (peekSelection.includes(id) ? peekSelection : [id]).filter(
      (source) => state.cards[source] && cardController(state.cards[source]!) === viewerId,
    );
    if (!sources.length) return false;
    send([
      {
        kind: "move",
        sources: sources.map((source) => {
          const card = state.cards[source]!;
          return { id: source, zone: card.zone, locationId: cardLocation(card) };
        }),
        zone: zone === "discard" && modifiers.current.shift ? "banished" : zone,
        locationId: viewerId,
        placement: top ? "top" : "bottom",
        ready: chosenReady,
        hidden: boardEntry && preset === "hidden",
        keepAnnotations: !["deck", "hand", "discard", "banished", "runeDeck"].includes(zone),
      },
    ]);
    setSelected(null);
    if (peekSelection.includes(id) || ["deck", "runeDeck"].includes(c.zone)) setPeekOpen(false);
    setPeekSelection([]);
    return true;
  };
  const effect = (id: string, fromFaceDown = false) => {
    const c = state.cards[id];
    if (!c) return;
    const spell = state.cardDefinitions[c.cardId]?.cardType.toLowerCase().includes("spell");
    send([
      {
        kind: "chain_add",
        id: crypto.randomUUID(),
        sourceId: id,
        ...(spell && (c.zone === "hand" || fromFaceDown) ? { physicalCardId: id } : {}),
        text:
          ["hand", "deck", "runeDeck"].includes(c.zone) && !(spell && c.zone === "hand")
            ? "Declared effect (private source)"
            : (state.cardDefinitions[c.cardId]?.name ?? "Declared effect"),
      },
    ]);
  };
  // Assisted play exposes existing declarations. The players still decide
  // timing, control, payment and approval. Never infer a face from a card back.
  const dragOptions = (id: string) => {
    const card = state.cards[id];
    if (
      disabled ||
      consentPending ||
      !card ||
      card.cardId === "hidden" ||
      cardController(card) !== viewerId ||
      card.ownerId !== viewerId
    )
      return;
    const definition = state.cardDefinitions[card.cardId];
    const choices: { target: string; label: string; run: () => void }[] = [];
    if (card.zone === "runes" && card.face === "up" && basicRuneDomain(definition)) {
      for (const resource of ["energy", "power"] as const) {
        if (resource === "energy" && card.rotation % 180 !== 0) continue;
        choices.push({
          target: `rune:${resource}`,
          label: resource === "energy" ? m.exhaust_for_energy() : m.recycle_for_power(),
          run: () => dispatch({ type: "use_rune", cardId: id, resource }),
        });
      }
    }
    const fromFaceDown =
      card.face === "down" && ["play", "battlefieldTwo", "battlefieldThree"].includes(card.zone);
    const spell = definition?.cardType.toLowerCase().includes("spell");
    const split =
      entryPreset === "default" &&
      ["hand", "champion"].includes(card.zone) &&
      definition?.keywords?.some((keyword) => keyword.toLowerCase() === "hidden");
    if (spell && !split && (card.zone === "hand" || fromFaceDown))
      choices.push({
        target: "manual:chain",
        label: m.add_spell_to_chain(),
        run: () => effect(id, fromFaceDown),
      });
    const place = (zone: RiftboundTableZone, intent: "play" | "hide") => {
      if (!split || !["play", "battlefieldTwo", "battlefieldThree"].includes(zone)) return false;
      if (intent === "hide") return move(id, zone, false, true, "hidden");
      if (!spell) return move(id, zone);
      effect(id);
      return true;
    };
    return { choices, split, place };
  };
  const adjustCounter = (id: string, delta: number, chosenKind = counterKind) => {
    const c = state.cards[id];
    if (!c || disabled || cardController(c) !== viewerId || !["c", "b"].includes(mode ?? ""))
      return false;
    send([
      {
        kind: "annotate",
        cardId: id,
        might:
          mode === "c" && chosenKind === "white"
            ? Math.max(0, (c.mightOverride ?? state.cardDefinitions[c.cardId]?.might ?? 0) + delta)
            : (c.mightOverride ?? null),
        buff: (c.buff ?? 0) + (mode === "b" ? delta : 0),
        damage: Math.max(
          0,
          (c.counters.damage ?? 0) + (mode === "c" && chosenKind === "red" ? delta : 0),
        ),
        labels: c.labels ?? [],
      },
    ]);
    return true;
  };
  const applyLabel = (id: string, delta = 1, chosenIndex = labelIndex) => {
    const c = state.cards[id];
    if (!c || cardController(c) !== viewerId || disabled) return;
    if (chosenIndex === 11) {
      open("card", id);
      return;
    }
    const text = MANUAL_LABEL_WHEEL[chosenIndex]!;
    const labels = [...(c.labels ?? [])],
      index = labels.findIndex((l) => l.text === text);
    const counted = ["Disarm", "Deflect", "Shield", "Empowered", "Assault"].includes(text);
    const count = (index >= 0 ? (labels[index]?.count ?? 1) : 0) + delta;
    if (chosenIndex === 0) {
      send([
        {
          kind: "annotate",
          cardId: id,
          might: c.mightOverride ?? null,
          buff: (c.buff ?? 0) + delta,
          damage: c.counters.damage ?? 0,
          labels,
        },
      ]);
      return;
    }
    if (index >= 0) {
      if (!counted || count <= 0) labels.splice(index, 1);
      else labels[index] = { text, count: Math.min(99, count) };
    } else if (delta > 0) {
      const label = counted ? { text, count: 1 } : { text };
      if (labels.length === 3) {
        setLabelReplacement({ cardId: id, label });
        return;
      }
      labels.push(label);
    }
    send([
      {
        kind: "annotate",
        cardId: id,
        might: c.mightOverride ?? null,
        buff: c.buff ?? 0,
        damage: c.counters.damage ?? 0,
        labels,
      },
    ]);
  };
  const chooseWheel = (index: number) => {
    if (
      index < 0 ||
      (mode === "c" && index > 1) ||
      (mode === "l" && index > 11) ||
      (mode === "e" && index > 5) ||
      (mode === "dice" && index > 5)
    )
      return;
    if (mode === "c") {
      const kind = index === 0 ? "white" : "red";
      setCounterKind(kind);
      if (wheelCard) adjustCounter(wheelCard, 1, kind);
    }
    if (mode === "l") {
      setLabelIndex(index);
      if (wheelCard) applyLabel(wheelCard, 1, index);
    }
    if (mode === "e") setEmote(MANUAL_EMOTES[index] ?? "👍");
    if (mode === "dice") {
      const sides = MANUAL_DICE[index];
      if (sides) send([{ kind: "roll", sides, value: 1 }]);
      setMode(null);
    }
    if (wheelCard) {
      setWheelCard(null);
      setMode(null);
    }
  };
  const gesture: CardGesture = (id, event, secondary = false) => {
    const c = state.cards[id];
    if (!c) return;
    if (mode === "dice") return;
    if (!disabled && targeting && c.cardId !== "hidden") {
      if (!targetSource) setTargetSource(id);
      else {
        send([{ kind: "arrow", id: crypto.randomUUID(), source: targetSource, target: id }]);
        setTargeting(false);
        setTargetSource(null);
      }
      return;
    }
    const own = cardController(c) === viewerId;
    if (disabled || !own) {
      if (c.cardId !== "hidden") inspect(id);
      return;
    }
    if (secondary && pointerType.current === "touch") {
      setSelected(id);
      return;
    }
    if (event.altKey) {
      setSelected(selected === id ? null : id);
      if (secondary) open("card", id);
      return;
    }
    if (event.shiftKey && !secondary) {
      effect(id);
      return;
    }
    if (mode === "c" || mode === "b") {
      adjustCounter(id, secondary ? -1 : 1);
      return;
    }
    if (mode === "l") {
      applyLabel(id, secondary ? -1 : 1);
      return;
    }
    if (mode) {
      open(mode === "c" || mode === "b" || mode === "l" ? "card" : "table", id);
      return;
    }
    if (secondary) {
      if (c.zone === "deck") {
        if (tabletopModifier(event)) move(id, "discard", true, true);
        else setSelected(id);
        return;
      }
      if (c.zone === "runeDeck") {
        send([
          { kind: "inspect", id: crypto.randomUUID(), zone: "runeDeck", edge: "top", count: 1 },
        ]);
        open("piles", id);
        return;
      }
      if (c.zone === "runes") {
        if (tabletopModifier(event)) move(id, "runeDeck", false, true);
        else dispatch({ type: "use_rune", cardId: id, resource: "power" });
        return;
      }
      if (c.zone === "discard") {
        setSelected(id);
        return;
      }
      if (c.zone === "legend" || c.zone === "battlefields") {
        open("card", id);
        return;
      }
      move(id, tabletopModifier(event) ? "banished" : "discard", true, true);
      return;
    }
    if (c.zone === "deck") {
      dispatch({ type: "draw", ownerId: viewerId, count: 1 });
      return;
    }
    if (c.zone === "runeDeck") {
      dispatch({ type: "channel_runes", count: 1, exhausted: !tabletopModifier(event) });
      return;
    }
    if (c.zone === "hand" || c.zone === "champion") {
      if (state.cardDefinitions[c.cardId]?.cardType.toLowerCase().includes("spell")) effect(id);
      else move(id, "base", true);
      return;
    }
    dispatch({ type: "rotate", cardId: id, rotation: c.rotation % 180 === 90 ? 0 : 90 });
  };
  const pendingTurn = state.manual?.pendingTurn;
  const turnWaiting = !!(
    (pendingTurn && pendingTurn.to !== viewerId) ||
    (state.manual?.routine?.stage === "beginning" && state.manual.routine.actorId !== viewerId)
  );
  const turnLabel = turnWaiting
    ? `Waiting for ${pendingTurn?.to ?? state.manual?.routine?.actorId}`
    : state.manual?.routine?.stage === "beginning"
      ? "Continue beginning"
      : pendingTurn && pendingTurn.to !== viewerId
        ? `Waiting for ${pendingTurn.to}`
        : state.turn.actorId === viewerId && !pendingTurn
          ? "End turn"
          : "Start your turn";
  const advanceTurn = () => {
    if (consentPending || turnWaiting || turnProposal) return;
    const routine = state.manual?.routine;
    if (state.turn.actorId === viewerId && !pendingTurn && routine?.stage !== "beginning")
      send([{ kind: "end_turn", id: crypto.randomUUID(), observedTurn: state.turn.number }]);
    else {
      const continuing = routine?.stage === "beginning";
      const preferences = state.manual?.preferences[viewerId];
      const draw = continuing ? routine.draw : preferences?.skipDraw ? 0 : routineOptions.draw;
      const channel = continuing ? routine.channel : routineOptions.channel;
      const stopped = !continuing && preferences?.stopAtBeginning;
      setTurnProposal(
        prepareTabletopHelper(
          state,
          viewerId,
          continuing ? "Continue beginning" : "Start your turn",
          [
            ...(!continuing && routineOptions.readyBoard ? ["Ready your board cards."] : []),
            ...(!continuing && routineOptions.clearPool ? ["Clear your resource pool."] : []),
            stopped
              ? "Stop before drawing and channeling so you can resolve beginning effects."
              : `Draw ${draw}, channel ${channel}, and add ${routineOptions.holdPoints} declared point(s).`,
            ...(!continuing && routineOptions.clearBuffs
              ? ["Clear your Buff and damage markers."]
              : []),
            "No card text, battlefield control, or victory will be resolved.",
          ],
          [
            {
              kind: "routine",
              command: continuing ? "continue" : "start",
              id: continuing ? routine.id : crypto.randomUUID(),
              ...routineOptions,
            },
          ],
        ),
      );
    }
  };
  useEffect(() => {
    const clear = () => {
      modifiers.current = { shift: false, mod: false };
      setLabelReplacement(null);
      setWheelCard(null);
      setMode(null);
      setTargeting(false);
      setTargetSource(null);
    };
    const key = (event: KeyboardEvent) => {
      modifiers.current = { shift: event.shiftKey, mod: tabletopModifier(event) };
      if (!event.isComposing && event.key === "Escape") {
        setSelected(null);
        setToolsOpen(false);
        setPeekOpen(false);
        setPeekSelection([]);
        clear();
        return;
      }
      const target = event.target;
      if (
        event.isComposing ||
        (target instanceof HTMLElement &&
          (target.isContentEditable ||
            target.closest('input, textarea, select, [role="textbox"], [role="dialog"]')))
      )
        return;
      if (event.repeat || disabled) return;
      const k = event.key.toLowerCase(),
        mod = tabletopModifier(event),
        anyModifier = event.ctrlKey || event.metaKey;
      const physical = event.code.startsWith("Digit")
        ? event.code.slice(5)
        : event.code === "Minus"
          ? "-"
          : event.code === "Equal"
            ? "="
            : k;
      const choice = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "="].indexOf(physical);
      if (
        !anyModifier &&
        !event.altKey &&
        choice >= 0 &&
        ["c", "l", "e", "dice"].includes(mode ?? "")
      ) {
        event.preventDefault();
        chooseWheel(choice);
        return;
      }

      if (k === "backspace" && mod) {
        event.preventDefault();
        recover?.("forward");
        return;
      }
      if (
        (k === "backspace" && event.shiftKey && !anyModifier) ||
        (k === "r" && !event.shiftKey && !anyModifier)
      ) {
        event.preventDefault();
        recover?.("rewind");
        return;
      }
      if (k === "r" && event.shiftKey && !anyModifier) {
        event.preventDefault();
        setWheelAnchor(pointerAt.current);
        setMode("dice");
        return;
      }
      const duplicateSource = selected ?? hoveredCard.current;
      if (k === "c" && event.shiftKey && !anyModifier) {
        event.preventDefault();
        if (duplicateSource && state.cards[duplicateSource]?.cardId !== "hidden")
          send([{ kind: "duplicate", cardId: duplicateSource, id: crypto.randomUUID() }]);
        else open("card");
        return;
      }
      if (anyModifier || event.altKey) return;
      if (["c", "b", "l", "e", "p", "t"].includes(k)) {
        setWheelCard(null);
        setWheelAnchor(pointerAt.current);
        setMode(k);
        if (k === "t") {
          setTargeting(true);
          setTargetSource(selected ?? state.manual?.chain.at(-1)?.id ?? null);
        }
        return;
      }
      if (k === "d") {
        event.preventDefault();
        dispatch({ type: "draw", ownerId: viewerId, count: 1 });
      }
      if (k === "a" || k === "s") {
        const top = state.manual?.chain.at(-1);
        if (top) {
          event.preventDefault();
          if (
            k === "s" &&
            (top.actorId !== viewerId || !state.players.every((id) => top.approvals.includes(id)))
          )
            return;
          send([
            k === "a"
              ? { kind: "chain_approve", id: top.id, approved: !top.approvals.includes(viewerId) }
              : { kind: "chain_resolve", id: top.id },
          ]);
        }
      }
      if (k === "w" || k === "q") {
        event.preventDefault();
        const focus = state.manual?.focus;
        if (k === "w")
          send([
            {
              kind: "focus",
              id: focus?.id ?? crypto.randomUUID(),
              field: focus?.field ?? activeField,
              command: focus ? "pass" : "open",
              score: 0,
              draw: 0,
            },
          ]);
        else {
          const id = focus?.id ?? crypto.randomUUID();
          send([
            ...(focus
              ? []
              : [
                  {
                    kind: "focus" as const,
                    id,
                    field: activeField,
                    command: "open" as const,
                    score: 0,
                    draw: 0,
                  },
                ]),
            {
              kind: "focus",
              id,
              field: focus?.field ?? activeField,
              command: "conquer",
              score: 0,
              draw: 0,
            },
          ]);
        }
      }
      if (k === " ") {
        if (event.shiftKey || consentPending) return;
        event.preventDefault();
        advanceTurn();
      }
    };
    const up = (event: KeyboardEvent) => {
      modifiers.current = { shift: event.shiftKey, mod: tabletopModifier(event) };
      const released = event.key.toLowerCase();
      if (released === "t") {
        setTargeting(false);
        setTargetSource(null);
      }
      setMode((current) =>
        current === released || (current === "dice" && released === "r") ? null : current,
      );
    };
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    window.addEventListener("pointercancel", clear);
    const pointer = (event: PointerEvent) => {
      pointerAt.current = { x: event.clientX, y: event.clientY };
    };
    window.addEventListener("pointermove", pointer, { passive: true });
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
      window.removeEventListener("pointercancel", clear);
      window.removeEventListener("pointermove", pointer);
    };
  });
  return {
    send,
    move,
    dragOptions,
    gesture,
    effect,
    open,
    toolsOpen,
    setToolsOpen,
    tab,
    peekOpen,
    setPeekOpen,
    peekZone,
    setPeekZone,
    peekSelection,
    setPeekSelection,
    setTab,
    mode,
    counterKind,
    labelIndex,
    labelReplacement,
    wheelAnchor,
    chooseWheel,
    openWheel: (next: "c" | "l" | "e" | "dice", cardId?: string) => {
      setWheelCard(cardId ?? null);
      const rect = cardId
        ? document
            .querySelector('[data-riftbound-card="' + CSS.escape(cardId) + '"]')
            ?.getBoundingClientRect()
        : undefined;
      setWheelAnchor(
        rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : pointerAt.current,
      );
      setMode(next);
    },
    replaceLabel: (slot: number) => {
      const pending = labelReplacement,
        c = pending ? state.cards[pending.cardId] : undefined;
      if (!pending || !c || slot < 0 || slot > 2) return;
      const labels = [...(c.labels ?? [])];
      labels[slot] = pending.label;
      send([
        {
          kind: "annotate",
          cardId: c.id,
          might: c.mightOverride ?? null,
          buff: c.buff ?? 0,
          damage: c.counters.damage ?? 0,
          labels,
        },
      ]);
      setLabelReplacement(null);
    },
    modifiers,
    entryPreset,
    setEntryPreset,
    setActiveField,
    wheel: (id: string, deltaY: number, modified = false) => {
      if (modified || !deltaY) return false;
      if (mode === "l") {
        setLabelIndex(
          (i) =>
            (i + (deltaY > 0 ? 1 : -1) + MANUAL_LABEL_WHEEL.length) % MANUAL_LABEL_WHEEL.length,
        );
        return true;
      }
      return adjustCounter(id, deltaY < 0 ? 1 : -1);
    },
    observeHover: (id: string | null) => {
      hoveredCard.current = id;
      const zone = id ? state.cards[id]?.zone : undefined;
      if (zone && ["play", "battlefieldTwo", "battlefieldThree"].includes(zone))
        setActiveField(zone);
    },
    observePointerType: (value: string) => {
      pointerType.current = value;
    },
    targeting,
    targetSource,
    targetFrom: (id: string | null) => {
      setTargeting(true);
      setTargetSource(id);
    },
    emote,
    setEmote,
    signal: (x: number, y: number) =>
      send([
        {
          kind: "signal",
          id: crypto.randomUUID(),
          signal: mode === "e" ? "emote" : "ping",
          x,
          y,
          label: mode === "e" ? emote : "",
        },
      ]),
    turnLabel,
    turnWaiting,
    advanceTurn,
    turnProposal,
    turnProposalCurrent: !!turnProposal && helperIsCurrent(state, viewerId, turnProposal),
    dismissTurnProposal: () => setTurnProposal(null),
    confirmTurnProposal: () => {
      if (!disabled && turnProposal && helperIsCurrent(state, viewerId, turnProposal)) {
        dispatch(turnProposal.batch);
        setTurnProposal(null);
      }
    },
    routineOptions,
    setRoutineOptions,
    counter: (cardId: string, counter: string, value: number) =>
      dispatch({ type: "set_counter", cardId, counter, value }),
    draw: (count: number) => dispatch({ type: "draw", ownerId: viewerId, count }),
    channel: (count: number, exhausted: boolean) =>
      dispatch({ type: "channel_runes", count, exhausted }),
  };
}
export type ManualInteractions = ReturnType<typeof useManualInteractions>;
