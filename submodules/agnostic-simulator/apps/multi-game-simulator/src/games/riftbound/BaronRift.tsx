import type { BaronArrival } from "./baron-arrival";
import "./baron-rift.css";

/** A local presentation effect. It never delays or changes the engine state. */
export function BaronRift({
  arrival,
  bounds,
}: {
  arrival?: BaronArrival;
  bounds?: { left: number; top: number; width: number; height: number };
}) {
  if (!arrival || !bounds) return null;
  const style: CSSProperties & { "--rift-duration": string } = {
    ...bounds,
    "--rift-duration": `${arrival.durationMs}ms`,
  };
  return (
    <div
      className="riftbound-baron-rift"
      data-phase={arrival.phase}
      data-arriving-card={arrival.cardId}
      style={style}
      role="status"
      aria-live="polite"
    >
      <div className="riftbound-baron-rift-wave" aria-hidden="true" />
      <svg
        className="riftbound-baron-rift-fracture"
        viewBox="0 0 200 400"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M101 0 84 72 112 116 77 167 108 202 88 253 118 301 94 354 101 400" />
        <path d="m104 117 46-33 13-42M78 168l-42-26-10-42m66 153-48 43-17 60m81-155 43 36 23 68" />
      </svg>
      <div className="riftbound-baron-rift-title">
        <span>Baron Nashor</span>
        <strong>Baron Pit opens</strong>
      </div>
    </div>
  );
}
import type { CSSProperties } from "react";
