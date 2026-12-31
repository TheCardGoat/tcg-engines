import "./action-motion.css";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "motion/react";
import type { SimulatorAudioCueId } from "@tcg/protocol";
import {
  CARD_TRANSFER_EASE,
  cardMotionMs,
  cardStaggerMs,
  type AnimationSpeed,
} from "@tcg/simulator-runtime/animation";
import { ActionCueBatch } from "@tcg/simulator-presentation/audio/action-cue-batch";
import { useSimulatorAudio } from "./audio";

export interface CardPath {
  from: string;
  to: string;
  sourceImage?: string;
  destinationImage?: string;
  cue: SimulatorAudioCueId;
  mask?: boolean;
  flip?: boolean;
}
export interface ActionMotion {
  /** For surfaces that coordinate their own narration and audio with the same flight. */
  externalAudio?: (cue: SimulatorAudioCueId) => boolean;
  externalCaption?: boolean;
  label: string;
  cue?: SimulatorAudioCueId;
  paths: CardPath[];
  highlights: { anchor: string; delta?: number }[];
}

type Anchor = { node: HTMLElement; rect: DOMRect };
function measure(root: HTMLElement | null) {
  const anchors = new Map<string, Anchor>();
  root?.querySelectorAll<HTMLElement>("[data-motion-anchor]").forEach((node) => {
    const rect = node.getBoundingClientRect();
    if (rect.width && rect.height) anchors.set(node.dataset.motionAnchor!, { node, rect });
  });
  root?.querySelectorAll<HTMLElement>("[data-motion-fallback]").forEach((node) => {
    for (const key of node.dataset.motionFallback!.split(" ")) {
      if (!anchors.has(key) && node.dataset.motionAnchor) {
        const target = anchors.get(node.dataset.motionAnchor);
        if (target) anchors.set(key, target);
      }
    }
  });
  return anchors;
}
type Flight = CardPath & {
  id: string;
  start: DOMRect;
  end: DOMRect;
  duration: number;
  delay: number;
};
type Playback = {
  batch: ActionCueBatch;
  flights: Flight[];
  targets: Map<string, Anchor>;
  deltas: { rect: DOMRect; value: number }[];
  label: string;
  serial: number;
};
function pulse(node: HTMLElement, duration: number) {
  if (!duration) return;
  node.animate?.(
    [
      { boxShadow: "0 0 0 2px #fff4b9,0 0 20px #ffc267" },
      { boxShadow: "0 0 0 5px transparent,0 0 26px transparent" },
    ],
    { duration, easing: "ease-out" },
  );
}

