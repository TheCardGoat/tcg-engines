import { useMemo } from "react";
import { RiftboundTestEngine } from "@tcg/riftbound-engine";
import { projectRiftboundPractice } from "./practice-projection";
import { RiftboundZoneTotals } from "./BattlefieldSummary";
import "./riftbound-arena.css";

/** Isolated production counter fixture, with real engine-derived estimates. */
export function MightFixturePage() {
  const state = useMemo(
    () =>
      projectRiftboundPractice(
        new RiftboundTestEngine(
          {
            p1: {
              board: [
                { cardId: "rad-088-167", buff: 1 },
                { cardId: "ogn-003-298", location: "battlefield:0" },
              ],
            },
            p2: { board: [{ cardId: "rad-088-167", location: "battlefield:1" }] },
          },
          ["ogn-280-298", "ogn-294-298"],
        ).state,
      ),
    [],
  );
  return (
    <main
      style={{
        minHeight: "100dvh",
        background: "#061e23",
        color: "#edcf8f",
        padding: "100px 24px",
      }}
    >
      <h1 style={{ fontSize: 18 }}>Might counter preview</h1>
      <p>Hover or focus a counter. Click for details.</p>
      <div style={{ display: "flex", gap: 72, flexWrap: "wrap", marginTop: 80 }}>
        {(["base", "play", "battlefieldTwo"] as const).map((zone, index) => (
          <section key={zone} style={{ position: "relative", minWidth: 160, height: 200 }}>
            <h2 style={{ fontSize: 14 }}>{["Base", "Grove", "War Camp"][index]}</h2>
            <RiftboundZoneTotals
              state={state}
              player={index === 2 ? "p2" : "p1"}
              viewerId="p1"
              zone={zone}
            />
          </section>
        ))}
      </div>
    </main>
  );
}
