import { needsSyncReview, SYNC_TARGET_MS, type CueTiming } from "./cue-audit";
import type { FrameCadence } from "./frame-trace";
import styles from "./PlaybackQuality.module.css";

interface Quality {
  cadence?: FrameCadence;
  distances?: number[];
  sync: CueTiming[];
}

const FRAME_GAP_MS = 50;

const clockLabels = {
  output: "Output estimate",
  render: "Render estimate",
  callback: "Callback only",
  silent: "Silent",
};

export function needsReview({ cadence, sync }: Quality) {
  return (cadence && cadence.maxGapMs >= FRAME_GAP_MS) || sync.some(needsSyncReview);
}

export function PlaybackQuality({ cadence, distances, sync }: Quality) {
  const timed = sync.filter(({ driftMs }) => driftMs !== null);
  if (!cadence?.frames && !timed.length) return null;
  return (
    <section className={styles.quality} aria-label="Playback measurements" data-quality>
      {!!cadence?.frames && (
        <div className={styles.frames} data-frame-count={cadence.frames}>
          <span data-review={cadence.fps !== null && cadence.fps < 60}>
            <b>{cadence.fps ?? "—"}</b> FPS · target 60
          </span>
          <span>
            <b>{cadence.frames}</b> frames
          </span>
          <span data-review={cadence.maxGapMs >= FRAME_GAP_MS}>
            Longest gap <b>{cadence.maxGapMs} ms</b>
          </span>
          {!!distances?.length && (
            <span>
              Travel <b data-travel>{distances.join(" / ")} px</b>
            </span>
          )}
        </div>
      )}
      {!!timed.length && (
        <>
          <div className={styles.header}>
            <strong>Sound sync</strong>
            <span>Target under {SYNC_TARGET_MS} ms</span>
          </div>
          {timed.map((timing, i) => {
            const { cue, at, onsetMs, clock, driftMs, reference } = timing;
            if (driftMs === null || at === null) return null;
            return (
              <div
                key={i}
                className={styles.row}
                data-sync-cue={cue}
                data-clock={clock}
                data-drift-ms={driftMs}
                data-review={needsSyncReview(timing)}
              >
                <div>
                  <b>{cue}</b>
                  <small>
                    {reference} {Math.round(at)} ms · {clockLabels[clock]} {Math.round(onsetMs)} ms
                  </small>
                </div>
                <span className={styles.track} aria-hidden="true">
                  <i
                    style={{
                      left: Math.min(98, Math.max(2, 50 + (driftMs * 25) / SYNC_TARGET_MS)) + "%",
                    }}
                  />
                </span>
                <strong>
                  {driftMs === 0
                    ? "On time"
                    : Math.abs(driftMs) + " ms " + (driftMs > 0 ? "late" : "early")}
                </strong>
              </div>
            );
          })}
        </>
      )}
    </section>
  );
}
