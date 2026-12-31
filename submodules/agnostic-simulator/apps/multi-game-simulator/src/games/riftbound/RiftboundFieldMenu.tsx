import { m } from "../../i18n/messages";
import { Portal } from "@mantine/core";
import {
  MANUAL_TOKEN_DEFINITIONS,
  type RiftboundClientMatchStateV1,
  type RiftboundTableZone,
} from "@tcg/riftbound-tabletop";
import type { ManualInteractions } from "./manual-interactions";
export function RiftboundFieldMenu({
  field,
  point,
  state,
  viewerId,
  ui,
  close,
}: {
  field: RiftboundTableZone;
  point: { x: number; y: number };
  state: RiftboundClientMatchStateV1;
  viewerId: string;
  ui: ManualInteractions;
  close: () => void;
}) {
  const current = state.manual?.fields[field],
    focus = state.manual?.focus;
  const focusId = focus?.id ?? crypto.randomUUID();
  return (
    <Portal>
      <section
        className="riftbound-source-menu riftbound-field-menu"
        role="toolbar"
        aria-label={m.battlefield_actions()}
        style={{
          left: Math.max(8, Math.min(window.innerWidth - 232, point.x)),
          top: Math.max(8, Math.min(window.innerHeight - 430, point.y)),
        }}
      >
        <header>
          <strong>
            {m.battlefield()} {["play", "battlefieldTwo", "battlefieldThree"].indexOf(field) + 1}
          </strong>
          <button type="button" onClick={close} aria-label={m.close_battlefield_actions()}>
            ×
          </button>
        </header>
        <button
          type="button"
          onClick={() => {
            ui.send([
              {
                kind: "field",
                field,
                controllerId: current?.controllerId,
                brush: current?.brush ? undefined : m.brush(),
              },
            ]);
            close();
          }}
        >
          {current?.brush ? m.remove_brush() : m.add_brush()}
        </button>
        <button
          type="button"
          onClick={() => {
            ui.openWheel("dice");
            close();
          }}
        >
          {m.roll_die_shift_r()}
        </button>
        <button
          type="button"
          onClick={() => {
            ui.setActiveField(field);
            ui.send([
              {
                kind: "focus",
                id: focusId,
                field: focus?.field ?? field,
                command: focus ? "pass" : "open",
                score: 0,
                draw: 0,
              },
            ]);
            close();
          }}
        >
          {focus ? m.pass_focus_w() : m.declare_focus_w()}
        </button>
        {focus && (
          <>
            <button
              type="button"
              onClick={() =>
                ui.send([
                  {
                    kind: "focus",
                    id: focus.id,
                    field: focus.field,
                    command: "optional",
                    score: 0,
                    draw: 0,
                  },
                ])
              }
            >
              {m.toggle_optional_pass()}
            </button>
            <button
              type="button"
              onClick={() => {
                ui.send([
                  {
                    kind: "focus",
                    id: focus.id,
                    field: focus.field,
                    command: "dismiss",
                    score: 0,
                    draw: 0,
                  },
                ]);
                close();
              }}
            >
              {m.dismiss_declaration()}
            </button>
            {[
              { title: m.conquer_q(), score: 0, draw: 0 },
              { title: m.conquer_score(), score: 1, draw: 0 },
              { title: m.conquer_draw(), score: 0, draw: 1 },
            ].map((choice) => (
              <button
                type="button"
                key={choice.title}
                onClick={() => {
                  ui.send([
                    {
                      kind: "focus",
                      id: focus.id,
                      field: focus.field,
                      command: "conquer",
                      score: choice.score,
                      draw: choice.draw,
                    },
                  ]);
                  close();
                }}
              >
                {choice.title}
              </button>
            ))}
          </>
        )}
        <label>
          {m.control()}{" "}
          <select
            aria-label={m.battlefield_controller()}
            value={current?.controllerId ?? ""}
            onChange={(event) =>
              ui.send([
                {
                  kind: "field",
                  field,
                  brush: current?.brush,
                  controllerId: event.currentTarget.value || undefined,
                },
              ])
            }
          >
            <option value="">{m.unclaimed()}</option>
            {state.players.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
        <details>
          <summary>{m.create_token_here()}</summary>
          <div className="riftbound-source-menu-grid">
            {Object.entries(MANUAL_TOKEN_DEFINITIONS).map(([cardId, definition]) => (
              <button
                type="button"
                key={cardId}
                onClick={() => {
                  ui.send([
                    {
                      kind: "token",
                      id: crypto.randomUUID(),
                      cardId,
                      zone: field,
                      locationId: viewerId,
                    },
                  ]);
                  close();
                }}
              >
                {definition.name}
              </button>
            ))}
          </div>
        </details>
        <small>{m.shift_click_the_field_marker_for_an_effect_hold_p()}</small>
      </section>
    </Portal>
  );
}
