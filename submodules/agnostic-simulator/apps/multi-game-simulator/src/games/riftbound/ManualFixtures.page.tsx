import { RiftboundArtworkFixturePage } from "./fixtures/ArtworkFixture.page";
import { RiftboundPostGameSummaryFixture } from "./RiftboundPostGameSummary.fixture";
import { useState } from "react";
import { Button } from "@mantine/core";
import {
  SimulatorViewportSidebarToolsProvider,
  useSimulatorViewportControls,
} from "@tcg/simulator-ui";
import { RiftboundPracticePage } from "./Practice.page";
import { manualBrowserFixtures } from "./fixtures/manual-action-fixtures";
import "./fixtures/manual-fixtures.css";

/** Fixture controls choose/reset initial state. Gameplay always uses the actual board. */
export function RiftboundManualFixturesPage() {
  const [caseId, setCaseId] = useState(() =>
    typeof window !== "undefined"
      ? (new URLSearchParams(window.location.search).get("case") ?? "move_card")
      : "move_card",
  );
  const [qaOpen, setQaOpen] = useState(false);
  const [generation, setGeneration] = useState(0);
  const fixture = manualBrowserFixtures.find((c) => c.id === caseId) ?? manualBrowserFixtures[0]!;
  if (caseId === "artwork") return <RiftboundArtworkFixturePage />;
  if (caseId === "post-game") return <RiftboundPostGameSummaryFixture />;
  return (
    <SimulatorViewportSidebarToolsProvider
      tools={<FixtureControlsButton opened={qaOpen} onToggle={() => setQaOpen((open) => !open)} />}
    >
      <div className="riftbound-fixture-lab" data-qa-open={qaOpen}>
        <aside className="riftbound-fixture-guide" aria-label="Manual action fixture">
          <div>
            <select
              aria-label="Manual action case"
              value={fixture.id}
              onChange={(event) => {
                const id = event.currentTarget.value;
                setCaseId(id);
                const url = new URL(window.location.href);
                url.searchParams.set("case", id);
                window.history.replaceState(null, "", url);
              }}
            >
              <option value="post-game">End-game summary</option>
              <option value="artwork">Artwork crops · standard, alternate, showcase</option>
              {manualBrowserFixtures.map((c, index) => (
                <option key={c.id} value={c.id}>
                  {index + 1}/73 · {c.title}
                </option>
              ))}
            </select>
            <button type="button" onClick={() => setGeneration((n) => n + 1)}>
              Reset case
            </button>
            <button
              type="button"
              onClick={() => setQaOpen(false)}
              aria-label="Hide fixture controls"
            >
              Close
            </button>
          </div>
          <details>
            <summary>Gesture & feedback</summary>
            <p>{fixture.gesture}</p>
          </details>
        </aside>
        <RiftboundPracticePage key={fixture.id + ":" + generation} fixture={fixture} />
      </div>
    </SimulatorViewportSidebarToolsProvider>
  );
}

function FixtureControlsButton({ opened, onToggle }: { opened: boolean; onToggle: () => void }) {
  const viewportControls = useSimulatorViewportControls();
  return (
    <Button
      variant="subtle"
      fullWidth
      aria-expanded={opened}
      onClick={() => {
        viewportControls?.closeSidebar();
        onToggle();
      }}
    >
      {opened ? "Hide fixture controls" : "Show fixture controls"}
    </Button>
  );
}
