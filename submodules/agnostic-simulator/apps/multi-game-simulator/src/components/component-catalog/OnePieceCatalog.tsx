import { OnePieceCardFace } from "../../games/one-piece/components/OnePieceCardFace";
import { useMemo, useState } from "react";
import { buildOnePieceBoardFromFixture } from "../../games/one-piece/data/projectVisualFixture";
import { ONE_PIECE_VISUAL_FIXTURES } from "../../games/one-piece/data/visualFixtures";
import { OnePieceTabletopBoard } from "../../games/one-piece/components/OnePieceTabletopBoard";
import Workbench, { Specimen, variantEntity } from "./Workbench";
export default function OnePieceCatalog({ category }: { category: string }) {
  const [fixtureId, setFixtureId] = useState("resource-board-state");
  const board = useMemo(
    () => buildOnePieceBoardFromFixture(ONE_PIECE_VISUAL_FIXTURES.find((f) => f.id === fixtureId)!),
    [fixtureId],
  );
  return (
    <>
      <label>
        Fixture state{" "}
        <select value={fixtureId} onChange={(e) => setFixtureId(e.target.value)}>
          {ONE_PIECE_VISUAL_FIXTURES.map((f) => (
            <option key={f.id} value={f.id}>
              {f.label}
            </option>
          ))}
        </select>
      </label>
      <Workbench
        visualRenderer={OnePieceCardFace}
        key={fixtureId}
        category={category}
        game="one-piece"
        boardHref={`/one-piece/simulator/tests/${fixtureId}`}
        source="OnePieceTabletopBoard · CardFace"
        entities={board.entities}
        zones={board.table.zones}
        table={board.table}
        zonePreview={
          <Specimen
            title="Player mats, DON!!, Life and card piles"
            source="OnePieceTabletopBoard/PlayerMat"
          >
            <div data-theme="light" style={{ width: "100%", height: "clamp(600px, 85dvh, 900px)" }}>
              <OnePieceTabletopBoard board={board} />
            </div>
          </Specimen>
        }
        supported={["rested", "hidden", "selected", "targetable", "highlighted"]}
        renderCard={(entity, knobs) => (
          <OnePieceCardFace
            entity={variantEntity(entity, knobs)}
            density="large"
            faceProps={{
              density: "full",
              selected: knobs.selected,
              targetable: knobs.targetable,
              highlighted: knobs.highlighted,
            }}
          />
        )}
      />
    </>
  );
}