// Capture just before dispatch. Resolve arrivals after React has committed the
// new layout, including hand reflow and boards with a separate WebGL surface.
export function useActionMotion(speed: AnimationSpeed, scope: string) {
  const root = useRef<HTMLElement>(null);
  const { playCue } = useSimulatorAudio();
  const serial = useRef(0);
  const [pending, setPending] = useState<{
    action: ActionMotion;
    before: Map<string, Anchor>;
    serial: number;
    scope: string;
    speed: AnimationSpeed;
  } | null>(null);
  const [active, setActive] = useState<Playback | null>(null);
  const previous = useRef<ActionCueBatch | null>(null);
  const present = useCallback(
    (action: ActionMotion, nextScope = scope) => {
      // A fast follow-up settles the previous action immediately. Do not
      // lose its contact sound or play it again when the old ghost unmounts.
      previous.current?.ready([]);
      setPending({
        action,
        before: measure(root.current),
        serial: ++serial.current,
        scope: nextScope,
        speed,
      });
    },
    [scope, speed],
  );
  useLayoutEffect(() => {
    if (!pending || scope !== pending.scope) {
      setActive(null);
      setPending(null);
      return;
    }
    const { action, before, serial, speed } = pending;
    const targets = measure(root.current);
    const flights: Flight[] = [];
    const entries = action.paths.map((path, i) => {
      const id = String(i);
      const start = before.get(path.from)?.rect;
      const end = targets.get(path.to)?.rect;
      const duration = cardMotionMs(path.flip ? "flip" : "transfer", speed);
      if (start && end && duration)
        flights.push({
          ...path,
          id,
          start,
          end,
          duration,
          delay: cardStaggerMs(i, speed),
        });
      return { id, target: id, cue: path.cue };
    });
    const batch = new ActionCueBatch(
      entries.filter(({ cue }) => !action.externalAudio?.(cue)),
      playCue,
    );
    previous.current = batch;
    if (action.cue && !action.externalAudio?.(action.cue)) playCue(action.cue);
    batch.ready(flights.map((f) => f.id));
    const deltas: Playback["deltas"] = [];
    for (const { anchor, delta } of action.highlights) {
      const target = targets.get(anchor);
      if (!target) continue;
      pulse(target.node, cardMotionMs("flip", speed));
      if (delta && speed !== "off") {
        const bounds = target.node.closest("[data-delta-outside]")?.getBoundingClientRect();
        const rect = bounds
          ? new DOMRect(
              target.rect.left,
              bounds.top < innerHeight / 2 ? bounds.bottom + 32 : bounds.top - 25,
              target.rect.width,
              target.rect.height,
            )
          : target.rect;
        deltas.push({ rect, value: delta });
      }
    }
    for (const f of flights)
      if (f.mask && targets.get(f.to)?.node.dataset.motionAnchor === f.to)
        targets.get(f.to)?.node.setAttribute("data-arriving", "");
    setActive({
      batch,
      flights,
      targets,
      deltas,
      label: action.externalCaption ? "" : action.label,
      serial,
    });
    const timer = window.setTimeout(
      () => {
        batch.ready([]);
        setActive(null);
        setPending(null);
      },
      Math.max(1250, cardMotionMs("flip", speed) * 2),
    );
    return () => {
      window.clearTimeout(timer);
      previous.current = null;
      batch.cancel();
      for (const f of flights) targets.get(f.to)?.node.removeAttribute("data-arriving");
    };
  }, [pending, scope, playCue]);
  // A preference change can happen while a card is in flight. Settle once
  // instead of replaying the entire action at the new speed.
  useLayoutEffect(() => {
    if (pending && pending.speed !== speed) {
      previous.current?.ready([]);
      setPending(null);
    }
  }, [pending, speed]);
  const masked = new Set(active?.flights.filter((f) => f.mask).map((f) => f.to));
  function land(playback: Playback, f: Flight) {
    if (playback.serial !== serial.current) return;
    playback.batch.landed(f.id);
    const node = playback.targets.get(f.to)?.node;
    if (node) {
      node.removeAttribute("data-arriving");
      pulse(node, cardMotionMs("tap", speed));
    }
    setActive((current) =>
      current?.serial === playback.serial
        ? { ...current, flights: current.flights.filter((item) => item !== f) }
        : current,
    );
  }
  const overlay =
    active &&
    createPortal(
      <div
        key={active.serial}
        className="action-motion"
        data-instant={speed === "off" || undefined}
      >
        {active.label && (
          <div role="status" className="action-caption">
            {active.label}
          </div>
        )}
        {active.deltas.map(({ rect, value }, i) => (
          <motion.b
            aria-hidden
            key={"delta" + i}
            className="action-delta"
            style={{
              left: rect.left + rect.width / 2,
              top: Math.max(24, Math.min(innerHeight - 24, rect.top)),
              translate: "-50% 0",
            }}
            initial={{ opacity: 1, y: 0 }}
            animate={{ opacity: [1, 1, 0], y: -24 }}
            transition={{ duration: cardMotionMs("feedback", speed) / 1000 }}
          >
            {value > 0 ? "+" : ""}
            {value}
          </motion.b>
        ))}
        {active.flights.map((f) => {
          const { start, end } = f;
          const width = Math.max(36, Math.min(start.width, (start.height * 5) / 7, 230));
          const targetWidth = Math.max(36, Math.min(end.width, (end.height * 5) / 7, 230));
          const turn = f.sourceImage !== f.destinationImage || f.flip;
          const timing = { duration: f.duration / 1000, delay: f.delay / 1000 };
          return (
            <motion.div
              aria-hidden
              className="action-flight"
              data-from={f.from}
              data-to={f.to}
              key={f.id}
              style={{
                width,
                left: start.left + (start.width - width) / 2,
                top: start.top + (start.height - width * 1.4) / 2,
              }}
              initial={{ x: 0, y: 0, scale: 1 }}
              animate={{
                x: end.left + end.width / 2 - start.left - start.width / 2,
                y: end.top + end.height / 2 - start.top - start.height / 2,
                scale: [1, Math.max(1, targetWidth / width) * 1.08, targetWidth / width],
              }}
              transition={{ ...timing, ease: CARD_TRANSFER_EASE }}
              onAnimationComplete={() => land(active, f)}
            >
              <motion.div
                className="action-turn"
                initial={{ rotateY: 0 }}
                animate={{ rotateY: turn ? 180 : 0 }}
                transition={timing}
              >
                {[f.sourceImage, f.destinationImage].map((image, i) => (
                  <span key={i}>{image && <img src={image} alt="" />}</span>
                ))}
              </motion.div>
            </motion.div>
          );
        })}
      </div>,
      document.body,
    );
  const duration =
    pending?.action.paths.reduce(
      (end, path, index) =>
        Math.max(
          end,
          cardMotionMs(path.flip ? "flip" : "transfer", speed) + cardStaggerMs(index, speed),
        ),
      0,
    ) ?? 0;
  return { root, present, masked, overlay, duration };
}
