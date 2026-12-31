import { Group, Select } from "@mantine/core";
import { allRiftboundCards, getRiftboundCardName } from "@tcg/riftbound-cards";
import { RiftboundIdentityHalo } from "./RiftboundIdentityHalo";
import { useMemo, useState, type CSSProperties } from "react";
import { RiftboundTestEngine } from "@tcg/riftbound-engine";
import { projectRiftboundPractice } from "./practice-projection";
import { RiftboundCardZone } from "./RiftboundCardZone";
import { RiftboundCardInspection } from "./RiftboundCardInspection";
import { RiftboundScore } from "./RiftboundScore";
import "./riftbound-arena.css";
import "./riftbound-board-layout.css";

const noop = () => {};
const options = (type: string) =>
  allRiftboundCards
    .filter((card) => card.cardType.toLowerCase() === type)
    .map((card) => ({
      value: card.canonicalId,
      label: `${getRiftboundCardName(card.canonicalId, card.name)} · ${card.canonicalId}`,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
const legends = options("legend");
const champions = options("champion unit");
const modes = [
  { name: "Turn only", turn: true, focus: false },
  { name: "Focus only", turn: false, focus: true },
  { name: "Turn + Focus", turn: true, focus: true },
];

/** Presentation matrix: production cards, frames and score; explicit status props. */
export function IdentityFixturePage() {
  const [legend, setLegend] = useState("ogn-255-298");
  const [champion, setChampion] = useState("ogn-119-298");
  const [inspection, setInspection] = useState<{ row: number; id: string } | null>(null);
  const states = useMemo(
    () =>
      [false, true].map((played) => {
        // Visual states are built independently: selecting a card must not execute its rules.
        const engine = new RiftboundTestEngine(
          {
            p1: { legend, ...(played ? { board: [{ cardId: champion }] } : { champion }) },
            p2: {},
          },
          ["ogn-278-298", "ogn-297-298"],
        );
        return projectRiftboundPractice(engine.state, "p1");
      }),
    [legend, champion],
  );
  const domains = states[0]!.cardDefinitions[legend]?.domains ?? [];
  return (
    <main style={{ minHeight: "100dvh", background: "#061e23", padding: 24, color: "#edcf8f" }}>
      <h1 style={{ margin: 0, font: "26px Georgia" }}>Identity area — current implementation</h1>
      <p style={{ color: "#aec5c7", margin: "10px 0 20px" }}>
        4/8 points · {domains[0] ?? "Neutral"} = turn · {domains[1] ?? domains[0] ?? "Neutral"} =
        Focus · 2× detail view
      </p>
      <Group align="end" mb="md">
        <Select
          label="Legend"
          aria-label="Legend"
          searchable
          allowDeselect={false}
          data={legends}
          value={legend}
          onChange={(value) => {
            if (value) {
              setInspection(null);
              setLegend(value);
            }
          }}
          style={{ flex: 1 }}
        />
        <Select
          label="Champion"
          aria-label="Champion"
          searchable
          allowDeselect={false}
          data={champions}
          value={champion}
          onChange={(value) => {
            if (value) {
              setInspection(null);
              setChampion(value);
            }
          }}
          style={{ flex: 1 }}
        />
      </Group>
      {states.map((state, row) => (
        <section key={row}>
          <h2 style={{ font: "19px Georgia", margin: "14px 0 8px" }}>
            {row === 0 ? "Champion present" : "Champion played — slot stays reserved"}
          </h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
            {modes.map((mode) => (
              <article key={mode.name} style={{ borderTop: "1px solid #ae925b55", paddingTop: 8 }}>
                <h3 style={{ font: "18px Georgia", margin: 0 }}>{mode.name}</h3>
                <div style={{ position: "relative", width: 320, height: 280, overflow: "hidden" }}>
                  <div
                    style={{
                      transform: "scale(2)",
                      transformOrigin: "top left",
                      width: 160,
                      height: 140,
                    }}
                  >
                    <div
                      className="riftbound-arena"
                      data-layout="rows"
                      style={
                        {
                          position: "absolute",
                          width: 1070,
                          height: 810,
                          top: -670,
                          "--local-band": "140px",
                          "--opponent-band": "120px",
                        } as CSSProperties
                      }
                    >
                      <div className="riftbound-player-bands">
                        <section className="riftbound-player-band is-local">
                          <div className="riftbound-corner-legend is-local">
                            {(["legend", "champion"] as const).map((zone) => (
                              <div
                                key={zone}
                                className={`riftbound-identity-card identity-${zone}`}
                              >
                                {zone === "legend" && mode.focus && (
                                  <RiftboundIdentityHalo domains={domains} />
                                )}
                                <RiftboundCardZone
                                  state={state}
                                  player="p1"
                                  zone={zone}
                                  label={zone}
                                  local
                                  disabled
                                  selected={null}
                                  onSelect={noop}
                                  onInspect={(id) => setInspection({ row, id })}
                                  onMove={noop}
                                  onBrowse={noop}
                                />
                              </div>
                            ))}
                            <RiftboundScore
                              score={4}
                              target={8}
                              domains={domains}
                              local
                              disabled
                              ownsTurn={mode.turn}
                              onChange={noop}
                            />
                          </div>
                        </section>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}
      {inspection && (
        <RiftboundCardInspection
          state={states[inspection.row]!}
          card={states[inspection.row]!.cards[inspection.id]}
          viewerId="p1"
          readOnly
          onClose={() => setInspection(null)}
          onInspect={(id) => setInspection({ ...inspection, id })}
        />
      )}
    </main>
  );
}
