import { useEffect, useRef, useState } from "react";
import type { RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import type { ScenePose } from "@tcg/simulator-presentation/three";
import {
  playSimulatorSound,
  preloadSimulatorSoundAsset,
} from "@tcg/simulator-presentation/audio/sound-service";
import { battlefieldCard } from "./arena-layout";
import { BARON_RIFT_SOUND_URL } from "./baron-audio";

export interface BaronArrival {
  pitId: string;
  cardId?: string;
  phase: "opening" | "reveal" | "landing";
  durationMs: number;
}

/** Presentation only: native state and card identity never wait for the entrance. */
export function useBaronArrival(
  state: RiftboundClientMatchStateV1,
  reduced: boolean,
  durationMs: number,
): BaronArrival | undefined {
  const pit = battlefieldCard(state, "battlefieldThree");
  const pitId = pit?.cardId === "unl-t01" ? pit.id : undefined;
  const [sequence, setSequence] = useState<{
    pitId?: string;
    arrival?: BaronArrival;
  }>(() => ({ pitId }));
  let arrival = sequence.arrival;
  // Adjust before children commit, so the new mesh never flashes at its resting pose.
  if (sequence.pitId !== pitId) {
    const baron = Object.values(state.cards).find(
      (card) =>
        ["unl-147-219", "unl-147a-219", "unl-238-219"].includes(card.cardId) &&
        card.zone === "battlefieldThree" &&
        card.face === "up",
    );
    arrival =
      pitId && !reduced ? { pitId, cardId: baron?.id, phase: "opening", durationMs } : undefined;
    setSequence({ pitId, arrival });
  }
  const previous = useRef(pitId);
  const audioVersion = useRef(0);
  useEffect(() => {
    preloadSimulatorSoundAsset(BARON_RIFT_SOUND_URL);
    return () => {
      audioVersion.current++;
    };
  }, []);
  useEffect(() => {
    if (pitId !== previous.current) {
      const version = ++audioVersion.current;
      if (pitId)
        playSimulatorSound(
          "effect.trigger",
          () => audioVersion.current === version && !document.hidden,
          BARON_RIFT_SOUND_URL,
        );
    }
    previous.current = pitId;
  }, [pitId]);
  const cardStillPresent =
    !arrival?.cardId ||
    (state.cards[arrival.cardId]?.zone === "battlefieldThree" &&
      state.cards[arrival.cardId]?.face === "up");
  const arrivalPit = arrival?.pitId;
  const arrivalDuration = arrival?.durationMs;
  useEffect(() => {
    if (!arrivalPit || !arrivalDuration) return;
    if (reduced || !cardStillPresent) {
      setSequence((current) => ({ ...current, arrival: undefined }));
      return;
    }
    const update = (phase?: BaronArrival["phase"]) =>
      setSequence((current) =>
        current.arrival?.pitId === arrivalPit
          ? { ...current, arrival: phase ? { ...current.arrival, phase } : undefined }
          : current,
      );
    const timers = [
      window.setTimeout(() => update("reveal"), arrivalDuration * 0.24),
      window.setTimeout(() => update("landing"), arrivalDuration * 0.64),
      window.setTimeout(() => update(), arrivalDuration),
    ];
    return () => timers.forEach((timer) => window.clearTimeout(timer));
    // Phase updates share one clock; ordinary state updates must not restart it.
  }, [arrivalPit, arrivalDuration, reduced, cardStillPresent]);
  return reduced || !cardStillPresent ? undefined : arrival;
}

/** Use the existing SceneCard at every stage, including its final exhausted pose. */
export function baronCardPose(
  arrival: BaronArrival | undefined,
  resting: ScenePose,
  field: { x: number; z: number; width: number; depth: number } | undefined,
): ScenePose {
  if (!arrival || arrival.phase === "landing" || !field) return resting;
  return {
    x: field.x,
    y: 1.2,
    z: field.z - field.depth * 0.08,
    turn: 0,
    scale: Math.min(field.width * 0.8, 1.65) * (arrival.phase === "opening" ? 0.45 : 1),
  };
}
